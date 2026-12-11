import { Injectable } from '@nestjs/common';
import {
  DocumentSensitivity,
  SignatureOrderMode,
  SignatureRequestStatus,
  SignatureSignatoryStatus,
} from '@prisma/client';
import crypto from 'crypto';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { comparePassword } from '../../utils/password.utils';
import { NotificationsService } from '../notifications/notifications.service';
import { DocumentStorageService } from '../storage/document-storage.service';
import { BasicPdfRenderer } from '../templates/pdf-renderer';
import { ESignCapabilities, ESignCreatePayload, ESignProvider } from './esign-provider.interface';

export class InternalClickToAcceptProvider implements ESignProvider {
  readonly providerKey = 'INTERNAL_CLICK_TO_ACCEPT';

  capabilities(): ESignCapabilities {
    return {
      providerKey: this.providerKey,
      supportsExternalSigners: false,
      isQualifiedSignature: false,
    };
  }

  async createRequest(payload: ESignCreatePayload): Promise<{ providerRef: string }> {
    return { providerRef: `internal:${payload.requestId}` };
  }

  async getStatus(): Promise<{ status: string }> {
    return { status: 'ACTIVE' };
  }
}

@Injectable()
export class ESignService {
  private readonly provider: ESignProvider = new InternalClickToAcceptProvider();
  private readonly pdfRenderer = new BasicPdfRenderer();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorageService,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
  ) {}

  private computeEvidenceHash(params: {
    prevHash: string | null;
    requestId: string;
    signatoryId: string;
    eventType: string;
    documentSha256: string;
    timestampIso: string;
  }): string {
    const raw = [
      params.prevHash ?? 'GENESIS',
      params.requestId,
      params.signatoryId,
      params.eventType,
      params.documentSha256,
      params.timestampIso,
    ].join('|');
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private async appendEvidence(params: {
    requestId: string;
    signatoryId: string;
    eventType: string;
    actorUserId?: string;
    actorEmail?: string;
    ipAddress?: string;
    userAgent?: string;
    documentSha256: string;
    consentTextVersion?: number;
    metadataJson?: Record<string, unknown>;
  }) {
    const last = await this.prisma.signatureEvidence.findFirst({
      where: { requestId: params.requestId },
      orderBy: { createdAt: 'desc' },
      select: { hash: true },
    });
    const now = new Date();
    const hash = this.computeEvidenceHash({
      prevHash: last?.hash ?? null,
      requestId: params.requestId,
      signatoryId: params.signatoryId,
      eventType: params.eventType,
      documentSha256: params.documentSha256,
      timestampIso: now.toISOString(),
    });

    return this.prisma.signatureEvidence.create({
      data: {
        requestId: params.requestId,
        signatoryId: params.signatoryId,
        eventType: params.eventType,
        actorUserId: params.actorUserId ?? null,
        actorEmail: params.actorEmail ?? null,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
        documentSha256: params.documentSha256,
        consentTextVersion: params.consentTextVersion ?? null,
        metadataJson: (params.metadataJson ?? {}) as object,
        prevHash: last?.hash ?? null,
        hash,
        createdAt: now,
      },
    });
  }

  async ensureDefaultConsentText() {
    const existing = await this.prisma.consentText.findFirst({
      where: { key: 'DEFAULT_ESIGN_CONSENT', isActive: true },
      orderBy: { version: 'desc' },
    });
    if (existing) return existing;
    return this.prisma.consentText.create({
      data: {
        key: 'DEFAULT_ESIGN_CONSENT',
        version: 1,
        title: 'Electronic Acceptance & Intent Consent',
        bodyText:
          'I confirm that I have reviewed this document in full, that I intend to accept its terms electronically, and that my electronic acceptance carries the same intent as my handwritten signature.',
        isActive: true,
      },
    });
  }

  async createSignatureRequest(params: {
    documentId: string;
    signatories: Array<{ userId: string; roleLabel: string; signOrder?: number }>;
    orderMode?: SignatureOrderMode;
    requireStepUpOtp?: boolean;
    expiresAt?: Date;
    createdById?: string;
  }) {
    const doc = await this.prisma.generatedDocument.findUnique({
      where: { id: params.documentId },
    });
    if (!doc) throw new NotFoundError('Generated document not found');
    if (params.signatories.length === 0) {
      throw new BadRequestError('At least one signatory is required');
    }

    const consent = await this.ensureDefaultConsentText();
    const orderMode = params.orderMode ?? SignatureOrderMode.SEQUENTIAL;

    const created = await this.prisma.signatureRequest.create({
      data: {
        documentId: doc.id,
        provider: this.provider.providerKey,
        orderMode,
        requireStepUpOtp: params.requireStepUpOtp ?? false,
        consentTextId: consent.id,
        status: SignatureRequestStatus.PENDING,
        expiresAt: params.expiresAt ?? null,
        createdById: params.createdById ?? null,
        signatories: {
          create: params.signatories.map((s, idx) => {
            const order = s.signOrder ?? idx + 1;
            const isActive =
              orderMode === SignatureOrderMode.PARALLEL || order === 1;
            return {
              userId: s.userId,
              roleLabel: s.roleLabel,
              signOrder: order,
              status: isActive
                ? SignatureSignatoryStatus.PENDING
                : SignatureSignatoryStatus.WAITING,
            };
          }),
        },
      },
      include: { signatories: { orderBy: { signOrder: 'asc' } } },
    });

    const providerRes = await this.provider.createRequest({
      requestId: created.id,
      documentId: doc.id,
      documentSha256: doc.sha256,
      signatories: created.signatories.map((s) => ({
        signatoryId: s.id,
        userId: s.userId,
        order: s.signOrder,
      })),
    });

    await this.prisma.signatureRequest.update({
      where: { id: created.id },
      data: { providerRef: providerRes.providerRef },
    });

    const pendingUserIds = created.signatories
      .filter((s) => s.status === SignatureSignatoryStatus.PENDING && s.userId)
      .map((s) => s.userId!);

    await this.notifications.notify({
      userIds: pendingUserIds,
      type: 'ESIGN_REQUESTED',
      title: `Signature required: ${doc.documentNumber}`,
      body: 'You have a document awaiting your electronic acceptance.',
      linkUrl: `/sign/${created.id}`,
      entityType: 'SignatureRequest',
      entityId: created.id,
      sendEmail: true,
    });

    return this.getRequestById(created.id);
  }

  private canAccessRequest(
    actor: { userId: string; role: string },
    req: {
      document: { employeeId: string | null; issuedById: string | null };
      signatories: Array<{ userId: string | null }>;
    },
  ): boolean {
    if (
      actor.role === 'SUPER_ADMIN' ||
      actor.role === 'ADMIN' ||
      actor.role === 'HR_MANAGER' ||
      actor.role === 'HR_EXECUTIVE'
    ) {
      return true;
    }
    if (req.document.employeeId === actor.userId || req.document.issuedById === actor.userId) {
      return true;
    }
    return req.signatories.some((s) => s.userId === actor.userId);
  }

  async getRequestById(requestId: string, actor?: { userId: string; role: string }) {
    const req = await this.prisma.signatureRequest.findUnique({
      where: { id: requestId },
      include: {
        document: {
          include: {
            templateVersion: {
              include: { template: { select: { key: true, name: true, requiresExternalProvider: true } } },
            },
          },
        },
        signatories: { orderBy: { signOrder: 'asc' } },
        evidences: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!req) throw new NotFoundError('Signature request not found');
    if (actor && !this.canAccessRequest(actor, req)) {
      throw new NotFoundError('Signature request not found');
    }
    const consent = await this.prisma.consentText.findUnique({
      where: { id: req.consentTextId },
    });
    return { ...req, consentText: consent };
  }

  async listMyPending(userId: string) {
    return this.prisma.signatureSignatory.findMany({
      where: {
        userId,
        status: SignatureSignatoryStatus.PENDING,
        request: {
          status: { in: [SignatureRequestStatus.PENDING, SignatureRequestStatus.IN_PROGRESS] },
        },
      },
      include: {
        request: {
          include: {
            document: {
              select: { id: true, documentNumber: true, createdAt: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async sendStepUpOtp(requestId: string, userId: string, ipAddress?: string, userAgent?: string) {
    const req = await this.getRequestById(requestId);
    const sig = req.signatories.find(
      (s) => s.userId === userId && s.status === SignatureSignatoryStatus.PENDING,
    );
    if (!sig) throw new ForbiddenError('No pending signature task for this user');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });
    if (!user) throw new NotFoundError('User not found');

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    await this.prisma.signatureSignatory.update({
      where: { id: sig.id },
      data: {
        otpCodeHash: codeHash,
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await this.mail.sendEmail({
      to: user.email,
      subject: `Verification code for ${req.document.documentNumber}`,
      text: `Your electronic signature verification code is: ${code}. It expires in 10 minutes.`,
    });

    await this.appendEvidence({
      requestId: req.id,
      signatoryId: sig.id,
      eventType: 'OTP_SENT',
      actorUserId: userId,
      actorEmail: user.email,
      ipAddress,
      userAgent,
      documentSha256: req.document.sha256,
    });

    return { sent: true };
  }

  async sign(params: {
    requestId: string;
    userId: string;
    consentAccepted: boolean;
    password?: string;
    otp?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    if (!params.consentAccepted) {
      throw new BadRequestError('Consent confirmation is required to sign');
    }

    const req = await this.getRequestById(params.requestId);
    if (
      req.status !== SignatureRequestStatus.PENDING &&
      req.status !== SignatureRequestStatus.IN_PROGRESS
    ) {
      throw new BadRequestError('Signature request is no longer active');
    }
    if (req.expiresAt && new Date() > req.expiresAt) {
      await this.prisma.signatureRequest.update({
        where: { id: req.id },
        data: { status: SignatureRequestStatus.EXPIRED },
      });
      throw new BadRequestError('Signature request has expired');
    }

    const sig = req.signatories.find(
      (s) => s.userId === params.userId && s.status === SignatureSignatoryStatus.PENDING,
    );
    if (!sig) throw new ForbiddenError('You do not have an active signing turn');

    const user = await this.prisma.user.findUnique({
      where: { id: params.userId },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!user) throw new NotFoundError('User not found');

    // Step-up verification
    if (req.requireStepUpOtp) {
      if (!params.otp) throw new BadRequestError('Verification OTP is required');
      const otpHash = crypto.createHash('sha256').update(params.otp.trim()).digest('hex');
      if (
        !sig.otpCodeHash ||
        !sig.otpExpiresAt ||
        new Date() > sig.otpExpiresAt ||
        sig.otpCodeHash !== otpHash
      ) {
        throw new BadRequestError('Invalid or expired OTP');
      }
      await this.appendEvidence({
        requestId: req.id,
        signatoryId: sig.id,
        eventType: 'OTP_VERIFIED',
        actorUserId: user.id,
        actorEmail: user.email,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        documentSha256: req.document.sha256,
      });
    } else if (params.password) {
      const ok = await comparePassword(params.password, user.passwordHash);
      if (!ok) throw new ForbiddenError('Password verification failed');
    }

    const signedAt = new Date();
    await this.prisma.signatureSignatory.update({
      where: { id: sig.id },
      data: {
        status: SignatureSignatoryStatus.SIGNED,
        signedAt,
        otpVerifiedAt: req.requireStepUpOtp ? signedAt : null,
      },
    });

    await this.appendEvidence({
      requestId: req.id,
      signatoryId: sig.id,
      eventType: 'SIGNED',
      actorUserId: user.id,
      actorEmail: user.email,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      documentSha256: req.document.sha256,
      consentTextVersion: req.consentText?.version ?? 1,
      metadataJson: { roleLabel: sig.roleLabel },
    });

    // Advance next sequential signatory or complete
    const nextWaiting =
      req.orderMode === SignatureOrderMode.SEQUENTIAL
        ? req.signatories.find(
            (s) => s.id !== sig.id && s.status === SignatureSignatoryStatus.WAITING,
          )
        : undefined;

    if (nextWaiting) {
      await this.prisma.$transaction([
        this.prisma.signatureSignatory.update({
          where: { id: nextWaiting.id },
          data: { status: SignatureSignatoryStatus.PENDING },
        }),
        this.prisma.signatureRequest.update({
          where: { id: req.id },
          data: { status: SignatureRequestStatus.IN_PROGRESS },
        }),
      ]);
      if (nextWaiting.userId) {
        await this.notifications.notify({
          userIds: [nextWaiting.userId],
          type: 'ESIGN_REQUESTED',
          title: `Signature required: ${req.document.documentNumber}`,
          body: 'It is your turn to electronically accept this document.',
          linkUrl: `/sign/${req.id}`,
          entityType: 'SignatureRequest',
          entityId: req.id,
          sendEmail: true,
        });
      }
      return this.getRequestById(req.id);
    }

    const remainingPending = req.signatories.filter(
      (s) => s.id !== sig.id && s.status === SignatureSignatoryStatus.PENDING,
    );
    if (remainingPending.length > 0) {
      await this.prisma.signatureRequest.update({
        where: { id: req.id },
        data: { status: SignatureRequestStatus.IN_PROGRESS },
      });
      return this.getRequestById(req.id);
    }

    // All signatories signed -> generate completion certificate
    const updatedReq = await this.getRequestById(req.id);
    const certHtml = [
      `<h1>Electronic Signature Completion Certificate</h1>`,
      `<p>Document: ${req.document.documentNumber}</p>`,
      `<p>Document SHA-256: ${req.document.sha256}</p>`,
      `<p>Provider: ${req.provider}</p>`,
      `<p>Completed At: ${signedAt.toISOString()}</p>`,
      `<h2>Evidence Trail</h2>`,
      ...updatedReq.evidences.map(
        (ev) =>
          `<p>${ev.createdAt.toISOString()} | ${ev.eventType} | ${ev.actorEmail ?? ev.actorUserId ?? 'system'} | IP: ${ev.ipAddress ?? '-'} | Hash: ${ev.hash.slice(0, 16)}...</p>`,
      ),
    ].join('\n');

    const certPdf = await this.pdfRenderer.renderHtmlToPdf(certHtml, {
      title: `Completion Certificate - ${req.document.documentNumber}`,
    });
    const storedCert = await this.storage.upload({
      buffer: certPdf,
      originalName: `${req.document.documentNumber}-certificate.pdf`,
      category: 'esign-certificates',
      createdById: user.id,
      ownerId: req.document.employeeId ?? user.id,
      resourceType: 'ESIGN_CERTIFICATE',
      resourceId: req.id,
      sensitivity: DocumentSensitivity.CONFIDENTIAL,
    });

    await this.prisma.signatureRequest.update({
      where: { id: req.id },
      data: {
        status: SignatureRequestStatus.COMPLETED,
        completedAt: signedAt,
        certificateObjectId: storedCert.id,
      },
    });

    await this.appendEvidence({
      requestId: req.id,
      signatoryId: sig.id,
      eventType: 'COMPLETED',
      actorUserId: user.id,
      actorEmail: user.email,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      documentSha256: req.document.sha256,
      metadataJson: { certificateObjectId: storedCert.id },
    });

    return this.getRequestById(req.id);
  }

  async verifyEvidenceChain(
    requestId: string,
    actor?: { userId: string; role: string },
  ): Promise<{ valid: boolean; count: number }> {
    if (actor) {
      await this.getRequestById(requestId, actor);
    }
    const evidences = await this.prisma.signatureEvidence.findMany({
      where: { requestId },
      orderBy: { createdAt: 'asc' },
    });

    let expectedPrev: string | null = null;
    for (const ev of evidences) {
      if (ev.prevHash !== expectedPrev) {
        return { valid: false, count: evidences.length };
      }
      const recomputed = this.computeEvidenceHash({
        prevHash: ev.prevHash,
        requestId: ev.requestId,
        signatoryId: ev.signatoryId,
        eventType: ev.eventType,
        documentSha256: ev.documentSha256,
        timestampIso: ev.createdAt.toISOString(),
      });
      if (recomputed !== ev.hash) {
        return { valid: false, count: evidences.length };
      }
      expectedPrev = ev.hash;
    }

    return { valid: true, count: evidences.length };
  }
}
