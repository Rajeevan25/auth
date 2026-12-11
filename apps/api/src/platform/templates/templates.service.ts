import { Injectable } from '@nestjs/common';
import {
  DocumentSensitivity,
  GeneratedDocumentStatus,
  Prisma,
  TemplateStatus,
} from '@prisma/client';
import crypto from 'crypto';
import Handlebars from 'handlebars';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import { NumberingService } from '../numbering/numbering.service';
import { DocumentStorageService } from '../storage/document-storage.service';
import { BasicPdfRenderer, PdfRenderer } from './pdf-renderer';

@Injectable()
export class TemplatesService {
  private readonly pdfRenderer: PdfRenderer = new BasicPdfRenderer();

  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly storage: DocumentStorageService,
  ) {}

  async listTemplates(category?: string, legalEntityId?: string) {
    return this.prisma.letterTemplate.findMany({
      where: {
        ...(category ? { category } : {}),
        ...(legalEntityId ? { OR: [{ legalEntityId }, { legalEntityId: null }] } : {}),
      },
      include: {
        versions: { orderBy: { version: 'desc' } },
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createTemplate(params: {
    key: string;
    name: string;
    category: string;
    legalEntityId?: string | null;
    requiresExternalProvider?: boolean;
    bodyHtml: string;
    variablesSchemaJson?: Record<string, unknown>;
    createdById?: string;
  }) {
    const existing = await this.prisma.letterTemplate.findFirst({
      where: {
        key: params.key,
        legalEntityId: params.legalEntityId ?? null,
      },
    });
    if (existing) {
      throw new ConflictError(`Template "${params.key}" already exists for this scope`);
    }

    return this.prisma.letterTemplate.create({
      data: {
        key: params.key,
        name: params.name,
        category: params.category,
        legalEntityId: params.legalEntityId ?? null,
        requiresExternalProvider: params.requiresExternalProvider ?? false,
        createdById: params.createdById ?? null,
        versions: {
          create: {
            version: 1,
            status: TemplateStatus.DRAFT,
            bodyHtml: params.bodyHtml,
            variablesSchemaJson: (params.variablesSchemaJson ?? {}) as Prisma.InputJsonValue,
          },
        },
      },
      include: { versions: true },
    });
  }

  async createDraftVersion(
    templateId: string,
    bodyHtml: string,
    variablesSchemaJson?: Record<string, unknown>,
  ) {
    const template = await this.prisma.letterTemplate.findUnique({
      where: { id: templateId },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!template) throw new NotFoundError('Letter template not found');

    const nextVersion = (template.versions[0]?.version ?? 0) + 1;
    return this.prisma.letterTemplateVersion.create({
      data: {
        templateId,
        version: nextVersion,
        status: TemplateStatus.DRAFT,
        bodyHtml,
        variablesSchemaJson: (variablesSchemaJson ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async updateDraftVersion(versionId: string, bodyHtml: string) {
    const version = await this.prisma.letterTemplateVersion.findUnique({
      where: { id: versionId },
    });
    if (!version) throw new NotFoundError('Template version not found');
    if (version.status !== TemplateStatus.DRAFT) {
      throw new BadRequestError('Published or archived template versions are immutable');
    }
    return this.prisma.letterTemplateVersion.update({
      where: { id: versionId },
      data: { bodyHtml },
    });
  }

  async publishVersion(versionId: string, actorId: string) {
    const version = await this.prisma.letterTemplateVersion.findUnique({
      where: { id: versionId },
    });
    if (!version) throw new NotFoundError('Template version not found');
    if (version.status !== TemplateStatus.DRAFT) {
      throw new BadRequestError('Only DRAFT template versions can be published');
    }

    // Archive any previously published version of the same template
    await this.prisma.$transaction([
      this.prisma.letterTemplateVersion.updateMany({
        where: { templateId: version.templateId, status: TemplateStatus.PUBLISHED },
        data: { status: TemplateStatus.ARCHIVED },
      }),
      this.prisma.letterTemplateVersion.update({
        where: { id: versionId },
        data: {
          status: TemplateStatus.PUBLISHED,
          publishedAt: new Date(),
          publishedById: actorId,
        },
      }),
    ]);

    return this.prisma.letterTemplateVersion.findUnique({ where: { id: versionId } });
  }

  renderHtml(bodyHtml: string, data: Record<string, unknown>): string {
    const compiled = Handlebars.compile(bodyHtml, {
      strict: false,
      noEscape: false,
    });
    return compiled(data);
  }

  async previewVersion(versionId: string, sampleData: Record<string, unknown>) {
    const version = await this.prisma.letterTemplateVersion.findUnique({
      where: { id: versionId },
      include: { template: true },
    });
    if (!version) throw new NotFoundError('Template version not found');
    return {
      renderedHtml: this.renderHtml(version.bodyHtml, sampleData),
      templateName: version.template.name,
      version: version.version,
    };
  }

  async generateDocument(params: {
    templateKey: string;
    legalEntityId?: string | null;
    employeeId: string;
    subjectType?: string;
    subjectId?: string;
    data: Record<string, unknown>;
    issuedById?: string;
    issueImmediately?: boolean;
    sensitivity?: DocumentSensitivity;
  }) {
    const templates = await this.prisma.letterTemplate.findMany({
      where: {
        key: params.templateKey,
        isActive: true,
        OR: [
          { legalEntityId: params.legalEntityId ?? null },
          { legalEntityId: null },
        ],
      },
      include: {
        versions: {
          where: { status: TemplateStatus.PUBLISHED },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    const chosen =
      templates.find((t) => t.legalEntityId && t.legalEntityId === params.legalEntityId) ??
      templates.find((t) => !t.legalEntityId);

    const published = chosen?.versions[0];
    if (!chosen || !published) {
      throw new NotFoundError(
        `No published template found for key "${params.templateKey}"`,
      );
    }

    const renderedHtml = this.renderHtml(published.bodyHtml, params.data);
    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderedHtml, {
      title: chosen.name,
      footerText: `Template ${chosen.key} v${published.version}`,
    });

    const sha256 = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
    const documentNumber = await this.numbering.next('LETTER');

    const stored = await this.storage.upload({
      buffer: pdfBuffer,
      originalName: `${documentNumber}-${chosen.key}.pdf`,
      category: 'letters',
      createdById: params.issuedById,
      ownerId: params.employeeId ?? params.issuedById,
      resourceType: 'GENERATED_DOCUMENT',
      resourceId: params.subjectId ?? params.employeeId,
      sensitivity: params.sensitivity ?? DocumentSensitivity.CONFIDENTIAL,
    });

    const issue = params.issueImmediately ?? true;
    return this.prisma.generatedDocument.create({
      data: {
        documentNumber,
        templateVersionId: published.id,
        employeeId: params.employeeId,
        subjectType: params.subjectType ?? null,
        subjectId: params.subjectId ?? null,
        dataSnapshotJson: params.data as Prisma.InputJsonValue,
        renderedHtml,
        pdfObjectId: stored.id,
        sha256,
        status: issue ? GeneratedDocumentStatus.ISSUED : GeneratedDocumentStatus.DRAFT,
        issuedById: issue ? params.issuedById ?? null : null,
        issuedAt: issue ? new Date() : null,
      },
    });
  }

  async listGeneratedDocuments(filters: {
    employeeId?: string;
    subjectType?: string;
    subjectId?: string;
  }) {
    return this.prisma.generatedDocument.findMany({
      where: {
        ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
        ...(filters.subjectType ? { subjectType: filters.subjectType } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      },
      include: {
        templateVersion: {
          include: { template: { select: { key: true, name: true, category: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async voidDocument(documentId: string, reason: string) {
    const doc = await this.prisma.generatedDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundError('Generated document not found');
    if (doc.status === GeneratedDocumentStatus.VOID) {
      throw new BadRequestError('Document is already void');
    }
    return this.prisma.generatedDocument.update({
      where: { id: documentId },
      data: {
        status: GeneratedDocumentStatus.VOID,
        voidReason: reason,
        voidedAt: new Date(),
      },
    });
  }
}
