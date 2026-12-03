import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStepRole,
  ApprovalStepStatus,
  Prisma,
  RequisitionStatus,
  UserRole,
  VacancyStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelRequisitionDto,
  CreatePositionDto,
  CreateRequisitionDto,
  CreateVacancyDto,
  DecideRequisitionStepDto,
  ListPositionsQueryDto,
  ListRequisitionsQueryDto,
  ListVacanciesQueryDto,
  PublishVacancyDto,
  UpdateApprovalConfigDto,
  UpdatePositionDto,
  UpdateRequisitionDto,
  UpdateVacancyDto,
} from './dto/recruitment.dto';

export interface RecruitmentActor {
  userId: string;
  role: UserRole;
}

export interface ApprovalStepTemplate {
  stepOrder: number;
  stepRole: ApprovalStepRole;
  label: string;
  required: boolean;
}

const DEFAULT_APPROVAL_STEPS: ApprovalStepTemplate[] = [
  { stepOrder: 1, stepRole: 'DEPARTMENT_HEAD', label: 'Department Approval', required: true },
  { stepOrder: 2, stepRole: 'FINANCE_MANAGER', label: 'Finance Approval', required: true },
  { stepOrder: 3, stepRole: 'HR_MANAGER', label: 'HR Approval', required: true },
  { stepOrder: 4, stepRole: 'SENIOR_MANAGEMENT', label: 'Management Approval', required: true },
];

const HR_ADMIN_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
]);

const HR_OPS_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.RECRUITER,
]);

const REQUISITION_CREATOR_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.RECRUITER,
  UserRole.MANAGER,
  UserRole.TEAM_LEAD,
]);

@Injectable()
export class RecruitmentService {
  constructor(private readonly prisma: PrismaService) {}

  private assertHrAdmin(actor: RecruitmentActor): void {
    if (!HR_ADMIN_ROLES.has(actor.role)) {
      throw new ForbiddenException('Only HR administrators can perform this action');
    }
  }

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

  private toSlug(input: string): string {
    return input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  private async generateCode(prefix: string, count: number): Promise<string> {
    const year = new Date().getFullYear();
    return `${prefix}-${year}-${String(count + 1).padStart(3, '0')}`;
  }

  // ─── Overview ───────────────────────────────────────────────────────────────

  async getOverview(actor: RecruitmentActor) {
    const [positions, requisitions, vacancies, pendingSteps] = await Promise.all([
      this.prisma.position.findMany({
        select: {
          status: true,
          approvedHeadcount: true,
          filledHeadcount: true,
          reservedHeadcount: true,
        },
      }),
      this.prisma.hiringRequisition.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.jobVacancy.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.requisitionApprovalStep.findMany({
        where: { status: ApprovalStepStatus.PENDING },
        include: {
          requisition: {
            include: {
              position: { select: { id: true, title: true, code: true } },
              department: { select: { id: true, name: true, headId: true } },
              requestedBy: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const positionSummary = positions.reduce(
      (acc, pos) => {
        acc.total += 1;
        if (pos.status === 'ACTIVE') acc.active += 1;
        acc.approvedHeadcount += pos.approvedHeadcount;
        acc.filledHeadcount += pos.filledHeadcount;
        acc.reservedHeadcount += pos.reservedHeadcount;
        return acc;
      },
      {
        total: 0,
        active: 0,
        approvedHeadcount: 0,
        filledHeadcount: 0,
        reservedHeadcount: 0,
        availableHeadcount: 0,
      },
    );
    positionSummary.availableHeadcount = Math.max(
      0,
      positionSummary.approvedHeadcount -
        positionSummary.filledHeadcount -
        positionSummary.reservedHeadcount,
    );

    const reqCounts = Object.fromEntries(
      requisitions.map((r) => [r.status, r._count._all]),
    );
    const vacCounts = Object.fromEntries(
      vacancies.map((v) => [v.status, v._count._all]),
    );

    const actionableApprovals = pendingSteps.filter(
      (step) =>
        step.requisition.status === RequisitionStatus.IN_APPROVAL &&
        step.requisition.currentStepOrder === step.stepOrder &&
        this.canActorDecideStep(actor, step.stepRole, step.requisition.department.headId, step.approverId, step.delegatedToId),
    );

    return {
      positions: positionSummary,
      requisitions: {
        draft: reqCounts.DRAFT ?? 0,
        inApproval: (reqCounts.SUBMITTED ?? 0) + (reqCounts.IN_APPROVAL ?? 0),
        approved: reqCounts.APPROVED ?? 0,
        rejected: reqCounts.REJECTED ?? 0,
        cancelled: reqCounts.CANCELLED ?? 0,
      },
      vacancies: {
        draft: vacCounts.DRAFT ?? 0,
        published: vacCounts.PUBLISHED ?? 0,
        paused: vacCounts.PAUSED ?? 0,
        closed: vacCounts.CLOSED ?? 0,
      },
      myPendingApprovals: actionableApprovals.map((s) => ({
        stepId: s.id,
        stepOrder: s.stepOrder,
        stepRole: s.stepRole,
        requisitionId: s.requisitionId,
        requisitionNumber: s.requisition.requisitionNumber,
        positionTitle: s.requisition.position.title,
        departmentName: s.requisition.department.name,
        openings: s.requisition.openings,
        priority: s.requisition.priority,
        requestedByName: s.requisition.requestedBy.name,
        submittedAt: s.requisition.submittedAt,
      })),
    };
  }

  // ─── Reference Lookups ──────────────────────────────────────────────────────

  async getFormLookups() {
    const [departments, designations, salaryGrades, managers, recruiters] =
      await Promise.all([
        this.prisma.department.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true, headId: true, budgetCurrency: true },
          orderBy: { name: 'asc' },
        }),
        this.prisma.designation.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true, level: true },
          orderBy: { level: 'asc' },
        }),
        this.prisma.salaryGrade.findMany({
          where: { isActive: true },
          select: { id: true, code: true, name: true, minSalary: true, maxSalary: true, currency: true },
          orderBy: { code: 'asc' },
        }),
        this.prisma.user.findMany({
          where: { isActive: true },
          select: { id: true, name: true, email: true, role: true, departmentId: true },
          orderBy: { name: 'asc' },
        }),
        this.prisma.user.findMany({
          where: {
            isActive: true,
            role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE, UserRole.RECRUITER] },
          },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { name: 'asc' },
        }),
      ]);

    return { departments, designations, salaryGrades, managers, recruiters };
  }

  // ─── Positions ──────────────────────────────────────────────────────────────

  async listPositions(query: ListPositionsQueryDto) {
    const where: Prisma.PositionWhereInput = {
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
              { jobGrade: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.position.findMany({
      where,
      include: {
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, name: true, code: true, level: true } },
        salaryGrade: { select: { id: true, code: true, name: true } },
        reportingManager: { select: { id: true, name: true, email: true } },
        _count: { select: { requisitions: true, vacancies: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return rows.map((p) => ({
      ...p,
      availableHeadcount: Math.max(
        0,
        p.approvedHeadcount - p.filledHeadcount - p.reservedHeadcount,
      ),
    }));
  }

  async createPosition(actor: RecruitmentActor, dto: CreatePositionDto) {
    this.assertHrAdmin(actor);

    const existingCount = await this.prisma.position.count();
    const code = dto.code?.trim().toUpperCase() || `POS-${String(existingCount + 1).padStart(4, '0')}`;

    const duplicate = await this.prisma.position.findUnique({ where: { code } });
    if (duplicate) {
      throw new ConflictException(`Position code "${code}" already exists`);
    }

    if (
      dto.minSalary != null &&
      dto.maxSalary != null &&
      dto.minSalary > dto.maxSalary
    ) {
      throw new BadRequestException('minSalary cannot exceed maxSalary');
    }

    const created = await this.prisma.position.create({
      data: {
        code,
        title: dto.title,
        departmentId: dto.departmentId,
        designationId: dto.designationId ?? null,
        jobGrade: dto.jobGrade ?? null,
        reportingManagerId: dto.reportingManagerId ?? null,
        employmentType: dto.employmentType,
        workLocation: dto.workLocation ?? null,
        approvedHeadcount: dto.approvedHeadcount,
        salaryGradeId: dto.salaryGradeId ?? null,
        minSalary: dto.minSalary ?? null,
        maxSalary: dto.maxSalary ?? null,
        currency: dto.currency.toUpperCase(),
        requiredQualifications: dto.requiredQualifications ?? null,
        requiredSkills: dto.requiredSkills ?? [],
        minExperienceYears: dto.minExperienceYears,
        maxExperienceYears: dto.maxExperienceYears ?? null,
        status: dto.status,
        approvedById: dto.status === 'ACTIVE' ? actor.userId : null,
        approvedAt: dto.status === 'ACTIVE' ? new Date() : null,
        notes: dto.notes ?? null,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, name: true, code: true, level: true } },
      },
    });

    await this.logAudit('Position', created.id, 'CREATED', actor, {
      code: created.code,
      approvedHeadcount: created.approvedHeadcount,
    });

    return {
      ...created,
      availableHeadcount: Math.max(
        0,
        created.approvedHeadcount - created.filledHeadcount - created.reservedHeadcount,
      ),
    };
  }

  async updatePosition(
    actor: RecruitmentActor,
    id: string,
    dto: UpdatePositionDto,
  ) {
    this.assertHrAdmin(actor);
    const existing = await this.prisma.position.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Position not found');

    if (
      dto.approvedHeadcount != null &&
      dto.approvedHeadcount < existing.filledHeadcount + existing.reservedHeadcount
    ) {
      throw new BadRequestException(
        `approvedHeadcount (${dto.approvedHeadcount}) cannot be less than filled + reserved (${existing.filledHeadcount + existing.reservedHeadcount})`,
      );
    }

    const updated = await this.prisma.position.update({
      where: { id },
      data: {
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.departmentId !== undefined ? { departmentId: dto.departmentId } : {}),
        ...(dto.designationId !== undefined ? { designationId: dto.designationId } : {}),
        ...(dto.jobGrade !== undefined ? { jobGrade: dto.jobGrade } : {}),
        ...(dto.reportingManagerId !== undefined ? { reportingManagerId: dto.reportingManagerId } : {}),
        ...(dto.employmentType !== undefined ? { employmentType: dto.employmentType } : {}),
        ...(dto.workLocation !== undefined ? { workLocation: dto.workLocation } : {}),
        ...(dto.approvedHeadcount !== undefined ? { approvedHeadcount: dto.approvedHeadcount } : {}),
        ...(dto.salaryGradeId !== undefined ? { salaryGradeId: dto.salaryGradeId } : {}),
        ...(dto.minSalary !== undefined ? { minSalary: dto.minSalary } : {}),
        ...(dto.maxSalary !== undefined ? { maxSalary: dto.maxSalary } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency.toUpperCase() } : {}),
        ...(dto.requiredQualifications !== undefined ? { requiredQualifications: dto.requiredQualifications } : {}),
        ...(dto.requiredSkills !== undefined ? { requiredSkills: dto.requiredSkills } : {}),
        ...(dto.minExperienceYears !== undefined ? { minExperienceYears: dto.minExperienceYears } : {}),
        ...(dto.maxExperienceYears !== undefined ? { maxExperienceYears: dto.maxExperienceYears } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, name: true, code: true, level: true } },
      },
    });

    await this.logAudit('Position', id, 'UPDATED', actor, {
      changes: Object.keys(dto),
    });

    return {
      ...updated,
      availableHeadcount: Math.max(
        0,
        updated.approvedHeadcount - updated.filledHeadcount - updated.reservedHeadcount,
      ),
    };
  }

  // ─── Approval Config ────────────────────────────────────────────────────────

  async getApprovalConfig(): Promise<ApprovalStepTemplate[]> {
    const config = await this.prisma.recruitmentApprovalConfig.findUnique({
      where: { name: 'DEFAULT' },
    });
    if (!config || !Array.isArray(config.steps)) {
      return DEFAULT_APPROVAL_STEPS;
    }
    return config.steps as unknown as ApprovalStepTemplate[];
  }

  async updateApprovalConfig(
    actor: RecruitmentActor,
    dto: UpdateApprovalConfigDto,
  ) {
    this.assertHrAdmin(actor);
    const sorted = [...dto.steps].sort((a, b) => a.stepOrder - b.stepOrder);
    const normalized = sorted.map((step, idx) => ({
      ...step,
      stepOrder: idx + 1,
    }));

    const saved = await this.prisma.recruitmentApprovalConfig.upsert({
      where: { name: 'DEFAULT' },
      create: {
        name: 'DEFAULT',
        steps: normalized as unknown as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
      update: {
        steps: normalized as unknown as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
    });

    await this.logAudit('RecruitmentApprovalConfig', saved.id, 'UPDATED', actor, {
      stepsCount: normalized.length,
    });

    return normalized;
  }

  // ─── Hiring Requisitions ────────────────────────────────────────────────────

  async listRequisitions(actor: RecruitmentActor, query: ListRequisitionsQueryDto) {
    const where: Prisma.HiringRequisitionWhereInput = {
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.positionId ? { positionId: query.positionId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.search
        ? {
            OR: [
              { requisitionNumber: { contains: query.search, mode: 'insensitive' } },
              { reason: { contains: query.search, mode: 'insensitive' } },
              { position: { title: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    // Non-HR/Finance/Admin users only see requisitions they requested or for departments they head
    if (
      !HR_OPS_ROLES.has(actor.role) &&
      actor.role !== UserRole.FINANCE_MANAGER
    ) {
      where.OR = [
        { requestedById: actor.userId },
        { department: { headId: actor.userId } },
      ];
    }

    return this.prisma.hiringRequisition.findMany({
      where,
      include: {
        position: { select: { id: true, code: true, title: true, approvedHeadcount: true, filledHeadcount: true } },
        department: { select: { id: true, name: true, code: true, headId: true } },
        requestedBy: { select: { id: true, name: true, email: true } },
        approvalSteps: {
          include: {
            decidedBy: { select: { id: true, name: true } },
          },
          orderBy: { stepOrder: 'asc' },
        },
        revisions: {
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { revisionNumber: 'desc' },
          take: 5,
        },
        _count: { select: { vacancies: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async createRequisition(actor: RecruitmentActor, dto: CreateRequisitionDto) {
    if (!REQUISITION_CREATOR_ROLES.has(actor.role)) {
      throw new ForbiddenException('You do not have permission to create hiring requisitions');
    }

    const position = await this.prisma.position.findUnique({
      where: { id: dto.positionId },
    });
    if (!position) throw new NotFoundException('Position not found');

    const count = await this.prisma.hiringRequisition.count();
    const requisitionNumber = await this.generateCode('HR-REQ', count);

    const created = await this.prisma.hiringRequisition.create({
      data: {
        requisitionNumber,
        positionId: dto.positionId,
        departmentId: dto.departmentId ?? position.departmentId,
        requestedById: actor.userId,
        openings: dto.openings,
        employmentType: dto.employmentType,
        hiringType: dto.hiringType,
        priority: dto.priority,
        reason: dto.reason,
        targetJoiningDate: dto.targetJoiningDate
          ? new Date(dto.targetJoiningDate)
          : null,
        budgetMin: dto.budgetMin ?? position.minSalary ?? null,
        budgetMax: dto.budgetMax ?? position.maxSalary ?? null,
        currency: (dto.currency || position.currency).toUpperCase(),
        status: RequisitionStatus.DRAFT,
      },
    });

    await this.logAudit('HiringRequisition', created.id, 'CREATED', actor, {
      requisitionNumber: created.requisitionNumber,
      openings: created.openings,
    });

    if (dto.submitImmediately) {
      return this.submitRequisition(actor, created.id);
    }

    return this.prisma.hiringRequisition.findUnique({
      where: { id: created.id },
      include: {
        position: { select: { id: true, code: true, title: true } },
        department: { select: { id: true, name: true, code: true } },
        requestedBy: { select: { id: true, name: true } },
        approvalSteps: { orderBy: { stepOrder: 'asc' } },
      },
    });
  }

  async updateRequisition(
    actor: RecruitmentActor,
    id: string,
    dto: UpdateRequisitionDto,
  ) {
    const existing = await this.prisma.hiringRequisition.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Hiring requisition not found');

    if (
      existing.requestedById !== actor.userId &&
      !HR_ADMIN_ROLES.has(actor.role)
    ) {
      throw new ForbiddenException('You cannot edit this requisition');
    }

    if (
      existing.status === RequisitionStatus.CANCELLED ||
      existing.status === RequisitionStatus.REJECTED
    ) {
      throw new BadRequestException(`Cannot edit a ${existing.status} requisition`);
    }

    const nextRevision = existing.revisionNumber + 1;
    const requiresReapproval =
      existing.status === RequisitionStatus.APPROVED &&
      ((dto.openings != null && dto.openings > existing.openings) ||
        (dto.budgetMax != null &&
          existing.budgetMax != null &&
          dto.budgetMax > Number(existing.budgetMax)));

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.requisitionRevision.create({
        data: {
          requisitionId: id,
          revisionNumber: existing.revisionNumber,
          changedById: actor.userId,
          changeSummary: dto.changeSummary || 'Updated requisition details',
          snapshot: existing as unknown as Prisma.InputJsonValue,
        },
      });

      return tx.hiringRequisition.update({
        where: { id },
        data: {
          ...(dto.openings !== undefined ? { openings: dto.openings } : {}),
          ...(dto.employmentType !== undefined ? { employmentType: dto.employmentType } : {}),
          ...(dto.hiringType !== undefined ? { hiringType: dto.hiringType } : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
          ...(dto.targetJoiningDate !== undefined
            ? {
                targetJoiningDate: dto.targetJoiningDate
                  ? new Date(dto.targetJoiningDate)
                  : null,
              }
            : {}),
          ...(dto.budgetMin !== undefined ? { budgetMin: dto.budgetMin } : {}),
          ...(dto.budgetMax !== undefined ? { budgetMax: dto.budgetMax } : {}),
          ...(dto.currency !== undefined ? { currency: dto.currency.toUpperCase() } : {}),
          revisionNumber: nextRevision,
          ...(requiresReapproval
            ? { status: RequisitionStatus.DRAFT, currentStepOrder: null, approvedAt: null }
            : {}),
        },
        include: {
          position: { select: { id: true, code: true, title: true } },
          department: { select: { id: true, name: true, code: true } },
          approvalSteps: { orderBy: { stepOrder: 'asc' } },
        },
      });
    });

    await this.logAudit('HiringRequisition', id, 'UPDATED', actor, {
      revisionNumber: nextRevision,
      requiresReapproval,
    });

    return updated;
  }

  async submitRequisition(actor: RecruitmentActor, id: string) {
    const existing = await this.prisma.hiringRequisition.findUnique({
      where: { id },
      include: { department: { select: { headId: true } } },
    });
    if (!existing) throw new NotFoundException('Hiring requisition not found');
    if (existing.status !== RequisitionStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT requisitions can be submitted');
    }

    const template = await this.getApprovalConfig();
    const requiredSteps = template.filter((s) => s.required);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.requisitionApprovalStep.deleteMany({ where: { requisitionId: id } });
      await tx.requisitionApprovalStep.createMany({
        data: requiredSteps.map((s) => ({
          requisitionId: id,
          stepOrder: s.stepOrder,
          stepRole: s.stepRole,
          approverId:
            s.stepRole === 'DEPARTMENT_HEAD' ? existing.department.headId : null,
          status: ApprovalStepStatus.PENDING,
        })),
      });

      return tx.hiringRequisition.update({
        where: { id },
        data: {
          status: RequisitionStatus.IN_APPROVAL,
          currentStepOrder: requiredSteps[0]?.stepOrder ?? null,
          submittedAt: new Date(),
        },
        include: {
          position: { select: { id: true, code: true, title: true } },
          department: { select: { id: true, name: true, code: true } },
          requestedBy: { select: { id: true, name: true } },
          approvalSteps: { orderBy: { stepOrder: 'asc' } },
        },
      });
    });

    await this.logAudit('HiringRequisition', id, 'SUBMITTED', actor, {
      steps: requiredSteps.map((s) => s.stepRole),
    });

    return updated;
  }

  private canActorDecideStep(
    actor: RecruitmentActor,
    stepRole: ApprovalStepRole,
    departmentHeadId: string | null,
    approverId: string | null,
    delegatedToId: string | null,
  ): boolean {
    if (actor.role === UserRole.SUPER_ADMIN || actor.role === UserRole.ADMIN) {
      return true;
    }
    if (delegatedToId && delegatedToId === actor.userId) return true;
    if (approverId && approverId === actor.userId) return true;

    switch (stepRole) {
      case 'DEPARTMENT_HEAD':
        return departmentHeadId === actor.userId || actor.role === UserRole.MANAGER;
      case 'FINANCE_MANAGER':
        return actor.role === UserRole.FINANCE_MANAGER;
      case 'HR_MANAGER':
        return actor.role === UserRole.HR_MANAGER;
      case 'SENIOR_MANAGEMENT':
        return false; // Handled by SUPER_ADMIN / ADMIN above
    }
  }

  async decideRequisitionStep(
    actor: RecruitmentActor,
    requisitionId: string,
    stepId: string,
    dto: DecideRequisitionStepDto,
  ) {
    const requisition = await this.prisma.hiringRequisition.findUnique({
      where: { id: requisitionId },
      include: {
        department: { select: { headId: true } },
        approvalSteps: { orderBy: { stepOrder: 'asc' } },
      },
    });
    if (!requisition) throw new NotFoundException('Hiring requisition not found');
    if (requisition.status !== RequisitionStatus.IN_APPROVAL) {
      throw new BadRequestException('Requisition is not awaiting approval');
    }

    const step = requisition.approvalSteps.find((s) => s.id === stepId);
    if (!step) throw new NotFoundException('Approval step not found');
    if (step.stepOrder !== requisition.currentStepOrder) {
      throw new BadRequestException('This approval step is not currently active');
    }

    if (
      !this.canActorDecideStep(
        actor,
        step.stepRole,
        requisition.department.headId,
        step.approverId,
        step.delegatedToId,
      )
    ) {
      throw new ForbiddenException('You are not authorized to decide this approval step');
    }

    const nextStep = requisition.approvalSteps.find(
      (s) => s.stepOrder > step.stepOrder && s.status === ApprovalStepStatus.PENDING,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.requisitionApprovalStep.update({
        where: { id: stepId },
        data: {
          status:
            dto.decision === 'APPROVED'
              ? ApprovalStepStatus.APPROVED
              : ApprovalStepStatus.REJECTED,
          decisionNotes: dto.notes ?? null,
          decidedById: actor.userId,
          decidedAt: new Date(),
        },
      });

      const nextStatus =
        dto.decision === 'REJECTED'
          ? RequisitionStatus.REJECTED
          : nextStep
            ? RequisitionStatus.IN_APPROVAL
            : RequisitionStatus.APPROVED;

      return tx.hiringRequisition.update({
        where: { id: requisitionId },
        data: {
          status: nextStatus,
          currentStepOrder:
            dto.decision === 'APPROVED' && nextStep ? nextStep.stepOrder : null,
          approvedAt: nextStatus === RequisitionStatus.APPROVED ? new Date() : null,
        },
        include: {
          position: { select: { id: true, code: true, title: true } },
          department: { select: { id: true, name: true, code: true } },
          approvalSteps: { orderBy: { stepOrder: 'asc' } },
        },
      });
    });

    await this.logAudit('HiringRequisition', requisitionId, `STEP_${dto.decision}`, actor, {
      stepId,
      stepRole: step.stepRole,
      notes: dto.notes,
    });

    return updated;
  }

  async cancelRequisition(
    actor: RecruitmentActor,
    id: string,
    dto: CancelRequisitionDto,
  ) {
    const existing = await this.prisma.hiringRequisition.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Hiring requisition not found');

    if (
      existing.requestedById !== actor.userId &&
      !HR_ADMIN_ROLES.has(actor.role)
    ) {
      throw new ForbiddenException('You cannot cancel this requisition');
    }

    if (existing.status === RequisitionStatus.CANCELLED) {
      throw new BadRequestException('Requisition is already cancelled');
    }

    const updated = await this.prisma.hiringRequisition.update({
      where: { id },
      data: {
        status: RequisitionStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: dto.reason,
        currentStepOrder: null,
      },
    });

    await this.logAudit('HiringRequisition', id, 'CANCELLED', actor, {
      reason: dto.reason,
    });

    return updated;
  }

  // ─── Job Vacancies ──────────────────────────────────────────────────────────

  async listVacancies(query: ListVacanciesQueryDto) {
    const where: Prisma.JobVacancyWhereInput = {
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.positionId ? { positionId: query.positionId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { vacancyCode: { contains: query.search, mode: 'insensitive' } },
              { location: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.jobVacancy.findMany({
      where,
      include: {
        position: { select: { id: true, code: true, title: true } },
        department: { select: { id: true, name: true, code: true } },
        requisition: { select: { id: true, requisitionNumber: true, status: true } },
        hiringManager: { select: { id: true, name: true, email: true } },
        recruiter: { select: { id: true, name: true, email: true } },
        channels: true,
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async createVacancy(actor: RecruitmentActor, dto: CreateVacancyDto) {
    this.assertHrOps(actor);

    const position = await this.prisma.position.findUnique({
      where: { id: dto.positionId },
    });
    if (!position) throw new NotFoundException('Position not found');

    if (dto.requisitionId) {
      const req = await this.prisma.hiringRequisition.findUnique({
        where: { id: dto.requisitionId },
      });
      if (!req) throw new NotFoundException('Hiring requisition not found');
      if (req.status !== RequisitionStatus.APPROVED) {
        throw new BadRequestException(
          'A vacancy can only be linked to an APPROVED hiring requisition',
        );
      }
    }

    const count = await this.prisma.jobVacancy.count();
    const vacancyCode =
      dto.vacancyCode?.trim().toUpperCase() ||
      (await this.generateCode('VAC', count));

    const baseSlug = this.toSlug(dto.title) || 'vacancy';
    const slug = `${baseSlug}-${vacancyCode.toLowerCase()}`;

    const created = await this.prisma.jobVacancy.create({
      data: {
        vacancyCode,
        slug,
        title: dto.title,
        requisitionId: dto.requisitionId ?? null,
        positionId: dto.positionId,
        departmentId: dto.departmentId ?? position.departmentId,
        openings: dto.openings,
        workArrangement: dto.workArrangement,
        employmentType: dto.employmentType,
        location: dto.location ?? position.workLocation ?? null,
        minExperienceYears: dto.minExperienceYears,
        maxExperienceYears: dto.maxExperienceYears ?? null,
        salaryMin: dto.salaryMin ?? position.minSalary ?? null,
        salaryMax: dto.salaryMax ?? position.maxSalary ?? null,
        currency: (dto.currency || position.currency).toUpperCase(),
        isSalaryConfidential: dto.isSalaryConfidential,
        applicationDeadline: dto.applicationDeadline
          ? new Date(dto.applicationDeadline)
          : null,
        hiringManagerId: dto.hiringManagerId ?? position.reportingManagerId ?? null,
        recruiterId: dto.recruiterId ?? actor.userId,
        status: VacancyStatus.DRAFT,
        jdOverview: dto.jdOverview ?? null,
        jdAboutCompany: dto.jdAboutCompany ?? null,
        jdResponsibilities: dto.jdResponsibilities ?? null,
        jdRequiredQualifications: dto.jdRequiredQualifications ?? position.requiredQualifications ?? null,
        jdTechnicalSkills:
          dto.jdTechnicalSkills.length > 0
            ? dto.jdTechnicalSkills
            : position.requiredSkills,
        jdSoftSkills: dto.jdSoftSkills ?? [],
        jdExperienceText: dto.jdExperienceText ?? null,
        jdPreferredQualifications: dto.jdPreferredQualifications ?? null,
        jdSalaryAndBenefits: dto.jdSalaryAndBenefits ?? null,
        jdWorkLocation: dto.jdWorkLocation ?? null,
        jdApplicationInstructions: dto.jdApplicationInstructions ?? null,
        createdById: actor.userId,
      },
      include: {
        position: { select: { id: true, code: true, title: true } },
        department: { select: { id: true, name: true, code: true } },
        channels: true,
      },
    });

    await this.logAudit('JobVacancy', created.id, 'CREATED', actor, {
      vacancyCode: created.vacancyCode,
      requisitionId: created.requisitionId,
    });

    return created;
  }

  async updateVacancy(
    actor: RecruitmentActor,
    id: string,
    dto: UpdateVacancyDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.jobVacancy.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Job vacancy not found');

    const updated = await this.prisma.jobVacancy.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.openings !== undefined ? { openings: dto.openings } : {}),
        ...(dto.workArrangement !== undefined ? { workArrangement: dto.workArrangement } : {}),
        ...(dto.employmentType !== undefined ? { employmentType: dto.employmentType } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.minExperienceYears !== undefined ? { minExperienceYears: dto.minExperienceYears } : {}),
        ...(dto.maxExperienceYears !== undefined ? { maxExperienceYears: dto.maxExperienceYears } : {}),
        ...(dto.salaryMin !== undefined ? { salaryMin: dto.salaryMin } : {}),
        ...(dto.salaryMax !== undefined ? { salaryMax: dto.salaryMax } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency.toUpperCase() } : {}),
        ...(dto.isSalaryConfidential !== undefined ? { isSalaryConfidential: dto.isSalaryConfidential } : {}),
        ...(dto.applicationDeadline !== undefined
          ? {
              applicationDeadline: dto.applicationDeadline
                ? new Date(dto.applicationDeadline)
                : null,
            }
          : {}),
        ...(dto.hiringManagerId !== undefined ? { hiringManagerId: dto.hiringManagerId } : {}),
        ...(dto.recruiterId !== undefined ? { recruiterId: dto.recruiterId } : {}),
        ...(dto.jdOverview !== undefined ? { jdOverview: dto.jdOverview } : {}),
        ...(dto.jdAboutCompany !== undefined ? { jdAboutCompany: dto.jdAboutCompany } : {}),
        ...(dto.jdResponsibilities !== undefined ? { jdResponsibilities: dto.jdResponsibilities } : {}),
        ...(dto.jdRequiredQualifications !== undefined ? { jdRequiredQualifications: dto.jdRequiredQualifications } : {}),
        ...(dto.jdTechnicalSkills !== undefined ? { jdTechnicalSkills: dto.jdTechnicalSkills } : {}),
        ...(dto.jdSoftSkills !== undefined ? { jdSoftSkills: dto.jdSoftSkills } : {}),
        ...(dto.jdExperienceText !== undefined ? { jdExperienceText: dto.jdExperienceText } : {}),
        ...(dto.jdPreferredQualifications !== undefined ? { jdPreferredQualifications: dto.jdPreferredQualifications } : {}),
        ...(dto.jdSalaryAndBenefits !== undefined ? { jdSalaryAndBenefits: dto.jdSalaryAndBenefits } : {}),
        ...(dto.jdWorkLocation !== undefined ? { jdWorkLocation: dto.jdWorkLocation } : {}),
        ...(dto.jdApplicationInstructions !== undefined ? { jdApplicationInstructions: dto.jdApplicationInstructions } : {}),
      },
      include: {
        position: { select: { id: true, code: true, title: true } },
        department: { select: { id: true, name: true, code: true } },
        channels: true,
      },
    });

    await this.logAudit('JobVacancy', id, 'UPDATED', actor, {
      changes: Object.keys(dto),
    });

    return updated;
  }

  async publishVacancy(
    actor: RecruitmentActor,
    id: string,
    dto: PublishVacancyDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.jobVacancy.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Job vacancy not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      for (const ch of dto.channels) {
        await tx.vacancyChannel.upsert({
          where: {
            vacancyId_channel: {
              vacancyId: id,
              channel: ch.channel,
            },
          },
          create: {
            vacancyId: id,
            channel: ch.channel,
            externalUrl: ch.externalUrl ?? null,
            isActive: true,
          },
          update: {
            externalUrl: ch.externalUrl ?? null,
            isActive: true,
            publishedAt: new Date(),
          },
        });
      }

      return tx.jobVacancy.update({
        where: { id },
        data: {
          status: VacancyStatus.PUBLISHED,
          publishedAt: existing.publishedAt ?? new Date(),
          closedAt: null,
        },
        include: {
          position: { select: { id: true, code: true, title: true } },
          department: { select: { id: true, name: true, code: true } },
          channels: true,
        },
      });
    });

    await this.logAudit('JobVacancy', id, 'PUBLISHED', actor, {
      channels: dto.channels.map((c) => c.channel),
    });

    return updated;
  }

  async closeVacancy(actor: RecruitmentActor, id: string) {
    this.assertHrOps(actor);
    const existing = await this.prisma.jobVacancy.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Job vacancy not found');

    const updated = await this.prisma.jobVacancy.update({
      where: { id },
      data: {
        status: VacancyStatus.CLOSED,
        closedAt: new Date(),
      },
      include: {
        position: { select: { id: true, code: true, title: true } },
        department: { select: { id: true, name: true, code: true } },
        channels: true,
      },
    });

    await this.logAudit('JobVacancy', id, 'CLOSED', actor);

    return updated;
  }
}
