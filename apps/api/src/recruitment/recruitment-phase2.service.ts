import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  CommunicationStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateApplicationDto,
  CreateCandidateDto,
  CreateCommunicationTemplateDto,
  CreatePipelineTemplateDto,
  ListApplicationsQueryDto,
  ListCandidatesQueryDto,
  MoveApplicationStageDto,
  SendCommunicationDto,
  UpdateApplicationScreeningDto,
  UpdateCandidateDto,
} from './dto/recruitment-phase2.dto';
import { RecruitmentActor } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

const HR_OPS_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.RECRUITER,
]);

const SALARY_VIEW_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.FINANCE_MANAGER,
]);

const DEFAULT_PIPELINE_STAGES: Array<{
  name: string;
  stageOrder: number;
  mappedStatus: ApplicationStatus;
  color: string;
  isTerminal: boolean;
}> = [
  { name: 'New Application', stageOrder: 1, mappedStatus: 'NEW', color: '#64748b', isTerminal: false },
  { name: 'Initial Screening', stageOrder: 2, mappedStatus: 'SCREENING', color: '#3b82f6', isTerminal: false },
  { name: 'Shortlisted', stageOrder: 3, mappedStatus: 'SHORTLISTED', color: '#6366f1', isTerminal: false },
  { name: 'Assessment', stageOrder: 4, mappedStatus: 'ASSESSMENT_PENDING', color: '#8b5cf6', isTerminal: false },
  { name: 'Interview', stageOrder: 5, mappedStatus: 'INTERVIEW_SCHEDULED', color: '#f59e0b', isTerminal: false },
  { name: 'Final Selection', stageOrder: 6, mappedStatus: 'FINAL_REVIEW', color: '#ec4899', isTerminal: false },
  { name: 'Offer', stageOrder: 7, mappedStatus: 'OFFER_SENT', color: '#14b8a6', isTerminal: false },
  { name: 'Hired', stageOrder: 8, mappedStatus: 'HIRED', color: '#10b981', isTerminal: true },
];

@Injectable()
export class RecruitmentPhase2Service {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly storageService: RecruitmentStorageService,
  ) {}

  private assertHrOps(actor: RecruitmentActor): void {
    if (!HR_OPS_ROLES.has(actor.role)) {
      throw new ForbiddenException('Only HR or Recruitment staff can perform this action');
    }
  }

  private async logAudit(
    entityType: string,
    entityId: string,
    action: string,
    actor: RecruitmentActor,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.recruitmentAuditLog.create({
      data: {
        entityType,
        entityId,
        action,
        actorId: actor.userId,
        actorRole: actor.role,
        metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  // ─── Pipeline Templates ─────────────────────────────────────────────────────

  async ensureDefaultPipeline() {
    let existing = await this.prisma.pipelineTemplate.findFirst({
      where: { isDefault: true, isActive: true },
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
    if (!existing) {
      existing = await this.prisma.pipelineTemplate.upsert({
        where: { name: 'Standard Enterprise Pipeline' },
        create: {
          name: 'Standard Enterprise Pipeline',
          description: 'Default 8-stage recruitment funnel',
          isDefault: true,
          isActive: true,
          stages: {
            create: DEFAULT_PIPELINE_STAGES,
          },
        },
        update: {},
        include: { stages: { orderBy: { stageOrder: 'asc' } } },
      });
    }
    return existing;
  }

  async listPipelineTemplates() {
    await this.ensureDefaultPipeline();
    return this.prisma.pipelineTemplate.findMany({
      where: { isActive: true },
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async createPipelineTemplate(
    actor: RecruitmentActor,
    dto: CreatePipelineTemplateDto,
  ) {
    this.assertHrOps(actor);
    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.pipelineTemplate.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.pipelineTemplate.create({
        data: {
          name: dto.name,
          description: dto.description ?? null,
          isDefault: dto.isDefault,
          stages: {
            create: [...dto.stages]
              .sort((a, b) => a.stageOrder - b.stageOrder)
              .map((s, idx) => ({
                name: s.name,
                stageOrder: idx + 1,
                mappedStatus: s.mappedStatus,
                color: s.color,
                isTerminal: s.isTerminal,
              })),
          },
        },
        include: { stages: { orderBy: { stageOrder: 'asc' } } },
      });
    });

    await this.logAudit('PipelineTemplate', created.id, 'CREATED', actor, {
      name: created.name,
    });
    return created;
  }

  // ─── Candidates ─────────────────────────────────────────────────────────────

  async listCandidates(actor: RecruitmentActor, query: ListCandidatesQueryDto) {
    const canSeeSalary = SALARY_VIEW_ROLES.has(actor.role);
    const where: Prisma.CandidateWhereInput = {
      anonymizedAt: null,
      ...(query.source ? { source: query.source } : {}),
      ...(query.tag ? { tags: { has: query.tag } } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { candidateCode: { contains: query.search, mode: 'insensitive' } },
              { currentTitle: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.candidate.findMany({
      where,
      include: {
        assignedRecruiter: { select: { id: true, name: true } },
        documents: {
          select: { id: true, type: true, fileName: true, sizeBytes: true, uploadedAt: true },
        },
        _count: { select: { applications: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return rows.map((c) => ({
      ...c,
      currentSalary: canSeeSalary ? c.currentSalary : null,
      expectedSalary: canSeeSalary ? c.expectedSalary : null,
    }));
  }

  async getCandidate(actor: RecruitmentActor, id: string) {
    const canSeeSalary = SALARY_VIEW_ROLES.has(actor.role);
    const candidate = await this.prisma.candidate.findUnique({
      where: { id },
      include: {
        assignedRecruiter: { select: { id: true, name: true, email: true } },
        referralEmployee: { select: { id: true, name: true, email: true } },
        documents: true,
        applications: {
          include: {
            vacancy: { select: { id: true, vacancyCode: true, title: true } },
            currentStage: true,
          },
          orderBy: { appliedAt: 'desc' },
        },
        communications: {
          orderBy: { sentAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!candidate) throw new NotFoundException('Candidate not found');

    return {
      ...candidate,
      currentSalary: canSeeSalary ? candidate.currentSalary : null,
      expectedSalary: canSeeSalary ? candidate.expectedSalary : null,
    };
  }

  async createCandidate(actor: RecruitmentActor, dto: CreateCandidateDto) {
    this.assertHrOps(actor);
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.candidate.findUnique({
      where: { normalizedEmail },
    });
    if (existing) {
      throw new ConflictException(
        `A candidate with email "${normalizedEmail}" already exists (${existing.candidateCode})`,
      );
    }

    const count = await this.prisma.candidate.count();
    const candidateCode = `CAN-${String(count + 1).padStart(5, '0')}`;

    const created = await this.prisma.candidate.create({
      data: {
        candidateCode,
        fullName: dto.fullName,
        email: dto.email.trim(),
        normalizedEmail,
        phone: dto.phone ?? null,
        location: dto.location ?? null,
        preferredChannel: dto.preferredChannel,
        currentTitle: dto.currentTitle ?? null,
        currentCompany: dto.currentCompany ?? null,
        totalExperienceYears: dto.totalExperienceYears ?? null,
        expectedSalary: dto.expectedSalary ?? null,
        expectedCurrency: dto.expectedCurrency.toUpperCase(),
        currentSalary: dto.currentSalary ?? null,
        noticePeriodDays: dto.noticePeriodDays ?? null,
        preferredWorkArrangement: dto.preferredWorkArrangement ?? null,
        skills: dto.skills ?? [],
        source: dto.source,
        referralEmployeeId: dto.referralEmployeeId ?? null,
        assignedRecruiterId: dto.assignedRecruiterId ?? actor.userId,
        tags: dto.tags ?? [],
      },
    });

    await this.logAudit('Candidate', created.id, 'CREATED', actor, {
      candidateCode: created.candidateCode,
    });

    return created;
  }

  async updateCandidate(
    actor: RecruitmentActor,
    id: string,
    dto: UpdateCandidateDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.candidate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Candidate not found');

    const updated = await this.prisma.candidate.update({
      where: { id },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.preferredChannel !== undefined ? { preferredChannel: dto.preferredChannel } : {}),
        ...(dto.currentTitle !== undefined ? { currentTitle: dto.currentTitle } : {}),
        ...(dto.currentCompany !== undefined ? { currentCompany: dto.currentCompany } : {}),
        ...(dto.totalExperienceYears !== undefined ? { totalExperienceYears: dto.totalExperienceYears } : {}),
        ...(dto.expectedSalary !== undefined ? { expectedSalary: dto.expectedSalary } : {}),
        ...(dto.expectedCurrency !== undefined ? { expectedCurrency: dto.expectedCurrency.toUpperCase() } : {}),
        ...(dto.currentSalary !== undefined ? { currentSalary: dto.currentSalary } : {}),
        ...(dto.noticePeriodDays !== undefined ? { noticePeriodDays: dto.noticePeriodDays } : {}),
        ...(dto.preferredWorkArrangement !== undefined ? { preferredWorkArrangement: dto.preferredWorkArrangement } : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
        ...(dto.assignedRecruiterId !== undefined ? { assignedRecruiterId: dto.assignedRecruiterId } : {}),
      },
    });

    await this.logAudit('Candidate', id, 'UPDATED', actor, {
      changes: Object.keys(dto),
    });

    return updated;
  }

  async downloadDocument(actor: RecruitmentActor, documentId: string) {
    if (!HR_OPS_ROLES.has(actor.role) && actor.role !== UserRole.MANAGER) {
      throw new ForbiddenException('Not authorized to download candidate documents');
    }
    const doc = await this.prisma.candidateDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    const buffer = await this.storageService.readBuffer(doc.storageKey);
    return { doc, buffer };
  }

  // ─── Applications & Pipeline ────────────────────────────────────────────────

  async listApplications(actor: RecruitmentActor, query: ListApplicationsQueryDto) {
    const where: Prisma.ApplicationWhereInput = {
      ...(query.vacancyId ? { vacancyId: query.vacancyId } : {}),
      ...(query.candidateId ? { candidateId: query.candidateId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { applicationCode: { contains: query.search, mode: 'insensitive' } },
              { candidate: { fullName: { contains: query.search, mode: 'insensitive' } } },
              { candidate: { email: { contains: query.search, mode: 'insensitive' } } },
              { vacancy: { title: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    if (!HR_OPS_ROLES.has(actor.role)) {
      where.vacancy = { hiringManagerId: actor.userId };
    }

    return this.prisma.application.findMany({
      where,
      include: {
        candidate: {
          select: {
            id: true,
            candidateCode: true,
            fullName: true,
            email: true,
            phone: true,
            currentTitle: true,
            totalExperienceYears: true,
            skills: true,
            documents: {
              select: { id: true, type: true, fileName: true },
            },
          },
        },
        vacancy: {
          select: {
            id: true,
            vacancyCode: true,
            title: true,
            department: { select: { id: true, name: true } },
            pipelineTemplateId: true,
          },
        },
        currentStage: true,
        assignedRecruiter: { select: { id: true, name: true } },
        stageHistory: {
          include: {
            fromStage: { select: { name: true } },
            toStage: { select: { name: true } },
            changedBy: { select: { id: true, name: true } },
          },
          orderBy: { changedAt: 'desc' },
          take: 10,
        },
      },
      orderBy: [{ appliedAt: 'desc' }],
    });
  }

  async createApplication(actor: RecruitmentActor, dto: CreateApplicationDto) {
    this.assertHrOps(actor);

    const [candidate, vacancy] = await Promise.all([
      this.prisma.candidate.findUnique({ where: { id: dto.candidateId } }),
      this.prisma.jobVacancy.findUnique({ where: { id: dto.vacancyId } }),
    ]);
    if (!candidate) throw new NotFoundException('Candidate not found');
    if (!vacancy) throw new NotFoundException('Job vacancy not found');

    const duplicate = await this.prisma.application.findUnique({
      where: {
        candidateId_vacancyId: {
          candidateId: dto.candidateId,
          vacancyId: dto.vacancyId,
        },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Candidate already has an application (${duplicate.applicationCode}) for this vacancy`,
      );
    }

    const defaultPipeline = await this.ensureDefaultPipeline();
    const pipelineId = vacancy.pipelineTemplateId ?? defaultPipeline.id;
    const firstStage = await this.prisma.pipelineStage.findFirst({
      where: { templateId: pipelineId },
      orderBy: { stageOrder: 'asc' },
    });

    const count = await this.prisma.application.count();
    const applicationCode = `APP-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          applicationCode,
          candidateId: dto.candidateId,
          vacancyId: dto.vacancyId,
          source: dto.source,
          agencyName: dto.agencyName ?? null,
          referralEmployeeId: dto.referralEmployeeId ?? null,
          assignedRecruiterId: dto.assignedRecruiterId ?? actor.userId,
          currentStageId: firstStage?.id ?? null,
          status: firstStage?.mappedStatus ?? ApplicationStatus.NEW,
          recruiterNotes: dto.recruiterNotes ?? null,
        },
      });

      await tx.applicationStageHistory.create({
        data: {
          applicationId: app.id,
          toStageId: firstStage?.id ?? null,
          toStatus: app.status,
          changedById: actor.userId,
          note: 'Application created',
        },
      });

      return app;
    });

    await this.logAudit('Application', created.id, 'CREATED', actor, {
      applicationCode: created.applicationCode,
      vacancyId: dto.vacancyId,
    });

    return created;
  }

  async moveApplicationStage(
    actor: RecruitmentActor,
    applicationId: string,
    dto: MoveApplicationStageDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.application.findUnique({
      where: { id: applicationId },
    });
    if (!existing) throw new NotFoundException('Application not found');

    let targetStage = null;
    if (dto.toStageId) {
      targetStage = await this.prisma.pipelineStage.findUnique({
        where: { id: dto.toStageId },
      });
      if (!targetStage) throw new NotFoundException('Target pipeline stage not found');
    }

    const nextStatus =
      dto.toStatus ?? targetStage?.mappedStatus ?? existing.status;

    if (nextStatus === ApplicationStatus.REJECTED && !dto.rejectionReason?.trim()) {
      throw new BadRequestException('rejectionReason is required when rejecting an application');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.update({
        where: { id: applicationId },
        data: {
          ...(targetStage ? { currentStageId: targetStage.id } : {}),
          status: nextStatus,
          ...(dto.rejectionReason !== undefined
            ? { rejectionReason: dto.rejectionReason }
            : {}),
          ...(dto.withdrawalReason !== undefined
            ? { withdrawalReason: dto.withdrawalReason }
            : {}),
        },
        include: {
          candidate: { select: { id: true, fullName: true, email: true } },
          vacancy: { select: { id: true, title: true } },
          currentStage: true,
        },
      });

      await tx.applicationStageHistory.create({
        data: {
          applicationId,
          fromStageId: existing.currentStageId,
          toStageId: targetStage?.id ?? existing.currentStageId,
          fromStatus: existing.status,
          toStatus: nextStatus,
          changedById: actor.userId,
          note: dto.note ?? dto.rejectionReason ?? dto.withdrawalReason ?? null,
        },
      });

      return app;
    });

    await this.logAudit('Application', applicationId, 'STAGE_MOVED', actor, {
      fromStatus: existing.status,
      toStatus: nextStatus,
      toStageId: targetStage?.id,
    });

    return updated;
  }

  async updateApplicationScreening(
    actor: RecruitmentActor,
    applicationId: string,
    dto: UpdateApplicationScreeningDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.application.findUnique({
      where: { id: applicationId },
    });
    if (!existing) throw new NotFoundException('Application not found');

    return this.prisma.application.update({
      where: { id: applicationId },
      data: {
        ...(dto.score !== undefined ? { score: dto.score } : {}),
        ...(dto.recruiterNotes !== undefined
          ? { recruiterNotes: dto.recruiterNotes }
          : {}),
        ...(dto.screeningChecklist !== undefined
          ? {
              screeningChecklist:
                dto.screeningChecklist as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });
  }

  // ─── Communication Templates & Dispatch ─────────────────────────────────────

  async listCommunicationTemplates() {
    return this.prisma.communicationTemplate.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createCommunicationTemplate(
    actor: RecruitmentActor,
    dto: CreateCommunicationTemplateDto,
  ) {
    this.assertHrOps(actor);
    return this.prisma.communicationTemplate.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name,
        channel: dto.channel,
        subject: dto.subject,
        bodyTemplate: dto.bodyTemplate,
      },
    });
  }

  async listCommunicationLogs(candidateId?: string, applicationId?: string) {
    return this.prisma.communicationLog.findMany({
      where: {
        ...(candidateId ? { candidateId } : {}),
        ...(applicationId ? { applicationId } : {}),
      },
      include: {
        candidate: { select: { id: true, fullName: true, email: true } },
        application: {
          select: {
            id: true,
            applicationCode: true,
            vacancy: { select: { title: true } },
          },
        },
        sentBy: { select: { id: true, name: true } },
      },
      orderBy: { sentAt: 'desc' },
      take: 100,
    });
  }

  private renderPlaceholders(
    text: string,
    vars: Record<string, string>,
  ): string {
    return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
  }

  async sendCommunication(
    actor: RecruitmentActor,
    dto: SendCommunicationDto,
  ) {
    this.assertHrOps(actor);
    const candidate = await this.prisma.candidate.findUnique({
      where: { id: dto.candidateId },
    });
    if (!candidate) throw new NotFoundException('Candidate not found');

    const application = dto.applicationId
      ? await this.prisma.application.findUnique({
          where: { id: dto.applicationId },
          include: { vacancy: { select: { title: true } } },
        })
      : null;

    const vars: Record<string, string> = {
      candidate_name: candidate.fullName,
      job_title: application?.vacancy?.title ?? '',
      company_name: 'Our Company',
    };

    const renderedSubject = this.renderPlaceholders(dto.subject, vars);
    const renderedBody = this.renderPlaceholders(dto.body, vars);

    let status: CommunicationStatus = CommunicationStatus.LOGGED;
    if (dto.channel === 'EMAIL') {
      const sent = await this.mailService.sendEmail({
        to: candidate.email,
        subject: renderedSubject,
        text: renderedBody,
      });
      status = sent ? CommunicationStatus.SENT : CommunicationStatus.LOGGED;
    }

    return this.prisma.communicationLog.create({
      data: {
        candidateId: candidate.id,
        applicationId: dto.applicationId ?? null,
        templateId: dto.templateId ?? null,
        channel: dto.channel,
        recipient: candidate.email,
        subject: renderedSubject,
        body: renderedBody,
        status,
        sentById: actor.userId,
      },
    });
  }
}
