import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  DocumentRequestStatus,
  DocumentSensitivity,
  DocumentVerificationStatus,
  UserRole,
} from '@prisma/client';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { DocumentStorageService } from '../platform/storage/document-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenError, NotFoundError } from '../utils/errors';

@Injectable()
export class DocumentsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorageService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
    private readonly scheduler: SchedulerService,
    private readonly accessScope: AccessScopeService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'documents.expiry',
      intervalMs: 24 * 60 * 60 * 1000,
      handler: () => this.checkExpiringDocuments().then(() => undefined),
    });
  }

  async getOverview() {
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const [totalDocuments, pendingVerification, expiringSoon, openRequests] = await Promise.all([
      this.prisma.employeeDocument.count({ where: { isArchived: false } }),
      this.prisma.documentVersion.count({
        where: { verificationStatus: DocumentVerificationStatus.PENDING },
      }),
      this.prisma.employeeDocument.count({
        where: { isArchived: false, expiryDate: { lte: in30Days, gte: new Date() } },
      }),
      this.prisma.documentRequest.count({
        where: { status: { in: [DocumentRequestStatus.PENDING, DocumentRequestStatus.SUBMITTED] } },
      }),
    ]);
    return { totalDocuments, pendingVerification, expiringSoon, openRequests };
  }

  async listCategories() {
    return this.prisma.documentCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(dto: {
    code: string;
    name: string;
    sensitivity?: DocumentSensitivity;
    requiresVerification?: boolean;
    trackExpiry?: boolean;
    retentionDays?: number;
  }) {
    return this.prisma.documentCategory.create({
      data: {
        code: dto.code.toUpperCase(),
        name: dto.name,
        sensitivity: dto.sensitivity ?? DocumentSensitivity.NORMAL,
        requiresVerification: dto.requiresVerification ?? false,
        trackExpiry: dto.trackExpiry ?? false,
        retentionDays: dto.retentionDays ?? null,
      },
    });
  }

  async uploadDocument(
    actorId: string,
    dto: {
      employeeId: string;
      categoryId: string;
      title: string;
      fileName: string;
      base64Content: string;
      expiryDate?: string;
      source?: string;
      requestId?: string;
    },
  ) {
    const category = await this.prisma.documentCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) throw new NotFoundError('Document category not found');

    const buffer = Buffer.from(dto.base64Content, 'base64');
    const stored = await this.storage.upload({
      buffer,
      originalName: dto.fileName,
      category: `vault-${category.code.toLowerCase()}`,
      createdById: actorId,
      ownerId: dto.employeeId,
      resourceType: 'EMPLOYEE_DOCUMENT',
      resourceId: dto.employeeId,
      sensitivity: category.sensitivity,
    });

    const documentCode = await this.numbering.next('DOCUMENT', undefined, {
      prefix: 'VDOC-',
      padding: 5,
    });

    const doc = await this.prisma.employeeDocument.create({
      data: {
        documentCode,
        employeeId: dto.employeeId,
        categoryId: category.id,
        title: dto.title,
        source: dto.source ?? 'UPLOAD',
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        createdById: actorId,
        versions: {
          create: {
            versionNumber: 1,
            objectId: stored.id,
            sha256: stored.sha256,
            verificationStatus: category.requiresVerification
              ? DocumentVerificationStatus.PENDING
              : DocumentVerificationStatus.VERIFIED,
            uploadedById: actorId,
          },
        },
      },
      include: { versions: true, category: true },
    });

    await this.prisma.employeeDocument.update({
      where: { id: doc.id },
      data: { currentVersionId: doc.versions[0].id },
    });

    if (dto.requestId) {
      await this.prisma.documentRequest.updateMany({
        where: { id: dto.requestId },
        data: { status: DocumentRequestStatus.SUBMITTED, documentId: doc.id },
      });
    }

    await this.prisma.documentAccessLog.create({
      data: { documentId: doc.id, actorId, action: 'UPLOAD' },
    });

    return doc;
  }

  async listDocuments(
    actor: { userId: string; role: string },
    filters: { employeeId?: string; categoryId?: string; pendingOnly?: boolean },
  ) {
    const perms = await this.accessScope.getUserPermissions(actor.userId, actor.role);
    const canReadSensitive =
      actor.role === UserRole.SUPER_ADMIN || Boolean(perms['documents.sensitive.read']);

    const isHrOrAdmin = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.HR_EXECUTIVE,
      ] as string[]
    ).includes(actor.role);

    const effectiveEmployeeId = isHrOrAdmin ? filters.employeeId : actor.userId;

    const docs = await this.prisma.employeeDocument.findMany({
      where: {
        isArchived: false,
        ...(effectiveEmployeeId ? { employeeId: effectiveEmployeeId } : {}),
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters.pendingOnly
          ? { versions: { some: { verificationStatus: DocumentVerificationStatus.PENDING } } }
          : {}),
      },
      include: {
        category: true,
        versions: { orderBy: { versionNumber: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const empIds = Array.from(new Set(docs.map((d) => d.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    return docs.map((d) => {
      const restricted =
        d.category.sensitivity === DocumentSensitivity.RESTRICTED &&
        d.employeeId !== actor.userId &&
        !canReadSensitive;

      return {
        ...d,
        employee: userMap.get(d.employeeId) ?? null,
        isMasked: restricted,
        versions: restricted ? [] : d.versions,
      };
    });
  }

  async verifyVersion(
    versionId: string,
    actorId: string,
    status: 'VERIFIED' | 'REJECTED',
    reason?: string,
  ) {
    const ver = await this.prisma.documentVersion.findUnique({
      where: { id: versionId },
      include: { document: true },
    });
    if (!ver) throw new NotFoundError('Document version not found');

    const updated = await this.prisma.documentVersion.update({
      where: { id: versionId },
      data: {
        verificationStatus: status as DocumentVerificationStatus,
        verifiedById: actorId,
        verifiedAt: new Date(),
        rejectionReason: status === 'REJECTED' ? reason ?? 'Rejected by HR' : null,
      },
    });

    await this.prisma.documentAccessLog.create({
      data: {
        documentId: ver.documentId,
        actorId,
        action: status === 'VERIFIED' ? 'VERIFY' : 'REJECT',
      },
    });

    await this.notifications.notify({
      userIds: [ver.document.employeeId],
      type: `DOCUMENT_${status}`,
      title: `Document ${status.toLowerCase()}: ${ver.document.title}`,
      body: status === 'REJECTED' ? reason ?? 'Please re-upload a valid copy.' : 'Your document has been verified.',
      linkUrl: '/me/documents',
      entityType: 'EmployeeDocument',
      entityId: ver.documentId,
    });

    return updated;
  }

  async issueDownloadLink(
    documentId: string,
    actor: { userId: string; role: string },
    ipAddress?: string,
  ) {
    const doc = await this.prisma.employeeDocument.findUnique({
      where: { id: documentId },
      include: { category: true, versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!doc || !doc.versions[0]) throw new NotFoundError('Document not found');

    const perms = await this.accessScope.getUserPermissions(actor.userId, actor.role);
    const canReadSensitive =
      actor.role === UserRole.SUPER_ADMIN || Boolean(perms['documents.sensitive.read']);
    const isHrOrAdmin =
      actor.role === UserRole.SUPER_ADMIN ||
      actor.role === UserRole.ADMIN ||
      actor.role === UserRole.HR_MANAGER ||
      actor.role === UserRole.HR_EXECUTIVE;

    if (doc.employeeId !== actor.userId && !isHrOrAdmin) {
      throw new NotFoundError('Document not found');
    }

    if (
      doc.category.sensitivity === DocumentSensitivity.RESTRICTED &&
      doc.employeeId !== actor.userId &&
      !canReadSensitive
    ) {
      throw new ForbiddenError('Insufficient permission to access restricted document');
    }

    await this.prisma.documentAccessLog.create({
      data: {
        documentId: doc.id,
        actorId: actor.userId,
        action: 'DOWNLOAD_LINK',
        ipAddress: ipAddress ?? null,
      },
    });

    return this.storage.issueDownloadLink({
      objectId: doc.versions[0].objectId,
      userId: actor.userId,
      userRole: actor.role,
      purpose: 'vault-download',
      ipAddress,
    });
  }

  async listRequests(employeeId?: string) {
    return this.prisma.documentRequest.findMany({
      where: employeeId ? { employeeId } : {},
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRequest(
    actorId: string,
    dto: { employeeId: string; categoryId: string; title: string; dueDate?: string; notes?: string },
  ) {
    const req = await this.prisma.documentRequest.create({
      data: {
        employeeId: dto.employeeId,
        categoryId: dto.categoryId,
        title: dto.title,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        notes: dto.notes ?? null,
        requestedBy: actorId,
      },
      include: { category: true },
    });

    await this.notifications.notify({
      userIds: [dto.employeeId],
      type: 'DOCUMENT_REQUESTED',
      title: `Document requested: ${dto.title}`,
      body: `Please upload "${dto.title}" to your Document Vault.`,
      linkUrl: '/me/documents',
      entityType: 'DocumentRequest',
      entityId: req.id,
    });

    return req;
  }

  async listAccessLogs(documentId?: string) {
    return this.prisma.documentAccessLog.findMany({
      where: documentId ? { documentId } : {},
      include: { document: { select: { documentCode: true, title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async checkExpiringDocuments(): Promise<{ notified: number }> {
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const docs = await this.prisma.employeeDocument.findMany({
      where: {
        isArchived: false,
        expiryDate: { lte: in30Days, gte: new Date() },
      },
    });
    for (const d of docs) {
      await this.notifications.notify({
        userIds: [d.employeeId],
        type: 'DOCUMENT_EXPIRING',
        title: `Document expiring soon: ${d.title}`,
        body: `Your document "${d.title}" expires on ${d.expiryDate!.toISOString().slice(0, 10)}.`,
        linkUrl: '/me/documents',
        entityType: 'EmployeeDocument',
        entityId: d.id,
      });
    }
    return { notified: docs.length };
  }
}
