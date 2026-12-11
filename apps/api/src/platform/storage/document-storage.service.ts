import { Injectable } from '@nestjs/common';
import { DocumentSensitivity, MalwareScanStatus } from '@prisma/client';
import crypto from 'crypto';
import path from 'path';
import { env } from '../../config/env.config';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { LocalEncryptedDriver } from './local-encrypted.driver';
import {
  ALLOWED_UPLOAD_MIMES,
  ClamdMalwareScanner,
  detectMimeFromMagicBytes,
  MalwareScanner,
  NoopMalwareScanner,
} from './mime-sniffer';

export const MAX_VAULT_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const HR_ADMIN_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE']);

export interface StorageActor {
  userId: string;
  role: string;
}

interface LinkPayload {
  objectId: string;
  userId: string;
  purpose: string;
  exp: number;
}

@Injectable()
export class DocumentStorageService {
  private readonly driver: LocalEncryptedDriver;
  private readonly scanner: MalwareScanner;

  constructor(private readonly prisma: PrismaService) {
    this.driver = new LocalEncryptedDriver();
    this.scanner = env.CLAMAV_HOST
      ? new ClamdMalwareScanner(env.CLAMAV_HOST, env.CLAMAV_PORT, env.REQUIRE_MALWARE_SCAN)
      : new NoopMalwareScanner();
  }

  private sanitizeFileName(name: string): string {
    const base = path.basename(name).trim() || 'document';
    return base.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async upload(params: {
    buffer: Buffer;
    originalName: string;
    category: string;
    createdById?: string;
    ownerId?: string;
    resourceType?: string;
    resourceId?: string;
    sensitivity?: DocumentSensitivity;
    allowedMimes?: Set<string>;
    maxBytes?: number;
  }) {
    const maxBytes = params.maxBytes ?? MAX_VAULT_UPLOAD_BYTES;
    if (!params.buffer || params.buffer.length === 0) {
      throw new BadRequestError('Uploaded file cannot be empty');
    }
    if (params.buffer.length > maxBytes) {
      throw new BadRequestError(`File exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB`);
    }

    const safeName = this.sanitizeFileName(params.originalName);
    const detectedMime = detectMimeFromMagicBytes(params.buffer, safeName);
    const allowed = params.allowedMimes ?? ALLOWED_UPLOAD_MIMES;
    if (!detectedMime || !allowed.has(detectedMime)) {
      throw new BadRequestError('File type is not permitted or failed magic-byte verification');
    }

    const scanResult = await this.scanner.scan(params.buffer, safeName);
    if (scanResult === 'INFECTED') {
      throw new BadRequestError('File rejected by malware scanner');
    }

    const scanStatus =
      scanResult === 'CLEAN'
        ? MalwareScanStatus.CLEAN
        : MalwareScanStatus.SKIPPED;

    const cleanCategory = params.category.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
    const storageKey = `${cleanCategory}/${crypto.randomUUID()}-${safeName}.enc`;
    const envelope = this.driver.encryptBuffer(params.buffer);

    await this.driver.put(storageKey, envelope.ciphertext);

    const record = await this.prisma.storedObject.create({
      data: {
        storageKey,
        driver: this.driver.driverName,
        originalName: safeName,
        detectedMime,
        sizeBytes: params.buffer.length,
        sha256: envelope.sha256,
        keyId: envelope.keyId,
        wrappedKey: envelope.wrappedKey,
        iv: envelope.iv,
        authTag: envelope.authTag,
        scanStatus,
        sensitivity: params.sensitivity ?? DocumentSensitivity.NORMAL,
        createdById: params.createdById ?? null,
        ownerId: params.ownerId ?? params.createdById ?? null,
        resourceType: params.resourceType ?? null,
        resourceId: params.resourceId ?? null,
      },
    });

    await this.prisma.fileAccessLog.create({
      data: {
        objectId: record.id,
        actorId: params.createdById ?? null,
        action: 'UPLOAD',
        purpose: cleanCategory,
      },
    });

    return record;
  }

  async readDecrypted(objectId: string): Promise<{
    buffer: Buffer;
    originalName: string;
    detectedMime: string;
    sha256: string;
  }> {
    const obj = await this.prisma.storedObject.findUnique({ where: { id: objectId } });
    if (!obj || obj.deletedAt) {
      throw new NotFoundError('Stored object not found');
    }
    if (obj.scanStatus === MalwareScanStatus.INFECTED) {
      throw new ForbiddenError('File is quarantined');
    }
    if (env.REQUIRE_MALWARE_SCAN && obj.scanStatus !== MalwareScanStatus.CLEAN) {
      throw new ForbiddenError('File has not passed malware scan');
    }

    const raw = await this.driver.get(obj.storageKey);
    const buffer = obj.isLegacyPlaintext
      ? raw
      : this.driver.decryptBuffer(raw, {
          wrappedKey: obj.wrappedKey,
          iv: obj.iv,
          authTag: obj.authTag,
        });

    return {
      buffer,
      originalName: obj.originalName,
      detectedMime: obj.detectedMime,
      sha256: obj.sha256,
    };
  }

  private signPayload(payload: LinkPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto
      .createHmac('sha256', env.FILE_LINK_SECRET)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  verifyToken(token: string): LinkPayload {
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new ForbiddenError('Invalid download token');
    }
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', env.FILE_LINK_SECRET)
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenError('Invalid download token signature');
    }

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as LinkPayload;
    if (!payload.exp || Date.now() > payload.exp) {
      throw new ForbiddenError('Download link has expired');
    }
    return payload;
  }

  async canAccessObject(
    actor: StorageActor,
    obj: {
      id: string;
      ownerId: string | null;
      createdById: string | null;
      resourceType: string | null;
      resourceId: string | null;
      sensitivity: DocumentSensitivity;
    },
  ): Promise<boolean> {
    if (obj.ownerId && obj.ownerId === actor.userId) return true;
    if (!obj.ownerId && obj.createdById && obj.createdById === actor.userId) return true;

    if (actor.role === 'SUPER_ADMIN' || actor.role === 'ADMIN' || actor.role === 'HR_MANAGER') {
      return true;
    }

    if (HR_ADMIN_ROLES.has(actor.role) && obj.sensitivity !== DocumentSensitivity.RESTRICTED) {
      return true;
    }

    if (obj.resourceType === 'ESIGN_CERTIFICATE' && obj.resourceId) {
      const req = await this.prisma.signatureRequest.findUnique({
        where: { id: obj.resourceId },
        select: {
          document: { select: { employeeId: true, issuedById: true } },
          signatories: { select: { userId: true } },
        },
      });
      if (
        req &&
        (req.document.employeeId === actor.userId ||
          req.document.issuedById === actor.userId ||
          req.signatories.some((s) => s.userId === actor.userId))
      ) {
        return true;
      }
    }

    if (obj.resourceType === 'EMPLOYEE_DOCUMENT' || !obj.resourceType) {
      const version = await this.prisma.documentVersion.findFirst({
        where: { objectId: obj.id },
        select: { document: { select: { employeeId: true } } },
      });
      if (version?.document.employeeId === actor.userId) {
        return true;
      }
    }

    if (obj.resourceType === 'GENERATED_DOCUMENT' || !obj.resourceType) {
      const gen = await this.prisma.generatedDocument.findFirst({
        where: { pdfObjectId: obj.id },
        select: { employeeId: true, issuedById: true },
      });
      if (gen && (gen.employeeId === actor.userId || gen.issuedById === actor.userId)) {
        return true;
      }
    }

    return false;
  }

  async issueDownloadLink(params: {
    objectId: string;
    userId: string;
    userRole?: string;
    purpose?: string;
    ttlSeconds?: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const obj = await this.prisma.storedObject.findUnique({ where: { id: params.objectId } });
    if (!obj || obj.deletedAt) {
      throw new NotFoundError('Stored object not found');
    }

    const allowed = await this.canAccessObject(
      { userId: params.userId, role: params.userRole ?? 'EMPLOYEE' },
      obj,
    );
    if (!allowed) {
      await this.prisma.fileAccessLog.create({
        data: {
          objectId: obj.id,
          actorId: params.userId,
          action: 'FILE_ACCESS_DENIED',
          purpose: params.purpose ?? 'download',
          ipAddress: params.ipAddress ?? null,
          userAgent: params.userAgent ?? null,
        },
      });
      throw new NotFoundError('Stored object not found');
    }

    if (obj.scanStatus === MalwareScanStatus.INFECTED) {
      throw new ForbiddenError('File is quarantined');
    }
    if (env.REQUIRE_MALWARE_SCAN && obj.scanStatus !== MalwareScanStatus.CLEAN) {
      throw new ForbiddenError('File has not passed malware scan');
    }

    const ttlMs = (params.ttlSeconds ?? 60) * 1000;
    const token = this.signPayload({
      objectId: obj.id,
      userId: params.userId,
      purpose: params.purpose ?? 'download',
      exp: Date.now() + ttlMs,
    });

    await this.prisma.fileAccessLog.create({
      data: {
        objectId: obj.id,
        actorId: params.userId,
        action: 'LINK_ISSUED',
        purpose: params.purpose ?? 'download',
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    });

    return {
      token,
      url: `/api/files/download?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    };
  }

  async downloadByToken(params: {
    token: string;
    actorUserId?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const payload = this.verifyToken(params.token);
    if (params.actorUserId && params.actorUserId !== payload.userId) {
      throw new ForbiddenError('Download token is bound to another user');
    }

    const file = await this.readDecrypted(payload.objectId);

    await this.prisma.fileAccessLog.create({
      data: {
        objectId: payload.objectId,
        actorId: params.actorUserId ?? payload.userId,
        action: 'DOWNLOAD',
        purpose: payload.purpose,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    });

    return file;
  }

  async softDelete(objectId: string, actorId?: string) {
    await this.prisma.storedObject.updateMany({
      where: { id: objectId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    await this.prisma.fileAccessLog.create({
      data: {
        objectId,
        actorId: actorId ?? null,
        action: 'DELETE',
      },
    });
  }
}
