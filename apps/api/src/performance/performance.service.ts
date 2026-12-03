import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssessmentDimension,
  GoalStatus,
  KpiDirection,
  KpiMeasurementType,
  KpiStatus,
  PerformanceLevel,
  Prisma,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCycleDto,
  CreateGoalDto,
  CreateKpiDto,
  CreateKpiTemplateDto,
  CreateRecognitionDto,
  CreateReviewDto,
  CreateCompetencyDto,
  AssessCompetencyDto,
  CreateDevelopmentPlanDto,
  CreateDevelopmentActionDto,
  UpdateDevelopmentActionDto,
  CreatePipDto,
  CreatePipCheckInDto,
  UpdatePipStatusDto,
  CalibrateReviewDto,
  ListGoalsQueryDto,
  ListKpisQueryDto,
  RecordKpiEntryDto,
  RequestFeedbackDto,
  SubmitFeedbackDto,
  SubmitManagerReviewDto,
  SubmitSelfAssessmentDto,
  UpdateCycleDto,
  UpdateGoalDto,
  UpdateKpiDto,
} from './dto/performance.dto';

export interface PerformanceActor {
  userId: string;
  role: UserRole;
}

const ORG_ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
]);

const LEADERSHIP_ROLES: ReadonlySet<UserRole> = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'HR_EXECUTIVE',
  'MANAGER',
  'TEAM_LEAD',
]);

/** Computes normalized 0-120% achievement for a KPI given target, actual, and direction. */
export function computeKpiAchievement(
  target: number,
  actual: number,
  direction: KpiDirection,
  measurementType: KpiMeasurementType,
): number {
  if (measurementType === 'BOOLEAN') {
    return actual >= 1 ? 100 : 0;
  }
  if (direction === 'HIGHER_IS_BETTER') {
    if (target <= 0) return actual > 0 ? 100 : 0;
    return Math.min(120, Math.max(0, (actual / target) * 100));
  }
  if (direction === 'LOWER_IS_BETTER') {
    if (target === 0) {
      return actual <= 0 ? 100 : Math.max(0, 100 - actual * 20);
    }
    if (actual <= 0) return 100;
    return Math.min(120, Math.max(0, (target / actual) * 100));
  }
  // TARGET_EXACT
  if (target === 0) return actual === 0 ? 100 : 0;
  const diffRatio = Math.abs(actual - target) / Math.abs(target);
  return Math.max(0, (1 - diffRatio) * 100);
}

/** Derives KPI RAG status from normalized achievement percentage. */
export function deriveKpiStatus(achievementPercent: number): KpiStatus {
  if (achievementPercent >= 100) return 'COMPLETED';
  if (achievementPercent >= 85) return 'ON_TRACK';
  if (achievementPercent >= 65) return 'AT_RISK';
  return 'OFF_TRACK';
}

@Injectable()
export class PerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  private isOrgAdmin(role: UserRole): boolean {
    return ORG_ADMIN_ROLES.has(role);
  }

  private assertCycleManager(actor: PerformanceActor) {
    if (!this.isOrgAdmin(actor.role) && actor.role !== 'HR_EXECUTIVE') {
      throw new ForbiddenException(
        'Only Admin or HR roles can manage performance review cycles and role templates',
      );
    }
  }

  private async getUserScopeContext(actor: PerformanceActor) {
    const [headedDepts, managedProjects, headedTeams, teamMemberships, user] =
      await Promise.all([
        this.prisma.department.findMany({
          where: { headId: actor.userId, isActive: true },
          select: { id: true },
        }),
        this.prisma.project.findMany({
          where: { projectManagerId: actor.userId, isActive: true },
          select: { id: true },
        }),
        this.prisma.projectTeam.findMany({
          where: { headId: actor.userId },
          select: { id: true, projectId: true },
        }),
        this.prisma.projectTeamMember.findMany({
          where: { userId: actor.userId, isActive: true },
          select: { teamId: true, team: { select: { projectId: true } } },
        }),
        this.prisma.user.findUnique({
          where: { id: actor.userId },
          select: { departmentId: true },
        }),
      ]);

    const departmentIds = new Set<string>(headedDepts.map((d) => d.id));
    if (user?.departmentId) departmentIds.add(user.departmentId);

    const projectIds = new Set<string>(managedProjects.map((p) => p.id));
    headedTeams.forEach((t) => projectIds.add(t.projectId));
    teamMemberships.forEach((m) => projectIds.add(m.team.projectId));

    const teamIds = new Set<string>([
      ...headedTeams.map((t) => t.id),
      ...teamMemberships.map((m) => m.teamId),
    ]);

    return {
      headedDeptIds: headedDepts.map((d) => d.id),
      managedProjectIds: managedProjects.map((p) => p.id),
      headedTeamIds: headedTeams.map((t) => t.id),
      visibleDepartmentIds: Array.from(departmentIds),
      visibleProjectIds: Array.from(projectIds),
      visibleTeamIds: Array.from(teamIds),
    };
  }

  private async buildGoalVisibilityWhere(
    actor: PerformanceActor,
  ): Promise<Prisma.PerformanceGoalWhereInput> {
    if (this.isOrgAdmin(actor.role)) {
      return {};
    }

    const ctx = await this.getUserScopeContext(actor);

    const orFilters: Prisma.PerformanceGoalWhereInput[] = [
      { level: 'COMPANY' },
      { ownerId: actor.userId },
      { employeeId: actor.userId },
    ];

    if (ctx.visibleDepartmentIds.length > 0) {
      orFilters.push({
        level: 'DEPARTMENT',
        departmentId: { in: ctx.visibleDepartmentIds },
      });
    }
    if (ctx.visibleProjectIds.length > 0) {
      orFilters.push({
        level: 'PROJECT',
        projectId: { in: ctx.visibleProjectIds },
      });
    }
    if (ctx.visibleTeamIds.length > 0) {
      orFilters.push({
        level: 'TEAM',
        teamId: { in: ctx.visibleTeamIds },
      });
    }

    // Managers and Team Leads can also see direct reports / team members' goals
    if (LEADERSHIP_ROLES.has(actor.role)) {
      orFilters.push({
        level: 'EMPLOYEE',
        employee: { managerId: actor.userId },
      });
      if (ctx.headedTeamIds.length > 0) {
        orFilters.push({
          level: 'EMPLOYEE',
          employee: {
            teamMemberships: {
              some: { teamId: { in: ctx.headedTeamIds }, isActive: true },
            },
          },
        });
      }
    }

    return { OR: orFilters };
  }

  private async recalculateGoalProgress(goalId: string) {
    const kpis = await this.prisma.kpiDefinition.findMany({
      where: { goalId, isActive: true },
    });

    if (kpis.length === 0) return;

    let totalWeight = 0;
    let weightedSum = 0;
    for (const kpi of kpis) {
      const weight = Number(kpi.weight) || 1;
      const achievement = computeKpiAchievement(
        Number(kpi.targetValue),
        Number(kpi.actualValue),
        kpi.direction,
        kpi.measurementType,
      );
      totalWeight += weight;
      weightedSum += Math.min(100, achievement) * weight;
    }

    const progressPercent =
      totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;

    let status: GoalStatus = 'ON_TRACK';
    if (progressPercent >= 100) status = 'COMPLETED';
    else if (progressPercent >= 85) status = 'ON_TRACK';
    else if (progressPercent >= 65) status = 'AT_RISK';
    else if (progressPercent > 0) status = 'OFF_TRACK';

    await this.prisma.performanceGoal.update({
      where: { id: goalId },
      data: {
        progressPercent,
        status,
      },
    });
  }

  // ─── Overview Dashboard (Role-Aware) ────────────────────────────────────────
  async getOverview(actor: PerformanceActor, cycleId?: string) {
    const visibilityWhere = await this.buildGoalVisibilityWhere(actor);

    const [cycles, goals, ctx] = await Promise.all([
      this.prisma.performanceCycle.findMany({
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
        take: 10,
      }),
      this.prisma.performanceGoal.findMany({
        where: {
          AND: [
            visibilityWhere,
            cycleId ? { cycleId } : {},
            { status: { not: 'CANCELLED' } },
          ],
        },
        include: {
          kpis: { where: { isActive: true } },
          owner: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true } },
          project: { select: { id: true, name: true, code: true } },
          team: { select: { id: true, name: true, code: true } },
          employee: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.getUserScopeContext(actor),
    ]);

    const levels: PerformanceLevel[] = [
      'EMPLOYEE',
      'TEAM',
      'PROJECT',
      'DEPARTMENT',
      'COMPANY',
    ];

    const levelSummaries = levels.map((level) => {
      const levelGoals = goals.filter((g) => g.level === level);
      const totalGoals = levelGoals.length;
      const avgProgress =
        totalGoals > 0
          ? Math.round(
              (levelGoals.reduce(
                (sum, g) => sum + Number(g.progressPercent),
                0,
              ) /
                totalGoals) *
                10,
            ) / 10
          : 0;

      const allKpis = levelGoals.flatMap((g) => g.kpis);
      const onTrackKpis = allKpis.filter(
        (k) => k.status === 'ON_TRACK' || k.status === 'COMPLETED',
      ).length;
      const atRiskKpis = allKpis.filter((k) => k.status === 'AT_RISK').length;
      const offTrackKpis = allKpis.filter(
        (k) => k.status === 'OFF_TRACK',
      ).length;

      return {
        level,
        totalGoals,
        avgProgress,
        totalKpis: allKpis.length,
        onTrackKpis,
        atRiskKpis,
        offTrackKpis,
      };
    });

    const myGoals = goals.filter(
      (g) => g.employeeId === actor.userId || g.ownerId === actor.userId,
    );
    const myKpis = myGoals.flatMap((g) => g.kpis);
    const myAchievement =
      myGoals.length > 0
        ? Math.round(
            (myGoals.reduce((s, g) => s + Number(g.progressPercent), 0) /
              myGoals.length) *
              10,
          ) / 10
        : 0;

    return {
      rolePerspective: {
        role: actor.role,
        isOrgAdmin: this.isOrgAdmin(actor.role),
        isDepartmentHead: ctx.headedDeptIds.length > 0,
        isProjectManager: ctx.managedProjectIds.length > 0,
        isTeamHead: ctx.headedTeamIds.length > 0,
      },
      activeCycles: cycles.filter((c) => c.status === 'ACTIVE'),
      allCycles: cycles,
      personalSummary: {
        goalAchievement: myAchievement,
        activeGoalsCount: myGoals.filter((g) => g.status !== 'COMPLETED')
          .length,
        totalKpisCount: myKpis.length,
        onTrackKpisCount: myKpis.filter(
          (k) => k.status === 'ON_TRACK' || k.status === 'COMPLETED',
        ).length,
      },
      levelSummaries,
      recentGoals: goals.slice(0, 8),
    };
  }

  // ─── Cycles ─────────────────────────────────────────────────────────────────
  async listCycles() {
    return this.prisma.performanceCycle.findMany({
      include: {
        project: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { goals: true } },
      },
      orderBy: [{ startDate: 'desc' }],
    });
  }

  async createCycle(dto: CreateCycleDto, actor: PerformanceActor) {
    this.assertCycleManager(actor);
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be after startDate');
    }

    return this.prisma.performanceCycle.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        cycleType: dto.cycleType,
        status: dto.status,
        startDate,
        endDate,
        selfReviewDeadline: dto.selfReviewDeadline
          ? new Date(dto.selfReviewDeadline)
          : null,
        managerReviewDeadline: dto.managerReviewDeadline
          ? new Date(dto.managerReviewDeadline)
          : null,
        calibrationDeadline: dto.calibrationDeadline
          ? new Date(dto.calibrationDeadline)
          : null,
        projectId: dto.projectId ?? null,
        createdById: actor.userId,
      },
      include: {
        project: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { goals: true } },
      },
    });
  }

  async updateCycle(id: string, dto: UpdateCycleDto, actor: PerformanceActor) {
    this.assertCycleManager(actor);
    const existing = await this.prisma.performanceCycle.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Performance cycle not found');
    }

    return this.prisma.performanceCycle.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.cycleType !== undefined ? { cycleType: dto.cycleType } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.startDate !== undefined
          ? { startDate: new Date(dto.startDate) }
          : {}),
        ...(dto.endDate !== undefined ? { endDate: new Date(dto.endDate) } : {}),
        ...(dto.selfReviewDeadline !== undefined
          ? {
              selfReviewDeadline: dto.selfReviewDeadline
                ? new Date(dto.selfReviewDeadline)
                : null,
            }
          : {}),
        ...(dto.managerReviewDeadline !== undefined
          ? {
              managerReviewDeadline: dto.managerReviewDeadline
                ? new Date(dto.managerReviewDeadline)
                : null,
            }
          : {}),
        ...(dto.calibrationDeadline !== undefined
          ? {
              calibrationDeadline: dto.calibrationDeadline
                ? new Date(dto.calibrationDeadline)
                : null,
            }
          : {}),
        ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
      },
      include: {
        project: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { goals: true } },
      },
    });
  }

  // ─── Goals ──────────────────────────────────────────────────────────────────
  async listGoals(query: ListGoalsQueryDto, actor: PerformanceActor) {
    const visibilityWhere = await this.buildGoalVisibilityWhere(actor);

    const filterWhere: Prisma.PerformanceGoalWhereInput = {
      ...(query.level ? { level: query.level } : {}),
      ...(query.cycleId ? { cycleId: query.cycleId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.teamId ? { teamId: query.teamId } : {}),
      ...(query.projectId ? { projectId: query.projectId } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.performanceGoal.findMany({
      where: { AND: [visibilityWhere, filterWhere] },
      include: {
        cycle: { select: { id: true, name: true, cycleType: true } },
        parentGoal: { select: { id: true, title: true, level: true } },
        owner: { select: { id: true, name: true, email: true } },
        employee: { select: { id: true, name: true } },
        team: { select: { id: true, name: true, code: true } },
        project: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
        kpis: { where: { isActive: true }, orderBy: { createdAt: 'asc' } },
        _count: { select: { childGoals: true } },
      },
      orderBy: [{ level: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async createGoal(dto: CreateGoalDto, actor: PerformanceActor) {
    if (dto.level === 'COMPANY' && !this.isOrgAdmin(actor.role)) {
      throw new ForbiddenException(
        'Only Admin or HR Manager can create Company-level goals',
      );
    }

    const employeeId =
      dto.level === 'EMPLOYEE' ? (dto.employeeId ?? actor.userId) : null;

    if (
      dto.level === 'EMPLOYEE' &&
      employeeId !== actor.userId &&
      !LEADERSHIP_ROLES.has(actor.role)
    ) {
      throw new ForbiddenException(
        'You can only create personal goals for yourself',
      );
    }

    return this.prisma.performanceGoal.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        level: dto.level,
        status: dto.status,
        weight: dto.weight,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        cycleId: dto.cycleId ?? null,
        parentGoalId: dto.parentGoalId ?? null,
        ownerId: actor.userId,
        employeeId,
        teamId: dto.level === 'TEAM' ? (dto.teamId ?? null) : null,
        projectId: dto.level === 'PROJECT' ? (dto.projectId ?? null) : null,
        departmentId:
          dto.level === 'DEPARTMENT' ? (dto.departmentId ?? null) : null,
      },
      include: {
        cycle: { select: { id: true, name: true, cycleType: true } },
        parentGoal: { select: { id: true, title: true, level: true } },
        owner: { select: { id: true, name: true, email: true } },
        kpis: true,
      },
    });
  }

  async updateGoal(id: string, dto: UpdateGoalDto, actor: PerformanceActor) {
    const goal = await this.prisma.performanceGoal.findUnique({
      where: { id },
    });
    if (!goal) throw new NotFoundException('Goal not found');

    if (
      !this.isOrgAdmin(actor.role) &&
      goal.ownerId !== actor.userId &&
      goal.employeeId !== actor.userId &&
      !LEADERSHIP_ROLES.has(actor.role)
    ) {
      throw new ForbiddenException('You do not have permission to edit this goal');
    }

    return this.prisma.performanceGoal.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.weight !== undefined ? { weight: dto.weight } : {}),
        ...(dto.progressPercent !== undefined
          ? { progressPercent: dto.progressPercent }
          : {}),
        ...(dto.targetDate !== undefined
          ? { targetDate: dto.targetDate ? new Date(dto.targetDate) : null }
          : {}),
        ...(dto.cycleId !== undefined ? { cycleId: dto.cycleId } : {}),
        ...(dto.parentGoalId !== undefined
          ? { parentGoalId: dto.parentGoalId }
          : {}),
      },
      include: {
        cycle: { select: { id: true, name: true, cycleType: true } },
        parentGoal: { select: { id: true, title: true, level: true } },
        owner: { select: { id: true, name: true, email: true } },
        kpis: { where: { isActive: true } },
      },
    });
  }

  async getGoalAlignment(id: string) {
    const goal = await this.prisma.performanceGoal.findUnique({
      where: { id },
      include: {
        parentGoal: {
          select: { id: true, title: true, level: true, progressPercent: true },
        },
        childGoals: {
          include: {
            owner: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
            project: { select: { id: true, name: true } },
            team: { select: { id: true, name: true } },
            employee: { select: { id: true, name: true } },
            kpis: { where: { isActive: true } },
          },
        },
        kpis: { where: { isActive: true } },
      },
    });

    if (!goal) throw new NotFoundException('Goal not found');
    return goal;
  }

  // ─── KPIs ───────────────────────────────────────────────────────────────────
  async listKpis(query: ListKpisQueryDto, actor: PerformanceActor) {
    const visibilityWhere = await this.buildGoalVisibilityWhere(actor);

    return this.prisma.kpiDefinition.findMany({
      where: {
        isActive: true,
        goal: {
          AND: [
            visibilityWhere,
            query.level ? { level: query.level } : {},
            query.cycleId ? { cycleId: query.cycleId } : {},
          ],
        },
        ...(query.goalId ? { goalId: query.goalId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.ownerId ? { ownerId: query.ownerId } : {}),
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: 'insensitive' } },
                { description: { contains: query.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        goal: {
          select: {
            id: true,
            title: true,
            level: true,
            cycleId: true,
            department: { select: { id: true, name: true } },
            project: { select: { id: true, name: true } },
            team: { select: { id: true, name: true } },
            employee: { select: { id: true, name: true } },
          },
        },
        owner: { select: { id: true, name: true, email: true } },
        entries: { orderBy: { recordedAt: 'desc' }, take: 5 },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
  }

  async createKpi(dto: CreateKpiDto, actor: PerformanceActor) {
    const goal = await this.prisma.performanceGoal.findUnique({
      where: { id: dto.goalId },
    });
    if (!goal) throw new NotFoundException('Parent goal not found');

    const achievement = computeKpiAchievement(
      dto.targetValue,
      dto.actualValue,
      dto.direction,
      dto.measurementType,
    );
    const status = deriveKpiStatus(achievement);

    const kpi = await this.prisma.kpiDefinition.create({
      data: {
        goalId: dto.goalId,
        name: dto.name,
        description: dto.description ?? null,
        measurementType: dto.measurementType,
        direction: dto.direction,
        unit: dto.unit ?? null,
        targetValue: dto.targetValue,
        actualValue: dto.actualValue,
        weight: dto.weight,
        frequency: dto.frequency,
        dataSource: dto.dataSource,
        periodLabel: dto.periodLabel ?? null,
        status,
        ownerId: dto.ownerId ?? actor.userId,
      },
      include: {
        goal: { select: { id: true, title: true, level: true } },
        owner: { select: { id: true, name: true } },
      },
    });

    await this.recalculateGoalProgress(dto.goalId);
    return kpi;
  }

  async updateKpi(id: string, dto: UpdateKpiDto) {
    const existing = await this.prisma.kpiDefinition.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('KPI not found');

    const targetValue = dto.targetValue ?? Number(existing.targetValue);
    const actualValue = dto.actualValue ?? Number(existing.actualValue);
    const direction = dto.direction ?? existing.direction;
    const measurementType = dto.measurementType ?? existing.measurementType;

    const achievement = computeKpiAchievement(
      targetValue,
      actualValue,
      direction,
      measurementType,
    );
    const status = deriveKpiStatus(achievement);

    const updated = await this.prisma.kpiDefinition.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.measurementType !== undefined
          ? { measurementType: dto.measurementType }
          : {}),
        ...(dto.direction !== undefined ? { direction: dto.direction } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
        ...(dto.targetValue !== undefined
          ? { targetValue: dto.targetValue }
          : {}),
        ...(dto.actualValue !== undefined
          ? { actualValue: dto.actualValue }
          : {}),
        ...(dto.weight !== undefined ? { weight: dto.weight } : {}),
        ...(dto.frequency !== undefined ? { frequency: dto.frequency } : {}),
        ...(dto.dataSource !== undefined ? { dataSource: dto.dataSource } : {}),
        ...(dto.periodLabel !== undefined
          ? { periodLabel: dto.periodLabel }
          : {}),
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        status,
      },
      include: {
        goal: { select: { id: true, title: true, level: true } },
        owner: { select: { id: true, name: true } },
      },
    });

    await this.recalculateGoalProgress(existing.goalId);
    return updated;
  }

  async recordKpiEntry(
    kpiId: string,
    dto: RecordKpiEntryDto,
    actor: PerformanceActor,
  ) {
    const kpi = await this.prisma.kpiDefinition.findUnique({
      where: { id: kpiId },
    });
    if (!kpi) throw new NotFoundException('KPI not found');

    const achievement = computeKpiAchievement(
      Number(kpi.targetValue),
      dto.value,
      kpi.direction,
      kpi.measurementType,
    );
    const status = deriveKpiStatus(achievement);

    const [entry] = await this.prisma.$transaction([
      this.prisma.kpiEntry.create({
        data: {
          kpiId,
          value: dto.value,
          note: dto.note ?? null,
          recordedById: actor.userId,
          isAutoSynced: false,
        },
      }),
      this.prisma.kpiDefinition.update({
        where: { id: kpiId },
        data: {
          actualValue: dto.value,
          status,
        },
      }),
    ]);

    await this.recalculateGoalProgress(kpi.goalId);
    return entry;
  }

  // ─── KPI Role Templates ─────────────────────────────────────────────────────
  async listKpiTemplates(designationId?: string) {
    return this.prisma.kpiRoleTemplate.findMany({
      where: {
        isActive: true,
        ...(designationId ? { designationId } : {}),
      },
      include: {
        designation: { select: { id: true, name: true, code: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createKpiTemplate(
    dto: CreateKpiTemplateDto,
    actor: PerformanceActor,
  ) {
    this.assertCycleManager(actor);
    return this.prisma.kpiRoleTemplate.create({
      data: {
        designationId: dto.designationId ?? null,
        roleName: dto.roleName ?? null,
        name: dto.name,
        description: dto.description ?? null,
        measurementType: dto.measurementType,
        direction: dto.direction,
        unit: dto.unit ?? null,
        defaultTarget: dto.defaultTarget,
        defaultWeight: dto.defaultWeight,
        frequency: dto.frequency,
        dataSource: dto.dataSource,
      },
      include: {
        designation: { select: { id: true, name: true, code: true } },
      },
    });
  }

  // ─── Phase 2: 8-Dimension Performance Reviews ───────────────────────────────
  private static readonly DEFAULT_DIMENSION_WEIGHTS: Record<
    AssessmentDimension,
    number
  > = {
    GOALS_KPI: 25,
    QUALITY: 15,
    PRODUCTIVITY: 15,
    COMPETENCIES: 15,
    COLLABORATION: 10,
    OWNERSHIP: 10,
    DEVELOPMENT: 5,
    VALUES_CONDUCT: 5,
  };

  private computeWeightedDimensionScore(
    dimensions: Array<{ weight: Prisma.Decimal | number; score: number | null }>,
  ): number | null {
    let totalWeight = 0;
    let weightedSum = 0;
    for (const d of dimensions) {
      if (d.score == null) continue;
      const w = Number(d.weight) || 1;
      totalWeight += w;
      weightedSum += d.score * w;
    }
    if (totalWeight === 0) return null;
    return Math.round((weightedSum / totalWeight) * 100) / 100;
  }

  async listReviews(actor: PerformanceActor, cycleId?: string) {
    const where: Prisma.PerformanceReviewWhereInput = {
      ...(cycleId ? { cycleId } : {}),
      ...(this.isOrgAdmin(actor.role)
        ? {}
        : {
            OR: [{ revieweeId: actor.userId }, { reviewerId: actor.userId }],
          }),
    };

    return this.prisma.performanceReview.findMany({
      where,
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: {
          select: {
            id: true,
            name: true,
            email: true,
            designation: { select: { name: true } },
            department: { select: { name: true } },
          },
        },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createOrGetReview(dto: CreateReviewDto, actor: PerformanceActor) {
    const revieweeId = dto.revieweeId ?? actor.userId;
    if (revieweeId !== actor.userId && !LEADERSHIP_ROLES.has(actor.role)) {
      throw new ForbiddenException(
        'Only managers, team leads, or HR can initiate reviews for others',
      );
    }

    const existing = await this.prisma.performanceReview.findUnique({
      where: {
        cycleId_revieweeId: { cycleId: dto.cycleId, revieweeId },
      },
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
    });
    if (existing) return existing;

    const reviewee = await this.prisma.user.findUnique({
      where: { id: revieweeId },
      select: { id: true, managerId: true },
    });
    if (!reviewee) throw new NotFoundException('Reviewee not found');

    const reviewerId =
      dto.reviewerId ?? reviewee.managerId ?? actor.userId;

    const dimensions = Object.entries(
      PerformanceService.DEFAULT_DIMENSION_WEIGHTS,
    ).map(([dimension, weight]) => ({
      dimension: dimension as AssessmentDimension,
      weight,
    }));

    return this.prisma.performanceReview.create({
      data: {
        cycleId: dto.cycleId,
        revieweeId,
        reviewerId,
        dimensionScores: {
          create: dimensions,
        },
      },
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
    });
  }

  async submitSelfAssessment(
    reviewId: string,
    dto: SubmitSelfAssessmentDto,
    actor: PerformanceActor,
  ) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id: reviewId },
      include: { dimensionScores: true },
    });
    if (!review) throw new NotFoundException('Performance review not found');
    if (review.revieweeId !== actor.userId && !this.isOrgAdmin(actor.role)) {
      throw new ForbiddenException('Only the reviewee can submit self-assessment');
    }

    await this.prisma.$transaction(
      dto.dimensions.map((d) =>
        this.prisma.dimensionScore.upsert({
          where: {
            reviewId_dimension: { reviewId, dimension: d.dimension },
          },
          create: {
            reviewId,
            dimension: d.dimension,
            weight:
              PerformanceService.DEFAULT_DIMENSION_WEIGHTS[d.dimension] ?? 12.5,
            selfScore: d.score,
            selfComment: d.comment ?? null,
          },
          update: {
            selfScore: d.score,
            selfComment: d.comment ?? null,
          },
        }),
      ),
    );

    const updatedScores = await this.prisma.dimensionScore.findMany({
      where: { reviewId },
    });
    const selfOverallScore = this.computeWeightedDimensionScore(
      updatedScores.map((s) => ({
        weight: s.weight,
        score: s.selfScore ? Number(s.selfScore) : null,
      })),
    );

    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        selfSummary: dto.selfSummary ?? null,
        selfOverallScore,
        status:
          review.status === 'NOT_STARTED' ? 'SELF_SUBMITTED' : review.status,
        submittedAt: new Date(),
      },
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
    });
  }

  async submitManagerReview(
    reviewId: string,
    dto: SubmitManagerReviewDto,
    actor: PerformanceActor,
  ) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id: reviewId },
      include: { dimensionScores: true },
    });
    if (!review) throw new NotFoundException('Performance review not found');
    if (
      review.reviewerId !== actor.userId &&
      !this.isOrgAdmin(actor.role) &&
      !LEADERSHIP_ROLES.has(actor.role)
    ) {
      throw new ForbiddenException('Only the assigned reviewer or HR can submit manager review');
    }

    await this.prisma.$transaction(
      dto.dimensions.map((d) =>
        this.prisma.dimensionScore.upsert({
          where: {
            reviewId_dimension: { reviewId, dimension: d.dimension },
          },
          create: {
            reviewId,
            dimension: d.dimension,
            weight:
              PerformanceService.DEFAULT_DIMENSION_WEIGHTS[d.dimension] ?? 12.5,
            managerScore: d.score,
            managerComment: d.comment ?? null,
            finalScore: d.score,
          },
          update: {
            managerScore: d.score,
            managerComment: d.comment ?? null,
            finalScore: d.score,
          },
        }),
      ),
    );

    const updatedScores = await this.prisma.dimensionScore.findMany({
      where: { reviewId },
    });
    const managerOverallScore = this.computeWeightedDimensionScore(
      updatedScores.map((s) => ({
        weight: s.weight,
        score: s.managerScore ? Number(s.managerScore) : null,
      })),
    );

    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        managerSummary: dto.managerSummary ?? null,
        managerOverallScore,
        status: 'MANAGER_REVIEWED',
        reviewedAt: new Date(),
      },
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
    });
  }

  async acknowledgeReview(reviewId: string, actor: PerformanceActor) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id: reviewId },
    });
    if (!review) throw new NotFoundException('Performance review not found');
    if (review.revieweeId !== actor.userId) {
      throw new ForbiddenException('Only the reviewee can acknowledge this review');
    }

    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        status: 'ACKNOWLEDGED',
        acknowledgedAt: new Date(),
      },
      include: {
        cycle: {
          select: { id: true, name: true, cycleType: true, status: true },
        },
        reviewee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        dimensionScores: { orderBy: { dimension: 'asc' } },
      },
    });
  }

  // ─── Phase 2: 360° Feedback ─────────────────────────────────────────────────
  async listFeedbackRequests(actor: PerformanceActor) {
    const requests = await this.prisma.feedbackRequest.findMany({
      where: this.isOrgAdmin(actor.role)
        ? {}
        : {
            OR: [
              { subjectUserId: actor.userId },
              { reviewerId: actor.userId },
              { requestedById: actor.userId },
            ],
          },
      include: {
        cycle: { select: { id: true, name: true } },
        subjectUser: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        requestedBy: { select: { id: true, name: true } },
        response: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Enforce anonymity when subject views anonymous feedback
    return requests.map((req) => {
      if (
        req.isAnonymous &&
        req.subjectUserId === actor.userId &&
        req.reviewerId !== actor.userId &&
        !this.isOrgAdmin(actor.role)
      ) {
        return {
          ...req,
          reviewerId: 'ANONYMOUS',
          reviewer: { id: 'ANONYMOUS', name: 'Anonymous Reviewer', email: '' },
        };
      }
      return req;
    });
  }

  async requestFeedback(dto: RequestFeedbackDto, actor: PerformanceActor) {
    if (dto.subjectUserId === dto.reviewerId) {
      throw new BadRequestException(
        'Subject and reviewer must be different users',
      );
    }

    return this.prisma.feedbackRequest.create({
      data: {
        cycleId: dto.cycleId ?? null,
        subjectUserId: dto.subjectUserId,
        reviewerId: dto.reviewerId,
        requestedById: actor.userId,
        relationship: dto.relationship,
        isAnonymous: dto.isAnonymous,
        prompt: dto.prompt ?? null,
      },
      include: {
        cycle: { select: { id: true, name: true } },
        subjectUser: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        requestedBy: { select: { id: true, name: true } },
      },
    });
  }

  async submitFeedback(
    requestId: string,
    dto: SubmitFeedbackDto,
    actor: PerformanceActor,
  ) {
    const req = await this.prisma.feedbackRequest.findUnique({
      where: { id: requestId },
    });
    if (!req) throw new NotFoundException('Feedback request not found');
    if (req.reviewerId !== actor.userId) {
      throw new ForbiddenException(
        'Only the assigned reviewer can submit this feedback',
      );
    }
    if (req.status === 'SUBMITTED') {
      throw new BadRequestException('Feedback has already been submitted');
    }

    const [response] = await this.prisma.$transaction([
      this.prisma.feedbackResponse.create({
        data: {
          requestId,
          overallRating: dto.overallRating,
          strengths: dto.strengths,
          improvements: dto.improvements ?? null,
          comments: dto.comments ?? null,
        },
      }),
      this.prisma.feedbackRequest.update({
        where: { id: requestId },
        data: { status: 'SUBMITTED', submittedAt: new Date() },
      }),
    ]);

    return response;
  }

  // ─── Phase 2: Achievements & Recognition ────────────────────────────────────
  async listRecognitions(actor: PerformanceActor) {
    return this.prisma.performanceRecognition.findMany({
      where: this.isOrgAdmin(actor.role)
        ? {}
        : {
            OR: [
              { isPublic: true },
              { recipientId: actor.userId },
              { givenById: actor.userId },
            ],
          },
      include: {
        recipient: {
          select: {
            id: true,
            name: true,
            designation: { select: { name: true } },
          },
        },
        givenBy: { select: { id: true, name: true } },
        goal: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async giveRecognition(dto: CreateRecognitionDto, actor: PerformanceActor) {
    if (dto.recipientId === actor.userId) {
      throw new BadRequestException('You cannot give recognition to yourself');
    }

    return this.prisma.performanceRecognition.create({
      data: {
        recipientId: dto.recipientId,
        givenById: actor.userId,
        badge: dto.badge,
        category: dto.category,
        message: dto.message,
        goalId: dto.goalId ?? null,
        isPublic: dto.isPublic,
      },
      include: {
        recipient: {
          select: {
            id: true,
            name: true,
            designation: { select: { name: true } },
          },
        },
        givenBy: { select: { id: true, name: true } },
        goal: { select: { id: true, title: true } },
      },
    });
  }

  // ─── Phase 3: Recalculate goals after KpiSyncService & Role Dashboards ──────
  async recalculateGoals(goalIds: string[]) {
    for (const goalId of goalIds) {
      await this.recalculateGoalProgress(goalId);
    }
  }

  async getRoleDashboard(
    perspective:
      | 'EMPLOYEE'
      | 'TEAM_HEAD'
      | 'PROJECT_MANAGER'
      | 'DEPARTMENT_HEAD'
      | 'COMPANY_EXEC',
    actor: PerformanceActor,
  ) {
    const ctx = await this.getUserScopeContext(actor);

    if (
      perspective === 'COMPANY_EXEC' &&
      !this.isOrgAdmin(actor.role)
    ) {
      throw new ForbiddenException(
        'Only Admin or HR Manager can access the Company Executive dashboard',
      );
    }

    if (perspective === 'EMPLOYEE') {
      const [goals, lastReview, pendingFeedbackCount] = await Promise.all([
        this.prisma.performanceGoal.findMany({
          where: {
            OR: [{ employeeId: actor.userId }, { ownerId: actor.userId }],
            status: { not: 'CANCELLED' },
          },
          include: { kpis: { where: { isActive: true } } },
        }),
        this.prisma.performanceReview.findFirst({
          where: { revieweeId: actor.userId },
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            status: true,
            managerOverallScore: true,
            selfOverallScore: true,
            cycle: { select: { name: true } },
          },
        }),
        this.prisma.feedbackRequest.count({
          where: { reviewerId: actor.userId, status: 'PENDING' },
        }),
      ]);

      return {
        perspective,
        metrics: {
          goalAchievement:
            goals.length > 0
              ? Math.round(
                  (goals.reduce((s, g) => s + Number(g.progressPercent), 0) /
                    goals.length) *
                    10,
                ) / 10
              : 0,
          lastReviewRating: lastReview?.managerOverallScore
            ? Number(lastReview.managerOverallScore)
            : null,
          activeGoalsCount: goals.filter((g) => g.status !== 'COMPLETED')
            .length,
          pendingFeedbackCount,
        },
        goals: goals.slice(0, 6),
        lastReview,
      };
    }

    if (perspective === 'TEAM_HEAD') {
      const teamIds = ctx.headedTeamIds;
      const [teams, teamGoals, pendingReviews] = await Promise.all([
        this.prisma.projectTeam.findMany({
          where: this.isOrgAdmin(actor.role)
            ? {}
            : { id: { in: teamIds } },
          include: {
            project: { select: { id: true, name: true, code: true } },
            _count: { select: { members: true, tasks: true } },
          },
          take: 10,
        }),
        this.prisma.performanceGoal.findMany({
          where: {
            level: 'TEAM',
            ...(this.isOrgAdmin(actor.role)
              ? {}
              : { teamId: { in: teamIds } }),
          },
          include: {
            team: { select: { id: true, name: true } },
            kpis: { where: { isActive: true } },
          },
        }),
        this.prisma.performanceReview.count({
          where: {
            reviewerId: actor.userId,
            status: { in: ['NOT_STARTED', 'SELF_SUBMITTED'] },
          },
        }),
      ]);

      return {
        perspective,
        metrics: {
          teamsCount: teams.length,
          teamGoalsCount: teamGoals.length,
          avgTeamProgress:
            teamGoals.length > 0
              ? Math.round(
                  (teamGoals.reduce(
                    (s, g) => s + Number(g.progressPercent),
                    0,
                  ) /
                    teamGoals.length) *
                    10,
                ) / 10
              : 0,
          pendingReviewsCount: pendingReviews,
        },
        teams,
        goals: teamGoals.slice(0, 6),
      };
    }

    if (perspective === 'PROJECT_MANAGER') {
      const [projects, projectGoals] = await Promise.all([
        this.prisma.project.findMany({
          where: {
            isActive: true,
            ...(this.isOrgAdmin(actor.role)
              ? {}
              : { id: { in: ctx.managedProjectIds } }),
          },
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            budget: true,
            spentBudget: true,
            _count: { select: { milestones: true, tasks: true } },
          },
          take: 10,
        }),
        this.prisma.performanceGoal.findMany({
          where: {
            level: 'PROJECT',
            ...(this.isOrgAdmin(actor.role)
              ? {}
              : { projectId: { in: ctx.managedProjectIds } }),
          },
          include: {
            project: { select: { id: true, name: true, code: true } },
            kpis: { where: { isActive: true } },
          },
        }),
      ]);

      return {
        perspective,
        metrics: {
          projectsCount: projects.length,
          projectGoalsCount: projectGoals.length,
          avgProjectProgress:
            projectGoals.length > 0
              ? Math.round(
                  (projectGoals.reduce(
                    (s, g) => s + Number(g.progressPercent),
                    0,
                  ) /
                    projectGoals.length) *
                    10,
                ) / 10
              : 0,
        },
        projects,
        goals: projectGoals.slice(0, 6),
      };
    }

    if (perspective === 'DEPARTMENT_HEAD') {
      const [departments, deptGoals] = await Promise.all([
        this.prisma.department.findMany({
          where: {
            isActive: true,
            ...(this.isOrgAdmin(actor.role)
              ? {}
              : { id: { in: ctx.headedDeptIds } }),
          },
          select: {
            id: true,
            name: true,
            code: true,
            budget: true,
            _count: { select: { users: true, ownedProjects: true } },
          },
          take: 10,
        }),
        this.prisma.performanceGoal.findMany({
          where: {
            level: 'DEPARTMENT',
            ...(this.isOrgAdmin(actor.role)
              ? {}
              : { departmentId: { in: ctx.headedDeptIds } }),
          },
          include: {
            department: { select: { id: true, name: true } },
            kpis: { where: { isActive: true } },
          },
        }),
      ]);

      return {
        perspective,
        metrics: {
          departmentsCount: departments.length,
          deptGoalsCount: deptGoals.length,
          avgDeptProgress:
            deptGoals.length > 0
              ? Math.round(
                  (deptGoals.reduce(
                    (s, g) => s + Number(g.progressPercent),
                    0,
                  ) /
                    deptGoals.length) *
                    10,
                ) / 10
              : 0,
        },
        departments,
        goals: deptGoals.slice(0, 6),
      };
    }

    // COMPANY_EXEC
    const [companyGoals, departments, projects] = await Promise.all([
      this.prisma.performanceGoal.findMany({
        where: { level: 'COMPANY', status: { not: 'CANCELLED' } },
        include: {
          kpis: { where: { isActive: true } },
          _count: { select: { childGoals: true } },
        },
      }),
      this.prisma.department.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          code: true,
          performanceGoals: {
            select: { progressPercent: true },
          },
          _count: { select: { users: true } },
        },
      }),
      this.prisma.project.findMany({
        where: { isActive: true },
        select: { id: true, name: true, code: true, status: true },
        take: 10,
      }),
    ]);

    const departmentComparisons = departments.map((d) => {
      const gCount = d.performanceGoals.length;
      const avg =
        gCount > 0
          ? Math.round(
              (d.performanceGoals.reduce(
                (s, g) => s + Number(g.progressPercent),
                0,
              ) /
                gCount) *
                10,
            ) / 10
          : 0;
      return {
        id: d.id,
        name: d.name,
        code: d.code,
        headcount: d._count.users,
        goalsCount: gCount,
        avgProgress: avg,
      };
    });

    return {
      perspective,
      metrics: {
        companyGoalsCount: companyGoals.length,
        avgCompanyProgress:
          companyGoals.length > 0
            ? Math.round(
                (companyGoals.reduce(
                  (s, g) => s + Number(g.progressPercent),
                  0,
                ) /
                  companyGoals.length) *
                  10,
              ) / 10
            : 0,
        departmentsCount: departments.length,
        activeProjectsCount: projects.length,
      },
      departmentComparisons,
      goals: companyGoals,
    };
  }

  // ─── Phase 4: Competencies, Development Plans, PIP, Calibration & Analytics ─
  async listCompetencies(actor: PerformanceActor, targetUserId?: string) {
    const userId = targetUserId ?? actor.userId;
    const [competencies, scores] = await Promise.all([
      this.prisma.competency.findMany({
        where: { isActive: true },
        include: {
          roleTargets: {
            include: { designation: { select: { id: true, name: true } } },
          },
        },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.employeeCompetencyScore.findMany({
        where: { userId },
        include: { assessedBy: { select: { id: true, name: true } } },
      }),
    ]);

    const scoreMap = new Map(scores.map((s) => [s.competencyId, s]));
    return competencies.map((c) => ({
      ...c,
      myScore: scoreMap.get(c.id) ?? null,
    }));
  }

  async createCompetency(dto: CreateCompetencyDto, actor: PerformanceActor) {
    this.assertCycleManager(actor);
    return this.prisma.competency.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        category: dto.category,
      },
    });
  }

  async assessCompetency(dto: AssessCompetencyDto, actor: PerformanceActor) {
    const userId = dto.userId ?? actor.userId;
    if (userId !== actor.userId && !LEADERSHIP_ROLES.has(actor.role)) {
      throw new ForbiddenException(
        'Only managers, team leads, or HR can assess other employees',
      );
    }

    return this.prisma.employeeCompetencyScore.upsert({
      where: {
        competencyId_userId: { competencyId: dto.competencyId, userId },
      },
      create: {
        competencyId: dto.competencyId,
        userId,
        currentLevel: dto.currentLevel,
        assessedById: actor.userId,
        notes: dto.notes ?? null,
      },
      update: {
        currentLevel: dto.currentLevel,
        assessedById: actor.userId,
        notes: dto.notes ?? null,
      },
    });
  }

  async listDevelopmentPlans(actor: PerformanceActor) {
    return this.prisma.developmentPlan.findMany({
      where: this.isOrgAdmin(actor.role)
        ? {}
        : {
            OR: [
              { userId: actor.userId },
              ...(LEADERSHIP_ROLES.has(actor.role)
                ? [{ user: { managerId: actor.userId } }]
                : []),
            ],
          },
      include: {
        user: { select: { id: true, name: true, email: true } },
        actions: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createDevelopmentPlan(
    dto: CreateDevelopmentPlanDto,
    actor: PerformanceActor,
  ) {
    const userId = dto.userId ?? actor.userId;
    if (userId !== actor.userId && !LEADERSHIP_ROLES.has(actor.role)) {
      throw new ForbiddenException(
        'You can only create development plans for yourself or direct reports',
      );
    }

    return this.prisma.developmentPlan.create({
      data: {
        userId,
        title: dto.title,
        careerGoal: dto.careerGoal ?? null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        actions: true,
      },
    });
  }

  async addDevelopmentAction(
    planId: string,
    dto: CreateDevelopmentActionDto,
  ) {
    return this.prisma.developmentAction.create({
      data: {
        planId,
        title: dto.title,
        actionType: dto.actionType,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });
  }

  async updateDevelopmentAction(
    actionId: string,
    dto: UpdateDevelopmentActionDto,
  ) {
    return this.prisma.developmentAction.update({
      where: { id: actionId },
      data: { status: dto.status },
    });
  }

  async listPips(actor: PerformanceActor) {
    return this.prisma.performanceImprovementPlan.findMany({
      where: this.isOrgAdmin(actor.role)
        ? {}
        : {
            OR: [{ employeeId: actor.userId }, { managerId: actor.userId }],
          },
      include: {
        employee: { select: { id: true, name: true, email: true } },
        manager: { select: { id: true, name: true, email: true } },
        cycle: { select: { id: true, name: true } },
        checkIns: {
          include: { recordedBy: { select: { id: true, name: true } } },
          orderBy: { recordedAt: 'desc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createPip(dto: CreatePipDto, actor: PerformanceActor) {
    if (!LEADERSHIP_ROLES.has(actor.role)) {
      throw new ForbiddenException(
        'Only managers, team leads, or HR can initiate a PIP',
      );
    }

    return this.prisma.performanceImprovementPlan.create({
      data: {
        employeeId: dto.employeeId,
        managerId: actor.userId,
        cycleId: dto.cycleId ?? null,
        title: dto.title,
        reason: dto.reason,
        goalsSummary: dto.goalsSummary ?? null,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
      },
      include: {
        employee: { select: { id: true, name: true, email: true } },
        manager: { select: { id: true, name: true, email: true } },
        checkIns: true,
      },
    });
  }

  async addPipCheckIn(
    pipId: string,
    dto: CreatePipCheckInDto,
    actor: PerformanceActor,
  ) {
    return this.prisma.pipCheckIn.create({
      data: {
        pipId,
        notes: dto.notes,
        progressStatus: dto.progressStatus,
        recordedById: actor.userId,
      },
      include: { recordedBy: { select: { id: true, name: true } } },
    });
  }

  async updatePipStatus(
    pipId: string,
    dto: UpdatePipStatusDto,
    actor: PerformanceActor,
  ) {
    if (!LEADERSHIP_ROLES.has(actor.role)) {
      throw new ForbiddenException('Insufficient permissions to update PIP');
    }
    return this.prisma.performanceImprovementPlan.update({
      where: { id: pipId },
      data: {
        status: dto.status,
        outcomeNotes: dto.outcomeNotes ?? null,
      },
    });
  }

  async calibrateReview(
    reviewId: string,
    dto: CalibrateReviewDto,
    actor: PerformanceActor,
  ) {
    this.assertCycleManager(actor);
    return this.prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        calibratedScore: dto.calibratedScore,
        status: 'CALIBRATED',
      },
      include: {
        reviewee: { select: { id: true, name: true, email: true } },
        cycle: { select: { id: true, name: true } },
      },
    });
  }

  async getAnalytics(actor: PerformanceActor) {
    const visibilityWhere = await this.buildGoalVisibilityWhere(actor);

    const [goals, kpis, reviews] = await Promise.all([
      this.prisma.performanceGoal.findMany({
        where: visibilityWhere,
        select: { level: true, status: true, progressPercent: true },
      }),
      this.prisma.kpiDefinition.findMany({
        where: { isActive: true, goal: visibilityWhere },
        select: { status: true },
      }),
      this.prisma.performanceReview.findMany({
        where: this.isOrgAdmin(actor.role)
          ? {}
          : {
              OR: [{ revieweeId: actor.userId }, { reviewerId: actor.userId }],
            },
        select: {
          status: true,
          managerOverallScore: true,
          calibratedScore: true,
        },
      }),
    ]);

    const ratingBuckets: Record<string, number> = {
      '1 - Needs Improvement': 0,
      '2 - Developing': 0,
      '3 - Meets Expectations': 0,
      '4 - Exceeds Expectations': 0,
      '5 - Outstanding': 0,
    };

    for (const r of reviews) {
      const score = Number(r.calibratedScore ?? r.managerOverallScore ?? 0);
      if (!score) continue;
      if (score < 1.5) ratingBuckets['1 - Needs Improvement']++;
      else if (score < 2.5) ratingBuckets['2 - Developing']++;
      else if (score < 3.5) ratingBuckets['3 - Meets Expectations']++;
      else if (score < 4.5) ratingBuckets['4 - Exceeds Expectations']++;
      else ratingBuckets['5 - Outstanding']++;
    }

    return {
      totalGoals: goals.length,
      totalKpis: kpis.length,
      totalReviews: reviews.length,
      kpiStatusBreakdown: {
        ON_TRACK: kpis.filter((k) => k.status === 'ON_TRACK').length,
        AT_RISK: kpis.filter((k) => k.status === 'AT_RISK').length,
        OFF_TRACK: kpis.filter((k) => k.status === 'OFF_TRACK').length,
        COMPLETED: kpis.filter((k) => k.status === 'COMPLETED').length,
      },
      ratingDistribution: ratingBuckets,
    };
  }
}
