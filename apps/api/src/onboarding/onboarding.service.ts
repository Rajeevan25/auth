import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  EmploymentType,
  Gender,
  OnboardingCaseStatus,
  OnboardingTaskPhase,
  OnboardingTaskStatus,
  TemplateStatus,
} from '@prisma/client';
import crypto from 'crypto';
import { env } from '../config/env.config';
import { LegalEntitiesService } from '../lifecycle/legal-entities.service';
import { ProbationService } from '../lifecycle/probation.service';
import { MailService } from '../mail/mail.service';
import { encryptSensitiveValue, maskAccountNumber } from '../payroll/payroll-crypto.utils';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors';

export interface AssetRequestCreator {
  createRequestFromOnboarding(params: {
    employeeId: string;
    legalEntityId: string;
    title: string;
    onboardingTaskId: string;
  }): Promise<void>;
}

@Injectable()
export class OnboardingService implements OnModuleInit {
  private readonly logger = new Logger(OnboardingService.name);
  private assetRequestCreator?: AssetRequestCreator;

  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
    private readonly scheduler: SchedulerService,
    private readonly legalEntities: LegalEntitiesService,
    private readonly probation: ProbationService,
  ) {}

  registerAssetRequestCreator(creator: AssetRequestCreator): void {
    this.assetRequestCreator = creator;
  }

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'onboarding.overdue-tasks',
      intervalMs: 6 * 60 * 60 * 1000,
      handler: () => this.checkOverdueTasks().then(() => undefined),
    });
  }

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  async getOverview() {
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalCases,
      joiningThisWeek,
      inProgress,
      completedCases,
      overdueTasks,
      pendingDocs,
      pendingPolicies,
      pendingAssets,
      pendingIt,
    ] = await Promise.all([
      this.prisma.onboardingCase.count(),
      this.prisma.onboardingCase.count({
        where: {
          status: { in: [OnboardingCaseStatus.PREBOARDING, OnboardingCaseStatus.READY_TO_JOIN] },
          joiningDate: { gte: now, lte: in7Days },
        },
      }),
      this.prisma.onboardingCase.count({
        where: {
          status: {
            in: [
              OnboardingCaseStatus.PREBOARDING,
              OnboardingCaseStatus.READY_TO_JOIN,
              OnboardingCaseStatus.ACTIVE,
            ],
          },
        },
      }),
      this.prisma.onboardingCase.count({ where: { status: OnboardingCaseStatus.COMPLETED } }),
      this.prisma.onboardingTask.count({
        where: {
          status: { in: [OnboardingTaskStatus.PENDING, OnboardingTaskStatus.IN_PROGRESS, OnboardingTaskStatus.OVERDUE] },
          dueDate: { lt: now },
        },
      }),
      this.prisma.onboardingTask.count({
        where: { actionType: 'DOCUMENT_REQUEST', status: { not: OnboardingTaskStatus.COMPLETED } },
      }),
      this.prisma.onboardingTask.count({
        where: { actionType: 'POLICY_ACK', status: { not: OnboardingTaskStatus.COMPLETED } },
      }),
      this.prisma.onboardingTask.count({
        where: { actionType: 'ASSET_REQUEST', status: { not: OnboardingTaskStatus.COMPLETED } },
      }),
      this.prisma.onboardingTask.count({
        where: { actionType: 'IT_REQUEST', status: { not: OnboardingTaskStatus.COMPLETED } },
      }),
    ]);

    const completionRate = totalCases > 0 ? Math.round((completedCases / totalCases) * 100) : 0;

    return {
      totalCases,
      joiningThisWeek,
      inProgress,
      overdueTasks,
      pendingDocs,
      pendingPolicies,
      pendingAssets,
      pendingIt,
      completionRate,
    };
  }

  async listTemplates() {
    return this.prisma.onboardingTemplate.findMany({
      where: { isActive: true },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          include: { tasks: { orderBy: { sortOrder: 'asc' } } },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async createTemplate(dto: {
    code: string;
    name: string;
    legalEntityId?: string;
    departmentId?: string;
    designationId?: string;
    employmentType?: EmploymentType;
    isDefault?: boolean;
    publishImmediately?: boolean;
    tasks: Array<{
      title: string;
      description?: string;
      phase: OnboardingTaskPhase;
      ownerRole: string;
      dueOffsetDays: number;
      actionType?: string;
      requiresEvidence?: boolean;
      requiresReviewer?: boolean;
      isMandatory?: boolean;
    }>;
  }) {
    const existing = await this.prisma.onboardingTemplate.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictError(`Template "${dto.code}" already exists`);

    return this.prisma.onboardingTemplate.create({
      data: {
        code: dto.code.toUpperCase(),
        name: dto.name,
        legalEntityId: dto.legalEntityId ?? null,
        departmentId: dto.departmentId ?? null,
        designationId: dto.designationId ?? null,
        employmentType: dto.employmentType ?? null,
        isDefault: dto.isDefault ?? false,
        versions: {
          create: {
            version: 1,
            status: dto.publishImmediately ? TemplateStatus.PUBLISHED : TemplateStatus.DRAFT,
            publishedAt: dto.publishImmediately ? new Date() : null,
            tasks: {
              create: dto.tasks.map((t, idx) => ({
                title: t.title,
                description: t.description ?? null,
                phase: t.phase,
                ownerRole: t.ownerRole,
                dueOffsetDays: t.dueOffsetDays,
                actionType: t.actionType ?? 'TASK',
                requiresEvidence: t.requiresEvidence ?? false,
                requiresReviewer: t.requiresReviewer ?? false,
                isMandatory: t.isMandatory ?? true,
                sortOrder: idx + 1,
              })),
            },
          },
        },
      },
      include: { versions: { include: { tasks: true } } },
    });
  }

  async createCaseFromHandover(handoverId: string, templateId?: string) {
    const existing = await this.prisma.onboardingCase.findUnique({ where: { handoverId } });
    if (existing) return existing;

    const handover = await this.prisma.onboardingHandover.findUnique({
      where: { id: handoverId },
      include: {
        offer: true,
        application: { include: { candidate: true } },
      },
    });
    if (!handover) throw new NotFoundError('Onboarding handover not found');

    const defaultEntity = await this.legalEntities.getDefaultEntity();

    return this.createCaseInternal({
      handoverId: handover.id,
      applicationId: handover.applicationId,
      legalEntityId: defaultEntity.id,
      candidateName: handover.application.candidate.fullName,
      candidateEmail: handover.application.candidate.email,
      joiningDate: handover.confirmedJoiningDate ?? handover.offer.proposedJoiningDate,
      departmentId: handover.offer.departmentId,
      designationId: handover.offer.designationId ?? undefined,
      employmentType: handover.offer.employmentType,
      templateId,
    });
  }

  async createStandaloneCase(dto: {
    candidateName: string;
    candidateEmail: string;
    joiningDate: string;
    legalEntityId?: string;
    templateId?: string;
  }) {
    const defaultEntity = await this.legalEntities.getDefaultEntity();
    return this.createCaseInternal({
      legalEntityId: dto.legalEntityId ?? defaultEntity.id,
      candidateName: dto.candidateName,
      candidateEmail: dto.candidateEmail,
      joiningDate: new Date(dto.joiningDate),
      templateId: dto.templateId,
    });
  }

  private async createCaseInternal(params: {
    handoverId?: string;
    applicationId?: string;
    legalEntityId: string;
    candidateName: string;
    candidateEmail: string;
    joiningDate: Date;
    departmentId?: string;
    designationId?: string;
    employmentType?: EmploymentType;
    templateId?: string;
  }) {
    const templates = await this.prisma.onboardingTemplate.findMany({
      where: { isActive: true },
      include: {
        versions: {
          where: { status: TemplateStatus.PUBLISHED },
          orderBy: { version: 'desc' },
          take: 1,
          include: { tasks: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });

    const chosen =
      (params.templateId ? templates.find((t) => t.id === params.templateId) : undefined) ??
      templates.find(
        (t) =>
          t.versions.length > 0 &&
          (!t.departmentId || t.departmentId === params.departmentId) &&
          (!t.designationId || t.designationId === params.designationId) &&
          (!t.employmentType || t.employmentType === params.employmentType) &&
          !t.isDefault,
      ) ??
      templates.find((t) => t.isDefault && t.versions.length > 0) ??
      templates.find((t) => t.versions.length > 0);

    const publishedVersion = chosen?.versions[0];
    const caseNumber = await this.numbering.next('ONBOARDING_CASE', undefined, {
      prefix: 'ONB-',
      padding: 5,
    });

    return this.prisma.onboardingCase.create({
      data: {
        caseNumber,
        handoverId: params.handoverId ?? null,
        applicationId: params.applicationId ?? null,
        legalEntityId: params.legalEntityId,
        templateVersionId: publishedVersion?.id ?? null,
        candidateName: params.candidateName,
        candidateEmail: params.candidateEmail,
        joiningDate: params.joiningDate,
        status: OnboardingCaseStatus.PREBOARDING,
        preboardingProfile: { create: {} },
        tasks: publishedVersion
          ? {
              create: publishedVersion.tasks.map((t) => {
                const due = new Date(params.joiningDate);
                due.setDate(due.getDate() + t.dueOffsetDays);
                return {
                  title: t.title,
                  description: t.description,
                  phase: t.phase,
                  ownerRole: t.ownerRole,
                  actionType: t.actionType,
                  dueDate: due,
                  requiresEvidence: t.requiresEvidence,
                  requiresReviewer: t.requiresReviewer,
                  isMandatory: t.isMandatory,
                };
              }),
            }
          : undefined,
      },
      include: { tasks: true, preboardingProfile: true },
    });
  }

  async listCases(status?: OnboardingCaseStatus) {
    return this.prisma.onboardingCase.findMany({
      where: status ? { status } : {},
      include: {
        tasks: { orderBy: { dueDate: 'asc' } },
        policyAcks: true,
        preboardingProfile: {
          select: {
            id: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            country: true,
            postalCode: true,
            dateOfBirth: true,
            gender: true,
            maritalStatus: true,
            emergencyContactName: true,
            emergencyContactPhone: true,
            emergencyContactRelation: true,
            bankName: true,
            bankBranch: true,
            accountHolderName: true,
            accountNumberMasked: true,
            updatedAt: true,
          },
        },
      },
      orderBy: [{ joiningDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getCaseById(id: string) {
    const c = await this.prisma.onboardingCase.findUnique({
      where: { id },
      include: {
        tasks: { orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] },
        preboardingProfile: true,
        policyAcks: true,
        templateVersion: { include: { template: true } },
      },
    });
    if (!c) throw new NotFoundError('Onboarding case not found');
    return c;
  }

  async listMyOnboarding(userId: string) {
    return this.prisma.onboardingCase.findFirst({
      where: { employeeId: userId },
      include: {
        tasks: { orderBy: [{ dueDate: 'asc' }] },
        policyAcks: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async issuePreboardingLink(caseId: string) {
    const c = await this.prisma.onboardingCase.findUnique({ where: { id: caseId } });
    if (!c) throw new NotFoundError('Onboarding case not found');

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.prisma.preboardingAccessToken.create({
      data: { caseId: c.id, tokenHash, expiresAt },
    });

    const portalUrl = `${env.FRONTEND_URL}/preboarding?token=${rawToken}`;
    await this.mail.sendEmail({
      to: c.candidateEmail,
      subject: `Welcome! Complete your Pre-boarding (${c.caseNumber})`,
      text: `Hi ${c.candidateName},\n\nPlease complete your pre-boarding details before your joining date (${c.joiningDate.toISOString().slice(0, 10)}):\n${portalUrl}`,
    });

    return { portalUrl, token: rawToken, expiresAt };
  }

  private async resolveToken(rawToken: string) {
    if (!rawToken) throw new UnauthorizedError('Pre-boarding token is required');
    const tokenHash = this.hashToken(rawToken);
    const record = await this.prisma.preboardingAccessToken.findUnique({
      where: { tokenHash },
      include: {
        onboardingCase: {
          include: {
            tasks: { orderBy: { dueDate: 'asc' } },
            preboardingProfile: true,
            policyAcks: true,
          },
        },
      },
    });
    if (!record || record.revokedAt || new Date() > record.expiresAt) {
      throw new UnauthorizedError('Pre-boarding link is invalid or expired');
    }
    return record.onboardingCase;
  }

  async getPreboardingPortal(rawToken: string) {
    const c = await this.resolveToken(rawToken);
    const profile = c.preboardingProfile;
    return {
      caseNumber: c.caseNumber,
      candidateName: c.candidateName,
      candidateEmail: c.candidateEmail,
      joiningDate: c.joiningDate,
      status: c.status,
      profile: profile
        ? {
            phone: profile.phone,
            address: profile.address,
            city: profile.city,
            state: profile.state,
            country: profile.country,
            postalCode: profile.postalCode,
            dateOfBirth: profile.dateOfBirth,
            gender: profile.gender,
            maritalStatus: profile.maritalStatus,
            emergencyContactName: profile.emergencyContactName,
            emergencyContactPhone: profile.emergencyContactPhone,
            emergencyContactRelation: profile.emergencyContactRelation,
            bankName: profile.bankName,
            bankBranch: profile.bankBranch,
            accountHolderName: profile.accountHolderName,
            accountNumberMasked: profile.accountNumberMasked,
          }
        : null,
      tasks: c.tasks.filter((t) => t.ownerRole === 'EMPLOYEE'),
      policyAcks: c.policyAcks,
    };
  }

  async savePreboardingProfile(
    rawToken: string,
    dto: {
      phone?: string;
      address?: string;
      city?: string;
      state?: string;
      country?: string;
      postalCode?: string;
      dateOfBirth?: string;
      gender?: Gender;
      maritalStatus?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      emergencyContactRelation?: string;
      bankName?: string;
      bankBranch?: string;
      accountHolderName?: string;
      accountNumber?: string;
    },
  ) {
    const c = await this.resolveToken(rawToken);

    const bankEnc = dto.accountNumber ? encryptSensitiveValue(dto.accountNumber.trim()) : undefined;
    const bankMask = dto.accountNumber ? maskAccountNumber(dto.accountNumber.trim()) : undefined;

    await this.prisma.preboardingProfile.upsert({
      where: { caseId: c.id },
      create: {
        caseId: c.id,
        phone: dto.phone ?? null,
        address: dto.address ?? null,
        city: dto.city ?? null,
        state: dto.state ?? null,
        country: dto.country ?? null,
        postalCode: dto.postalCode ?? null,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        gender: dto.gender ?? null,
        maritalStatus: dto.maritalStatus ?? null,
        emergencyContactName: dto.emergencyContactName ?? null,
        emergencyContactPhone: dto.emergencyContactPhone ?? null,
        emergencyContactRelation: dto.emergencyContactRelation ?? null,
        bankName: dto.bankName ?? null,
        bankBranch: dto.bankBranch ?? null,
        accountHolderName: dto.accountHolderName ?? null,
        accountNumberEncrypted: bankEnc ?? null,
        accountNumberMasked: bankMask ?? null,
      },
      update: {
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.state !== undefined ? { state: dto.state } : {}),
        ...(dto.country !== undefined ? { country: dto.country } : {}),
        ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode } : {}),
        ...(dto.dateOfBirth ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.maritalStatus !== undefined ? { maritalStatus: dto.maritalStatus } : {}),
        ...(dto.emergencyContactName !== undefined ? { emergencyContactName: dto.emergencyContactName } : {}),
        ...(dto.emergencyContactPhone !== undefined ? { emergencyContactPhone: dto.emergencyContactPhone } : {}),
        ...(dto.emergencyContactRelation !== undefined ? { emergencyContactRelation: dto.emergencyContactRelation } : {}),
        ...(dto.bankName !== undefined ? { bankName: dto.bankName } : {}),
        ...(dto.bankBranch !== undefined ? { bankBranch: dto.bankBranch } : {}),
        ...(dto.accountHolderName !== undefined ? { accountHolderName: dto.accountHolderName } : {}),
        ...(bankEnc ? { accountNumberEncrypted: bankEnc, accountNumberMasked: bankMask } : {}),
      },
    });

    return this.getPreboardingPortal(rawToken);
  }

  async acknowledgePolicy(rawToken: string, policyTitle: string, ipAddress?: string) {
    const c = await this.resolveToken(rawToken);
    await this.prisma.policyAcknowledgment.create({
      data: { caseId: c.id, policyTitle, ipAddress: ipAddress ?? null },
    });
    return { acknowledged: true };
  }

  async completeTask(
    taskId: string,
    actorId: string,
    dto: { comments?: string; evidenceIds?: string[] },
  ) {
    const task = await this.prisma.onboardingTask.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundError('Onboarding task not found');

    const nextStatus = task.requiresReviewer
      ? OnboardingTaskStatus.WAITING_REVIEW
      : OnboardingTaskStatus.COMPLETED;

    return this.prisma.onboardingTask.update({
      where: { id: taskId },
      data: {
        status: nextStatus,
        comments: dto.comments ?? task.comments,
        evidenceIds: dto.evidenceIds ?? task.evidenceIds,
        completedById: actorId,
        completedAt: new Date(),
      },
    });
  }

  async reviewTask(taskId: string, actorId: string, approved: boolean) {
    const task = await this.prisma.onboardingTask.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundError('Onboarding task not found');

    return this.prisma.onboardingTask.update({
      where: { id: taskId },
      data: {
        status: approved ? OnboardingTaskStatus.COMPLETED : OnboardingTaskStatus.IN_PROGRESS,
        reviewedById: actorId,
        reviewedAt: new Date(),
      },
    });
  }

  async assignBuddy(caseId: string, buddyId: string) {
    return this.prisma.onboardingCase.update({
      where: { id: caseId },
      data: { buddyId },
    });
  }

  async linkActivatedEmployee(caseId: string, userId: string) {
    const c = await this.getCaseById(caseId);
    const p = c.preboardingProfile;

    await this.prisma.$transaction(async (tx) => {
      if (p) {
        await tx.userProfile.updateMany({
          where: { userId },
          data: {
            ...(p.phone ? { phone: p.phone } : {}),
            ...(p.address ? { address: p.address } : {}),
            ...(p.city ? { city: p.city } : {}),
            ...(p.state ? { state: p.state } : {}),
            ...(p.country ? { country: p.country } : {}),
            ...(p.postalCode ? { postalCode: p.postalCode } : {}),
            ...(p.dateOfBirth ? { dateOfBirth: p.dateOfBirth } : {}),
            ...(p.gender ? { gender: p.gender } : {}),
            ...(p.maritalStatus ? { maritalStatus: p.maritalStatus } : {}),
            ...(p.emergencyContactName ? { emergencyContactName: p.emergencyContactName } : {}),
            ...(p.emergencyContactPhone ? { emergencyContactPhone: p.emergencyContactPhone } : {}),
            ...(p.emergencyContactRelation ? { emergencyContactRelation: p.emergencyContactRelation } : {}),
          },
        });
        if (p.bankName || p.accountNumberEncrypted) {
          await tx.employeePayrollProfile.updateMany({
            where: { userId },
            data: {
              bankName: p.bankName,
              bankBranch: p.bankBranch,
              accountHolderName: p.accountHolderName,
              accountNumberEncrypted: p.accountNumberEncrypted,
              accountNumberMasked: p.accountNumberMasked,
            },
          });
        }
      }

      await tx.onboardingCase.update({
        where: { id: caseId },
        data: {
          employeeId: userId,
          status: OnboardingCaseStatus.ACTIVE,
          activatedAt: new Date(),
        },
      });

      await tx.onboardingTask.updateMany({
        where: { caseId, ownerRole: 'EMPLOYEE', assigneeId: null },
        data: { assigneeId: userId },
      });

      await tx.preboardingAccessToken.updateMany({
        where: { caseId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    // Trigger Asset Requests if Phase 6 module registered a creator
    if (this.assetRequestCreator) {
      const assetTasks = c.tasks.filter((t) => t.actionType === 'ASSET_REQUEST');
      for (const t of assetTasks) {
        await this.assetRequestCreator.createRequestFromOnboarding({
          employeeId: userId,
          legalEntityId: c.legalEntityId,
          title: t.title,
          onboardingTaskId: t.id,
        });
      }
    }

    // Start probation automatically if not started
    await this.probation.startProbation(userId).catch((err) => {
      this.logger.debug(`Probation auto-start skipped: ${(err as Error).message}`);
    });

    return this.getCaseById(caseId);
  }

  async checkOverdueTasks(now = new Date()): Promise<{ updated: number }> {
    const res = await this.prisma.onboardingTask.updateMany({
      where: {
        status: { in: [OnboardingTaskStatus.PENDING, OnboardingTaskStatus.IN_PROGRESS] },
        dueDate: { lt: now },
      },
      data: { status: OnboardingTaskStatus.OVERDUE },
    });
    return { updated: res.count };
  }
}
