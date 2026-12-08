import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ClearanceDepartment,
  ClearanceItemStatus,
  EmploymentStatus,
  ExitCaseStatus,
  ExitType,
  LifecycleEventStatus,
  LifecycleEventType,
  NoticeBuyoutType,
  Prisma,
  RehireEligibilityStatus,
  ResignationStatus,
  SettlementStatus,
} from '@prisma/client';
import { LegalEntitiesService } from '../lifecycle/legal-entities.service';
import { LifecycleApplierService } from '../lifecycle/lifecycle-applier.service';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { ScheduledActionService } from '../platform/scheduler/scheduled-action.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';

export interface ClearanceProvider {
  readonly key: string;
  generateItems(exitCase: {
    id: string;
    employeeId: string;
    legalEntityId: string;
    approvedLwd: Date;
  }): Promise<Array<{ department: ClearanceDepartment; title: string; assigneeId?: string }>>;
}

@Injectable()
export class OffboardingService implements OnModuleInit {
  private readonly logger = new Logger(OffboardingService.name);
  private readonly clearanceProviders: ClearanceProvider[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly scheduledActions: ScheduledActionService,
    private readonly notifications: NotificationsService,
    private readonly templates: TemplatesService,
    private readonly applier: LifecycleApplierService,
    private readonly legalEntities: LegalEntitiesService,
  ) {}

  registerClearanceProvider(provider: ClearanceProvider): void {
    this.clearanceProviders.push(provider);
  }

  onModuleInit(): void {
    this.approvals.registerHandler('OFFBOARDING.RESIGNATION', {
      onApproved: async (instance) => {
        await this.onResignationApproved(instance.subjectId);
      },
      onRejected: async (instance) => {
        await this.prisma.resignation.updateMany({
          where: { id: instance.subjectId },
          data: { status: ResignationStatus.REJECTED },
        });
      },
      onWithdrawn: async (instance) => {
        await this.prisma.resignation.updateMany({
          where: { id: instance.subjectId },
          data: { status: ResignationStatus.WITHDRAWN, withdrawnAt: new Date() },
        });
      },
    });

    this.scheduledActions.registerHandler('APPLY_EXIT_SEPARATION', async (payload) => {
      const exitCaseId = payload.exitCaseId as string;
      if (exitCaseId) {
        await this.executeLwdSeparation(exitCaseId);
      }
    });
  }

  async getOverview() {
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [
      resignationsReceived,
      awaitingApproval,
      servingNotice,
      upcomingLwd,
      exitInterviewsPending,
      ktPending,
      clearancePending,
      settlementsPending,
      readyToClose,
    ] = await Promise.all([
      this.prisma.resignation.count(),
      this.prisma.resignation.count({
        where: { status: { in: [ResignationStatus.SUBMITTED, ResignationStatus.UNDER_REVIEW] } },
      }),
      this.prisma.exitCase.count({ where: { status: ExitCaseStatus.NOTICE } }),
      this.prisma.exitCase.count({
        where: {
          status: { in: [ExitCaseStatus.OPEN, ExitCaseStatus.NOTICE, ExitCaseStatus.CLEARANCE] },
          approvedLwd: { lte: in14Days },
        },
      }),
      this.prisma.exitInterview.count({ where: { completedAt: null } }),
      this.prisma.ktItem.count({ where: { status: 'PENDING' } }),
      this.prisma.clearanceItem.count({
        where: { status: { in: [ClearanceItemStatus.PENDING, ClearanceItemStatus.IN_PROGRESS] } },
      }),
      this.prisma.finalSettlement.count({
        where: { status: { notIn: [SettlementStatus.FINALIZED, SettlementStatus.REVERSED] } },
      }),
      this.prisma.exitCase.count({ where: { status: ExitCaseStatus.READY_TO_CLOSE } }),
    ]);

    return {
      resignationsReceived,
      awaitingApproval,
      servingNotice,
      upcomingLwd,
      exitInterviewsPending,
      ktPending,
      clearancePending,
      settlementsPending,
      readyToClose,
    };
  }

  async listReasons() {
    return this.prisma.resignationReason.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async submitResignation(
    employeeId: string,
    dto: {
      proposedLwd: string;
      reasonId: string;
      description: string;
      attachmentIds?: string[];
      employeeConfirmed: boolean;
    },
    ipAddress?: string,
  ) {
    if (!dto.employeeConfirmed) {
      throw new BadRequestError('Employee confirmation is required to submit resignation');
    }

    const active = await this.prisma.resignation.findFirst({
      where: {
        employeeId,
        status: { in: [ResignationStatus.SUBMITTED, ResignationStatus.UNDER_REVIEW, ResignationStatus.APPROVED] },
      },
    });
    if (active) {
      throw new ConflictError('You already have an active or approved resignation');
    }

    const employee = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true, legalEntityId: true, departmentId: true, designationId: true, employeeCategoryId: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');

    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const legalEntityId = employee.legalEntityId ?? defaultEntity.id;
    const resignationNumber = await this.numbering.next('RESIGNATION', undefined, { prefix: 'RES-', padding: 5 });

    const created = await this.prisma.resignation.create({
      data: {
        resignationNumber,
        employeeId,
        legalEntityId,
        proposedLwd: new Date(dto.proposedLwd),
        reasonId: dto.reasonId,
        description: dto.description,
        attachmentIds: dto.attachmentIds ?? [],
        contractualNoticeDays: 30,
        employeeConfirmed: dto.employeeConfirmed,
        status: ResignationStatus.UNDER_REVIEW,
      },
      include: { reason: true },
    });

    const instance = await this.approvals.start({
      processKey: 'OFFBOARDING.RESIGNATION',
      subjectType: 'Resignation',
      subjectId: created.id,
      legalEntityId,
      requesterId: employeeId,
      ipAddress,
      context: {
        employeeId,
        departmentId: employee.departmentId,
        designationId: employee.designationId,
        employeeCategoryId: employee.employeeCategoryId,
        title: `Resignation ${resignationNumber} by ${employee.name}`,
        linkUrl: '/hr/lifecycle/offboarding',
      },
    });

    return this.prisma.resignation.update({
      where: { id: created.id },
      data: { approvalInstanceId: instance.id },
      include: { reason: true },
    });
  }

  async withdrawResignation(resignationId: string, employeeId: string, reason?: string) {
    const res = await this.prisma.resignation.findUnique({ where: { id: resignationId } });
    if (!res) throw new NotFoundError('Resignation not found');
    if (res.employeeId !== employeeId) throw new ForbiddenError('Not your resignation');
    if (res.status !== ResignationStatus.SUBMITTED && res.status !== ResignationStatus.UNDER_REVIEW) {
      throw new BadRequestError('Only pending resignations can be withdrawn directly');
    }

    if (res.approvalInstanceId) {
      await this.approvals
        .withdraw({
          instanceId: res.approvalInstanceId,
          actorId: employeeId,
          comment: reason ?? 'Withdrawn by employee',
        })
        .catch(() => undefined);
    }

    return this.prisma.resignation.update({
      where: { id: res.id },
      data: {
        status: ResignationStatus.WITHDRAWN,
        withdrawnAt: new Date(),
        withdrawnReason: reason ?? null,
      },
    });
  }

  async listMyResignations(employeeId: string) {
    return this.prisma.resignation.findMany({
      where: { employeeId },
      include: { reason: true, exitCase: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listResignations() {
    const rows = await this.prisma.resignation.findMany({
      include: { reason: true, exitCase: { select: { id: true, caseNumber: true, status: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const empIds = Array.from(new Set(rows.map((r) => r.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true, department: { select: { name: true } } },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) => ({ ...r, employee: map.get(r.employeeId) ?? null }));
  }

  private async onResignationApproved(resignationId: string) {
    const res = await this.prisma.resignation.findUnique({
      where: { id: resignationId },
    });
    if (!res) return;

    await this.prisma.resignation.update({
      where: { id: res.id },
      data: { status: ResignationStatus.APPROVED },
    });

    await this.createExitCaseInternal({
      employeeId: res.employeeId,
      legalEntityId: res.legalEntityId,
      exitType: ExitType.RESIGNATION,
      resignationId: res.id,
      approvedLwd: res.proposedLwd,
      contractualDays: res.contractualNoticeDays,
    });
  }

  async createExitCase(
    actorId: string,
    dto: {
      employeeId: string;
      exitType: ExitType;
      approvedLwd: string;
      contractualDays?: number;
      noSettlementRequired?: boolean;
    },
  ) {
    const emp = await this.prisma.user.findUnique({
      where: { id: dto.employeeId },
      select: { id: true, legalEntityId: true },
    });
    if (!emp) throw new NotFoundError('Employee not found');
    const defaultEntity = await this.legalEntities.getDefaultEntity();

    return this.createExitCaseInternal({
      employeeId: emp.id,
      legalEntityId: emp.legalEntityId ?? defaultEntity.id,
      exitType: dto.exitType,
      approvedLwd: new Date(dto.approvedLwd),
      contractualDays: dto.contractualDays ?? 30,
      ownerHrId: actorId,
      noSettlementRequired: dto.noSettlementRequired ?? false,
    });
  }

  private async createExitCaseInternal(params: {
    employeeId: string;
    legalEntityId: string;
    exitType: ExitType;
    resignationId?: string;
    approvedLwd: Date;
    contractualDays: number;
    ownerHrId?: string;
    noSettlementRequired?: boolean;
  }) {
    const caseNumber = await this.numbering.next('EXIT_CASE');
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const template = await this.prisma.clearanceTemplate.findFirst({
      where: {
        isActive: true,
        OR: [{ legalEntityId: params.legalEntityId }, { legalEntityId: null }],
      },
      include: { items: true },
      orderBy: { isDefault: 'desc' },
    });

    const exitCase = await this.prisma.exitCase.create({
      data: {
        caseNumber,
        employeeId: params.employeeId,
        legalEntityId: params.legalEntityId,
        exitType: params.exitType,
        resignationId: params.resignationId ?? null,
        status: ExitCaseStatus.NOTICE,
        approvedLwd: params.approvedLwd,
        ownerHrId: params.ownerHrId ?? null,
        noSettlementRequired: params.noSettlementRequired ?? false,
        noticePeriod: {
          create: {
            contractualDays: params.contractualDays,
            requiredDays: params.contractualDays,
            startDate: today,
            expectedLwd: params.approvedLwd,
            approvedLwd: params.approvedLwd,
          },
        },
        ktPlan: { create: {} },
        exitInterview: { create: {} },
      },
    });

    // Generate clearance items from template + registered providers
    const clearanceData: Array<{
      exitCaseId: string;
      department: ClearanceDepartment;
      title: string;
      dueDate: Date;
      providerKey?: string;
    }> = (template?.items ?? []).map((it) => {
      const due = new Date(params.approvedLwd);
      due.setDate(due.getDate() + it.dueOffsetDays);
      return {
        exitCaseId: exitCase.id,
        department: it.department,
        title: it.title,
        dueDate: due,
        providerKey: it.providerKey ?? undefined,
      };
    });

    for (const provider of this.clearanceProviders) {
      const items = await provider.generateItems({
        id: exitCase.id,
        employeeId: params.employeeId,
        legalEntityId: params.legalEntityId,
        approvedLwd: params.approvedLwd,
      });
      for (const it of items) {
        clearanceData.push({
          exitCaseId: exitCase.id,
          department: it.department,
          title: it.title,
          dueDate: params.approvedLwd,
          providerKey: provider.key,
        });
      }
    }

    if (clearanceData.length > 0) {
      await this.prisma.clearanceItem.createMany({ data: clearanceData });
    }

    // Move employee to NOTICE_PERIOD via LifecycleEvent
    const eventNumber = await this.numbering.next('LIFECYCLE_EVENT');
    const noticeEv = await this.prisma.lifecycleEvent.create({
      data: {
        eventNumber,
        employeeId: params.employeeId,
        legalEntityId: params.legalEntityId,
        eventType: LifecycleEventType.STATUS_CHANGE,
        effectiveDate: today,
        status: LifecycleEventStatus.APPROVED,
        proposedJson: { employmentStatus: EmploymentStatus.NOTICE_PERIOD },
        reason: `Exit case ${caseNumber} initiated`,
        source: 'OFFBOARDING',
      },
    });
    await this.applier.applyEvent(noticeEv.id, 'OFFBOARDING');

    // Schedule LWD separation
    const runAt = new Date(params.approvedLwd);
    runAt.setUTCHours(23, 55, 0, 0);
    await this.scheduledActions.schedule({
      actionType: 'APPLY_EXIT_SEPARATION',
      runAt,
      payload: { exitCaseId: exitCase.id },
      subjectType: 'ExitCase',
      subjectId: exitCase.id,
      idempotencyKey: `exit-lwd:${exitCase.id}`,
    });

    return this.getExitCaseById(exitCase.id);
  }

  async listExitCases(status?: ExitCaseStatus) {
    const cases = await this.prisma.exitCase.findMany({
      where: status ? { status } : {},
      include: {
        noticePeriod: true,
        clearanceItems: true,
        finalSettlement: { select: { id: true, settlementNumber: true, status: true, netPayable: true } },
        rehireEligibility: true,
      },
      orderBy: [{ approvedLwd: 'asc' }, { createdAt: 'desc' }],
    });

    const empIds = Array.from(new Set(cases.map((c) => c.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true, department: { select: { name: true } } },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return cases.map((c) => ({ ...c, employee: map.get(c.employeeId) ?? null }));
  }

  async getExitCaseById(id: string) {
    const ec = await this.prisma.exitCase.findUnique({
      where: { id },
      include: {
        resignation: { include: { reason: true } },
        noticePeriod: true,
        clearanceItems: { orderBy: [{ department: 'asc' }, { createdAt: 'asc' }] },
        ktPlan: { include: { items: true } },
        exitInterview: true,
        rehireEligibility: true,
        finalSettlement: { include: { components: true, payment: true, adjustments: true } },
      },
    });
    if (!ec) throw new NotFoundError('Exit case not found');
    const employee = await this.prisma.user.findUnique({
      where: { id: ec.employeeId },
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { name: true } },
        designation: { select: { name: true } },
        profile: { select: { employeeCode: true, joiningDate: true } },
      },
    });
    return { ...ec, employee };
  }

  async updateNoticePeriod(
    exitCaseId: string,
    dto: {
      approvedLwd?: string;
      waivedDays?: number;
      shortfallDays?: number;
      buyoutType?: NoticeBuyoutType;
      notes?: string;
    },
  ) {
    const np = await this.prisma.noticePeriod.findUnique({ where: { exitCaseId } });
    if (!np) throw new NotFoundError('Notice period record not found');

    const newLwd = dto.approvedLwd ? new Date(dto.approvedLwd) : np.approvedLwd;
    const updated = await this.prisma.noticePeriod.update({
      where: { exitCaseId },
      data: {
        approvedLwd: newLwd,
        waivedDays: dto.waivedDays ?? np.waivedDays,
        shortfallDays: dto.shortfallDays ?? np.shortfallDays,
        buyoutType: dto.buyoutType ?? np.buyoutType,
        notes: dto.notes ?? np.notes,
      },
    });

    if (dto.approvedLwd) {
      await this.prisma.exitCase.update({
        where: { id: exitCaseId },
        data: { approvedLwd: newLwd },
      });
      const runAt = new Date(newLwd);
      runAt.setUTCHours(23, 55, 0, 0);
      await this.scheduledActions.schedule({
        actionType: 'APPLY_EXIT_SEPARATION',
        runAt,
        payload: { exitCaseId },
        subjectType: 'ExitCase',
        subjectId: exitCaseId,
        idempotencyKey: `exit-lwd:${exitCaseId}`,
      });
    }

    return updated;
  }

  async updateClearanceItem(
    itemId: string,
    actorId: string,
    dto: {
      status: 'IN_PROGRESS' | 'CLEARED' | 'NOT_APPLICABLE';
      comments?: string;
      evidenceIds?: string[];
    },
  ) {
    const item = await this.prisma.clearanceItem.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundError('Clearance item not found');

    return this.prisma.clearanceItem.update({
      where: { id: itemId },
      data: {
        status: dto.status as ClearanceItemStatus,
        comments: dto.comments ?? item.comments,
        evidenceIds: dto.evidenceIds ?? item.evidenceIds,
        verifiedById: dto.status === 'CLEARED' ? actorId : null,
        verifiedAt: dto.status === 'CLEARED' ? new Date() : null,
      },
    });
  }

  async waiveClearanceItem(
    itemId: string,
    actorId: string,
    dto: { reason: string; evidenceIds?: string[] },
  ) {
    const item = await this.prisma.clearanceItem.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundError('Clearance item not found');

    return this.prisma.clearanceItem.update({
      where: { id: itemId },
      data: {
        status: ClearanceItemStatus.WAIVED,
        waiverReason: dto.reason,
        waiverEvidenceIds: dto.evidenceIds ?? [],
        waivedById: actorId,
        waivedAt: new Date(),
      },
    });
  }

  async addKtItem(
    exitCaseId: string,
    dto: { topic: string; receiverId?: string; dueDate: string; notes?: string },
  ) {
    const plan = await this.prisma.knowledgeTransferPlan.findUnique({ where: { exitCaseId } });
    if (!plan) throw new NotFoundError('KT plan not found');
    return this.prisma.ktItem.create({
      data: {
        planId: plan.id,
        topic: dto.topic,
        receiverId: dto.receiverId ?? null,
        dueDate: new Date(dto.dueDate),
        notes: dto.notes ?? null,
      },
    });
  }

  async completeKtItem(itemId: string, actorId: string) {
    return this.prisma.ktItem.update({
      where: { id: itemId },
      data: { status: 'COMPLETED', signedOffBy: actorId, signedOffAt: new Date() },
    });
  }

  async submitExitInterview(
    exitCaseId: string,
    interviewerId: string,
    answersJson: Record<string, unknown>,
  ) {
    return this.prisma.exitInterview.update({
      where: { exitCaseId },
      data: {
        interviewerId,
        answersJson: answersJson as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });
  }

  async setRehireEligibility(
    exitCaseId: string,
    actorId: string,
    dto: { status: RehireEligibilityStatus; reason: string; reviewDate?: string },
  ) {
    const ec = await this.prisma.exitCase.findUnique({ where: { id: exitCaseId } });
    if (!ec) throw new NotFoundError('Exit case not found');

    return this.prisma.rehireEligibility.upsert({
      where: { exitCaseId },
      create: {
        exitCaseId,
        employeeId: ec.employeeId,
        status: dto.status,
        reason: dto.reason,
        decidedById: actorId,
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : null,
      },
      update: {
        status: dto.status,
        reason: dto.reason,
        decidedById: actorId,
        decidedAt: new Date(),
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : null,
      },
    });
  }

  async closeExitCase(exitCaseId: string) {
    const ec = await this.prisma.exitCase.findUnique({
      where: { id: exitCaseId },
      include: { clearanceItems: true, finalSettlement: true },
    });
    if (!ec) throw new NotFoundError('Exit case not found');

    const openClearance = ec.clearanceItems.filter(
      (c) =>
        c.status !== ClearanceItemStatus.CLEARED &&
        c.status !== ClearanceItemStatus.WAIVED &&
        c.status !== ClearanceItemStatus.NOT_APPLICABLE,
    );
    if (openClearance.length > 0) {
      throw new BadRequestError(
        `${openClearance.length} clearance item(s) still pending. Clear or waive them first.`,
      );
    }

    if (
      !ec.noSettlementRequired &&
      ec.finalSettlement?.status !== SettlementStatus.FINALIZED
    ) {
      throw new BadRequestError('Final settlement must be finalized before closing the exit case');
    }

    return this.prisma.exitCase.update({
      where: { id: exitCaseId },
      data: { status: ExitCaseStatus.CLOSED, closedAt: new Date() },
    });
  }

  async executeLwdSeparation(exitCaseId: string): Promise<void> {
    const ec = await this.prisma.exitCase.findUnique({ where: { id: exitCaseId } });
    if (!ec || ec.separationEventId) return;

    const eventNumber = await this.numbering.next('LIFECYCLE_EVENT');
    const targetStatus =
      ec.exitType === ExitType.TERMINATION
        ? EmploymentStatus.TERMINATED
        : EmploymentStatus.RESIGNED;

    const sepEvent = await this.prisma.lifecycleEvent.create({
      data: {
        eventNumber,
        employeeId: ec.employeeId,
        legalEntityId: ec.legalEntityId,
        eventType: LifecycleEventType.SEPARATION,
        effectiveDate: ec.approvedLwd,
        status: LifecycleEventStatus.APPROVED,
        proposedJson: { employmentStatus: targetStatus },
        reason: `Exit case ${ec.caseNumber} (${ec.exitType})`,
        source: 'OFFBOARDING_LWD',
      },
    });

    await this.applier.applyEvent(sepEvent.id, 'OFFBOARDING_LWD');

    await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({
        where: { userId: ec.employeeId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.exitCase.update({
        where: { id: ec.id },
        data: {
          separationEventId: sepEvent.id,
          status: ExitCaseStatus.CLEARANCE,
        },
      }),
    ]);

    try {
      const emp = await this.prisma.user.findUnique({
        where: { id: ec.employeeId },
        include: { designation: true, department: true, profile: true },
      });
      if (emp) {
        await this.templates.generateDocument({
          templateKey: 'RELIEVING_LETTER',
          legalEntityId: ec.legalEntityId,
          employeeId: emp.id,
          subjectType: 'ExitCase',
          subjectId: ec.id,
          data: {
            caseNumber: ec.caseNumber,
            employeeName: emp.name,
            employeeCode: emp.profile?.employeeCode ?? '',
            designation: emp.designation?.name ?? '',
            department: emp.department?.name ?? '',
            lastWorkingDate: ec.approvedLwd.toISOString().slice(0, 10),
          },
        });
      }
    } catch (err) {
      this.logger.debug(`Exit letter skipped: ${(err as Error).message}`);
    }
  }
}
