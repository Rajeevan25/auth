import { Injectable } from '@nestjs/common';
import {
  DepartmentRequestStatus,
  LeadershipRole,
  LeadershipScope,
  MilestoneStatus,
  Prisma,
  ProjectStatus,
  RagStatus,
  TaskStatus,
  TeamStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkUserContext } from '../work-access/work-access.types';
import { WorkflowEngineService } from '../work-access/workflow-engine.service';
import { DepartmentsRepository } from './departments.repository';
import {
  AssignDepartmentLeadershipDto,
  AssignProjectManagerDto,
  CreateDepartmentAnnouncementDto,
  CreateDepartmentObjectiveDto,
  CreateDepartmentRequestDto,
  DecideDepartmentRequestDto,
  DecideProjectApprovalDto,
  DepartmentCalendarQueryDto,
  ListDepartmentMembersQueryDto,
  UpdateDepartmentObjectiveDto,
} from './dto/department.dto';

export interface DepartmentTreeNode {
  id: string;
  name: string;
  code: string;
  description: string | null;
  parentDepartmentId: string | null;
  headId: string | null;
  budget: number | null;
  budgetCurrency: string;
  branchLocation: string | null;
  costCenter: string | null;
  isActive: boolean;
  createdAt: Date;
  head: { id: string; name: string; email: string; role: string } | null;
  _count: {
    users: number;
    ownedProjects: number;
    subDepartments: number;
    objectives: number;
  };
  children: DepartmentTreeNode[];
}

const NON_ALLOCATED_PROJECT_STATUSES = new Set<ProjectStatus>([
  ProjectStatus.CANCELLED,
  ProjectStatus.REJECTED,
]);

const ACTIVE_PROJECT_STATUSES = new Set<ProjectStatus>([
  ProjectStatus.ACTIVE,
  ProjectStatus.IN_PROGRESS,
  ProjectStatus.TESTING_REVIEW,
]);

function toNumber(value: Prisma.Decimal | number | null | undefined, fallback = 0): number {
  if (value === null || value === undefined) return fallback;
  return Number(value);
}

function toNullableNumber(value: Prisma.Decimal | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function getUtcStartOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function isTaskOverdue(dueDate: Date | null, status: TaskStatus, todayStart: Date): boolean {
  if (!dueDate) return false;
  if (status === TaskStatus.APPROVED || status === TaskStatus.CANCELLED) return false;
  return dueDate.getTime() < todayStart.getTime();
}

function isTaskCompletedOnTime(dueDate: Date | null, completedAt: Date | null): boolean | null {
  if (!dueDate || !completedAt) return null;
  const endOfDue = new Date(
    Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate(), 23, 59, 59, 999),
  );
  return completedAt.getTime() <= endOfDue.getTime();
}

@Injectable()
export class DepartmentGovernanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly departmentsRepository: DepartmentsRepository,
    private readonly workAccess: WorkAccessService,
    private readonly workScope: WorkScopeService,
    private readonly workflowEngine: WorkflowEngineService,
  ) {}

  private async ensureDepartmentExists(departmentId: string) {
    const dept = await this.prisma.department.findUnique({
      where: { id: departmentId },
      select: {
        id: true,
        name: true,
        code: true,
        headId: true,
        budget: true,
        budgetCurrency: true,
        branchLocation: true,
        costCenter: true,
        isActive: true,
        createdAt: true,
      },
    });
    if (!dept) {
      throw new NotFoundError('Department not found');
    }
    return dept;
  }

  private async validateActiveUser(userId: string, label: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, isActive: true },
    });
    if (!user) {
      throw new NotFoundError(`${label} not found`);
    }
    if (!user.isActive) {
      throw new BadRequestError(`${label} must be an active user`);
    }
    return user;
  }

  // ─── Hierarchy Tree ────────────────────────────────────────────────────────

  async getDepartmentTree(actor?: WorkUserContext): Promise<DepartmentTreeNode[]> {
    const rows = await this.departmentsRepository.findAllForTree();
    const isGlobalFinanceOrAdmin =
      !actor ||
      this.workAccess.isAdmin(actor.role) ||
      actor.role === 'HR_MANAGER' ||
      actor.role === 'FINANCE_MANAGER' ||
      actor.role === 'FINANCE_EXECUTIVE';
    const headedIds =
      !isGlobalFinanceOrAdmin && actor?.userId
        ? new Set(await this.workAccess.getHeadedDepartmentIds(actor.userId))
        : new Set<string>();
    const ownDeptId =
      !isGlobalFinanceOrAdmin && actor?.userId
        ? (
            await this.prisma.user?.findUnique?.({
              where: { id: actor.userId },
              select: { departmentId: true },
            })
          )?.departmentId ?? null
        : null;

    const nodeMap = new Map<string, DepartmentTreeNode>();

    for (const row of rows) {
      if (!isGlobalFinanceOrAdmin && !row.isActive && !headedIds.has(row.id)) {
        continue;
      }
      const canSeeFinancials = isGlobalFinanceOrAdmin || headedIds.has(row.id);
      const canSeeProjectsCount = canSeeFinancials || row.id === ownDeptId;
      nodeMap.set(row.id, {
        ...row,
        costCenter: canSeeFinancials ? row.costCenter : null,
        budget: canSeeFinancials ? toNullableNumber(row.budget) : null,
        _count: canSeeProjectsCount
          ? row._count
          : { ...row._count, ownedProjects: undefined as unknown as number },
        children: [],
      });
    }

    const roots: DepartmentTreeNode[] = [];
    for (const node of nodeMap.values()) {
      if (node.parentDepartmentId && node.parentDepartmentId !== node.id && nodeMap.has(node.parentDepartmentId)) {
        nodeMap.get(node.parentDepartmentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    const sortRecursive = (nodes: DepartmentTreeNode[]) => {
      nodes.sort((a, b) => a.name.localeCompare(b.name));
      for (const n of nodes) {
        sortRecursive(n.children);
      }
    };
    sortRecursive(roots);

    return roots;
  }

  // ─── Objectives ────────────────────────────────────────────────────────────

  async listObjectives(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    return this.prisma.departmentObjective.findMany({
      where: { departmentId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ targetDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createObjective(
    departmentId: string,
    dto: CreateDepartmentObjectiveDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);
    const allowed = await this.workAccess.canManageDepartmentObjectives(actor, departmentId);
    if (!allowed) {
      throw new ForbiddenError('Only the Department Head or Admin can manage department objectives');
    }

    if (dto.ownerId) {
      await this.validateActiveUser(dto.ownerId, 'Objective owner');
    }

    return this.prisma.departmentObjective.create({
      data: {
        departmentId,
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status,
        progressPercent: dto.progressPercent,
        targetDate: dto.targetDate ? new Date(`${dto.targetDate}T00:00:00.000Z`) : null,
        ownerId: dto.ownerId ?? null,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async updateObjective(
    departmentId: string,
    objectiveId: string,
    dto: UpdateDepartmentObjectiveDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);
    const allowed = await this.workAccess.canManageDepartmentObjectives(actor, departmentId);
    if (!allowed) {
      throw new ForbiddenError('Only the Department Head or Admin can manage department objectives');
    }

    const existing = await this.prisma.departmentObjective.findUnique({
      where: { id: objectiveId },
    });
    if (!existing || existing.departmentId !== departmentId) {
      throw new NotFoundError('Department objective not found');
    }

    if (dto.ownerId) {
      await this.validateActiveUser(dto.ownerId, 'Objective owner');
    }

    return this.prisma.departmentObjective.update({
      where: { id: objectiveId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.progressPercent !== undefined ? { progressPercent: dto.progressPercent } : {}),
        ...(dto.targetDate !== undefined
          ? { targetDate: dto.targetDate ? new Date(`${dto.targetDate}T00:00:00.000Z`) : null }
          : {}),
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async deleteObjective(departmentId: string, objectiveId: string, actor: WorkUserContext) {
    await this.ensureDepartmentExists(departmentId);
    const allowed = await this.workAccess.canManageDepartmentObjectives(actor, departmentId);
    if (!allowed) {
      throw new ForbiddenError('Only the Department Head or Admin can manage department objectives');
    }

    const existing = await this.prisma.departmentObjective.findUnique({
      where: { id: objectiveId },
      select: { id: true, departmentId: true },
    });
    if (!existing || existing.departmentId !== departmentId) {
      throw new NotFoundError('Department objective not found');
    }

    await this.prisma.departmentObjective.delete({ where: { id: objectiveId } });
    return { deleted: true, id: objectiveId };
  }

  // ─── Department Projects, PM Assignment & Approvals ────────────────────────

  async getDepartmentProjects(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    const dept = await this.ensureDepartmentExists(departmentId);
    const todayStart = getUtcStartOfToday();

    const projectInclude = {
      owningDepartment: { select: { id: true, name: true, code: true } },
      projectManager: { select: { id: true, name: true, email: true } },
      sponsor: { select: { id: true, name: true, email: true } },
      participatingDepartments: {
        include: {
          department: { select: { id: true, name: true, code: true } },
        },
      },
      teams: {
        select: {
          id: true,
          _count: { select: { members: { where: { isActive: true } } } },
        },
      },
      milestones: {
        select: { id: true, status: true },
      },
      tasks: {
        where: { isActive: true },
        select: { id: true, status: true, dueDate: true },
      },
    } as const;

    const [ownedProjects, participatingProjects] = await Promise.all([
      this.prisma.project.findMany({
        where: { owningDepartmentId: departmentId },
        include: projectInclude,
        orderBy: [{ priority: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.project.findMany({
        where: {
          participatingDepartments: { some: { departmentId } },
          NOT: { owningDepartmentId: departmentId },
        },
        include: projectInclude,
        orderBy: [{ priority: 'desc' }, { name: 'asc' }],
      }),
    ]);

    const formatProject = (
      p: (typeof ownedProjects)[number],
      relationship: 'OWNING' | 'PARTICIPATING',
    ) => {
      const totalTasks = p.tasks.length;
      const completedTasks = p.tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
      const overdueTasks = p.tasks.filter((t) =>
        isTaskOverdue(t.dueDate, t.status, todayStart),
      ).length;
      const totalMilestones = p.milestones.length;
      const completedMilestones = p.milestones.filter(
        (m) => m.status === MilestoneStatus.COMPLETED,
      ).length;
      const budget = toNullableNumber(p.budget);
      const spentBudget = toNumber(p.spentBudget);

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        priority: p.priority,
        status: p.status,
        startDate: p.startDate,
        targetDate: p.targetDate,
        actualCompletionDate: p.actualCompletionDate,
        budget,
        spentBudget,
        budgetUtilizationPercent:
          budget && budget > 0 ? Math.round((spentBudget / budget) * 100) : null,
        owningDepartment: p.owningDepartment,
        projectManager: p.projectManager,
        sponsor: p.sponsor,
        participatingDepartments: p.participatingDepartments.map((pd) => ({
          departmentId: pd.departmentId,
          role: pd.role,
          department: pd.department,
        })),
        teamCount: p.teams.length,
        totalTasks,
        completedTasks,
        overdueTasks,
        taskCompletionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        totalMilestones,
        completedMilestones,
        relationship,
      };
    };

    const owned = ownedProjects.map((p) => formatProject(p, 'OWNING'));
    const participating = participatingProjects.map((p) => formatProject(p, 'PARTICIPATING'));

    const departmentBudget = toNullableNumber(dept.budget);
    const allocatedToOwnedProjects = owned.reduce(
      (sum, p) =>
        NON_ALLOCATED_PROJECT_STATUSES.has(p.status) ? sum : sum + (p.budget ?? 0),
      0,
    );
    const spentAcrossOwnedProjects = owned.reduce((sum, p) => sum + p.spentBudget, 0);

    return {
      budgetSummary: {
        departmentBudget,
        budgetCurrency: dept.budgetCurrency,
        allocatedToOwnedProjects,
        spentAcrossOwnedProjects,
        remainingDepartmentBudget:
          departmentBudget !== null ? departmentBudget - spentAcrossOwnedProjects : null,
        unallocatedBudget:
          departmentBudget !== null ? departmentBudget - allocatedToOwnedProjects : null,
      },
      ownedProjects: owned,
      participatingProjects: participating,
      projects: [...owned, ...participating],
    };
  }

  async assignProjectManager(
    departmentId: string,
    projectId: string,
    dto: AssignProjectManagerDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);

    const isHeadOrAdmin =
      this.workAccess.isAdmin(actor.role) ||
      (await this.workAccess.isDepartmentHead(actor.userId, departmentId));

    if (!isHeadOrAdmin) {
      throw new ForbiddenError('Only the Department Head or Admin can assign project managers');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, owningDepartmentId: true, projectManagerId: true },
    });
    if (!project || project.owningDepartmentId !== departmentId) {
      throw new NotFoundError('Owned project not found in this department');
    }

    const manager = await this.validateActiveUser(dto.projectManagerId, 'Project manager');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.project.update({
        where: { id: projectId },
        data: { projectManagerId: dto.projectManagerId },
        select: {
          id: true,
          code: true,
          name: true,
          projectManagerId: true,
          projectManager: { select: { id: true, name: true, email: true } },
        },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'PROJECT_MANAGER_ASSIGNED',
          reason: `Assigned ${manager.name} as Project Manager`,
          metadataJson: {
            previousManagerId: project.projectManagerId,
            newManagerId: dto.projectManagerId,
          },
        },
      });

      return saved;
    });

    return updated;
  }

  async decideProjectApproval(
    departmentId: string,
    projectId: string,
    dto: DecideProjectApprovalDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        owningDepartmentId: true,
        projectManagerId: true,
        sponsorId: true,
      },
    });
    if (!project || project.owningDepartmentId !== departmentId) {
      throw new NotFoundError('Owned project not found in this department');
    }

    const actorRoles = await this.workAccess.resolveProjectActorRoles(actor, project);
    const toStatus =
      dto.decision === 'APPROVED' ? ProjectStatus.ACTIVE : ProjectStatus.REJECTED;

    this.workflowEngine.validateProjectTransition({
      fromStatus: project.status,
      toStatus,
      actorRoles,
      reason: dto.reason,
    });

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.project.update({
        where: { id: projectId },
        data:
          toStatus === ProjectStatus.ACTIVE
            ? {
                status: ProjectStatus.ACTIVE,
                approvedById: actor.userId,
                approvedAt: now,
                rejectionReason: null,
                rejectedAt: null,
              }
            : {
                status: ProjectStatus.REJECTED,
                rejectionReason: dto.reason!.trim(),
                rejectedAt: now,
              },
        include: {
          projectManager: { select: { id: true, name: true, email: true } },
          sponsor: { select: { id: true, name: true, email: true } },
          approvedBy: { select: { id: true, name: true, email: true } },
        },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: dto.decision === 'APPROVED' ? 'PROJECT_APPROVED' : 'PROJECT_REJECTED',
          fromStatus: project.status,
          toStatus,
          reason: dto.reason?.trim() || null,
        },
      });

      return saved;
    });

    return {
      ...updated,
      budget: toNullableNumber(updated.budget),
      spentBudget: toNumber(updated.spentBudget),
    };
  }

  // ─── Department Workload & Team Performance ────────────────────────────────

  async getDepartmentWorkload(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);
    const todayStart = getUtcStartOfToday();

    const users = await this.prisma.user.findMany({
      where: { departmentId, isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        designation: { select: { id: true, name: true, code: true } },
        teamMemberships: {
          where: {
            isActive: true,
            team: {
              status: { in: [TeamStatus.ACTIVE, TeamStatus.PAUSED] },
              project: {
                status: {
                  notIn: [
                    ProjectStatus.CANCELLED,
                    ProjectStatus.REJECTED,
                    ProjectStatus.ARCHIVED,
                  ],
                },
              },
            },
          },
          select: {
            allocationPercent: true,
            weeklyCapacityHours: true,
            roleInTeam: true,
            team: {
              select: {
                id: true,
                name: true,
                code: true,
                project: {
                  select: { id: true, code: true, name: true },
                },
              },
            },
          },
        },
        assignedTasks: {
          where: {
            isActive: true,
            status: { notIn: [TaskStatus.APPROVED, TaskStatus.CANCELLED] },
          },
          select: {
            id: true,
            status: true,
            dueDate: true,
            estimatedHours: true,
            actualHours: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const employees = users.map((u) => {
      const totalAllocationPercent = u.teamMemberships.reduce(
        (sum, m) => sum + m.allocationPercent,
        0,
      );
      const memberHoursSum = u.teamMemberships.reduce(
        (sum, m) => sum + toNumber(m.weeklyCapacityHours, 0),
        0,
      );
      const weeklyCapacityHours = memberHoursSum > 0 ? memberHoursSum : 40;
      const assignedEstimatedHours = u.assignedTasks.reduce(
        (sum, t) => sum + toNumber(t.estimatedHours, 0),
        0,
      );
      const openTaskCount = u.assignedTasks.length;
      const inProgressCount = u.assignedTasks.filter(
        (t) => t.status === TaskStatus.IN_PROGRESS,
      ).length;
      const overdueTaskCount = u.assignedTasks.filter((t) =>
        isTaskOverdue(t.dueDate, t.status, todayStart),
      ).length;

      return {
        userId: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        designation: u.designation,
        totalAllocationPercent,
        isOverAllocated: totalAllocationPercent > 100,
        weeklyCapacityHours,
        assignedEstimatedHours,
        openTaskCount,
        inProgressCount,
        overdueTaskCount,
        projectAllocations: u.teamMemberships.map((m) => ({
          projectId: m.team.project.id,
          projectCode: m.team.project.code,
          projectName: m.team.project.name,
          teamId: m.team.id,
          teamName: m.team.name,
          roleInTeam: m.roleInTeam,
          allocationPercent: m.allocationPercent,
        })),
      };
    });

    const totalEmployees = employees.length;
    const overAllocatedEmployees = employees.filter((e) => e.isOverAllocated).length;
    const totalWeeklyCapacityHours = employees.reduce((s, e) => s + e.weeklyCapacityHours, 0);
    const totalOpenTaskHours = employees.reduce((s, e) => s + e.assignedEstimatedHours, 0);
    const totalOpenTasks = employees.reduce((s, e) => s + e.openTaskCount, 0);
    const totalOverdueTasks = employees.reduce((s, e) => s + e.overdueTaskCount, 0);
    const averageAllocationPercent =
      totalEmployees > 0
        ? Math.round(
            employees.reduce((s, e) => s + e.totalAllocationPercent, 0) / totalEmployees,
          )
        : 0;

    return {
      summary: {
        totalEmployees,
        overAllocatedEmployees,
        totalWeeklyCapacityHours,
        totalOpenTaskHours,
        totalOpenTasks,
        totalOverdueTasks,
        averageAllocationPercent,
      },
      employees,
    };
  }

  async getDepartmentPerformance(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);
    const todayStart = getUtcStartOfToday();

    const [projects, objectives, teams] = await Promise.all([
      this.prisma.project.findMany({
        where: { owningDepartmentId: departmentId },
        select: { id: true, status: true },
      }),
      this.prisma.departmentObjective.findMany({
        where: { departmentId },
        select: { progressPercent: true, status: true },
      }),
      this.prisma.projectTeam.findMany({
        where: {
          project: { owningDepartmentId: departmentId },
        },
        include: {
          project: { select: { id: true, code: true, name: true, status: true } },
          head: { select: { id: true, name: true, email: true } },
          _count: { select: { members: { where: { isActive: true } } } },
          tasks: {
            where: { isActive: true },
            select: {
              id: true,
              status: true,
              dueDate: true,
              completedAt: true,
              estimatedHours: true,
              actualHours: true,
            },
          },
          progressReports: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { ragStatus: true, createdAt: true },
          },
        },
        orderBy: [{ project: { name: 'asc' } }, { name: 'asc' }],
      }),
    ]);

    let totalTasksAll = 0;
    let completedTasksAll = 0;
    let onTimeEligibleAll = 0;
    let onTimeHitAll = 0;

    const teamStats = teams.map((team) => {
      const totalTasks = team.tasks.length;
      const completedTasks = team.tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
      const inProgressTasks = team.tasks.filter(
        (t) => t.status === TaskStatus.IN_PROGRESS,
      ).length;
      const blockedTasks = team.tasks.filter((t) => t.status === TaskStatus.BLOCKED).length;
      const reworkTasks = team.tasks.filter(
        (t) => t.status === TaskStatus.CHANGES_REQUESTED,
      ).length;
      const overdueTasks = team.tasks.filter((t) =>
        isTaskOverdue(t.dueDate, t.status, todayStart),
      ).length;

      let teamOnTimeEligible = 0;
      let teamOnTimeHit = 0;
      for (const t of team.tasks) {
        if (t.status === TaskStatus.APPROVED) {
          const onTime = isTaskCompletedOnTime(t.dueDate, t.completedAt);
          if (onTime !== null) {
            teamOnTimeEligible += 1;
            if (onTime) teamOnTimeHit += 1;
          }
        }
      }

      totalTasksAll += totalTasks;
      completedTasksAll += completedTasks;
      onTimeEligibleAll += teamOnTimeEligible;
      onTimeHitAll += teamOnTimeHit;

      const estimatedHours = team.tasks.reduce((s, t) => s + toNumber(t.estimatedHours, 0), 0);
      const actualHours = team.tasks.reduce((s, t) => s + toNumber(t.actualHours, 0), 0);
      const latestRagStatus: RagStatus | null = team.progressReports[0]?.ragStatus ?? null;

      return {
        teamId: team.id,
        teamCode: team.code,
        teamName: team.name,
        status: team.status,
        projectId: team.project.id,
        projectCode: team.project.code,
        projectName: team.project.name,
        head: team.head,
        memberCount: team._count.members,
        weeklyCapacityHours: toNumber(team.weeklyCapacityHours, 40),
        totalTasks,
        completedTasks,
        inProgressTasks,
        blockedTasks,
        reworkTasks,
        overdueTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        onTimeCompletionRate:
          teamOnTimeEligible > 0 ? Math.round((teamOnTimeHit / teamOnTimeEligible) * 100) : null,
        estimatedHours,
        actualHours,
        hoursVariance: Number((actualHours - estimatedHours).toFixed(2)),
        latestRagStatus,
      };
    });

    const activeProjectsCount = projects.filter((p) =>
      ACTIVE_PROJECT_STATUSES.has(p.status),
    ).length;
    const completedProjectsCount = projects.filter(
      (p) => p.status === ProjectStatus.COMPLETED || p.status === ProjectStatus.ARCHIVED,
    ).length;
    const pendingApprovalCount = projects.filter(
      (p) => p.status === ProjectStatus.PENDING_APPROVAL,
    ).length;
    const objectivesAverageProgress =
      objectives.length > 0
        ? Math.round(
            objectives.reduce((s, o) => s + o.progressPercent, 0) / objectives.length,
          )
        : 0;

    return {
      summary: {
        overallCompletionRate:
          totalTasksAll > 0 ? Math.round((completedTasksAll / totalTasksAll) * 100) : 0,
        overallOnTimeRate:
          onTimeEligibleAll > 0 ? Math.round((onTimeHitAll / onTimeEligibleAll) * 100) : null,
        totalTeams: teamStats.length,
        activeProjectsCount,
        completedProjectsCount,
        pendingApprovalCount,
        objectivesCount: objectives.length,
        objectivesAverageProgress,
      },
      teams: teamStats,
    };
  }

  // ─── Department Requests & Approvals ───────────────────────────────────────

  async listRequests(
    departmentId: string,
    actor: WorkUserContext,
    status?: DepartmentRequestStatus,
  ) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);

    const [requests, pendingProjectApprovals] = await Promise.all([
      this.prisma.departmentRequest.findMany({
        where: {
          departmentId,
          ...(status ? { status } : {}),
        },
        include: {
          project: { select: { id: true, code: true, name: true, status: true } },
          requestedBy: { select: { id: true, name: true, email: true } },
          reviewer: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.project.findMany({
        where: {
          owningDepartmentId: departmentId,
          status: ProjectStatus.PENDING_APPROVAL,
        },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          priority: true,
          budget: true,
          startDate: true,
          targetDate: true,
          createdAt: true,
          projectManager: { select: { id: true, name: true, email: true } },
          sponsor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return {
      requests: requests.map((r) => ({
        ...r,
        requestedAmount: toNullableNumber(r.requestedAmount),
      })),
      pendingProjectApprovals: pendingProjectApprovals.map((p) => ({
        ...p,
        budget: toNullableNumber(p.budget),
      })),
    };
  }

  async createRequest(
    departmentId: string,
    dto: CreateDepartmentRequestDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);

    if (dto.projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: dto.projectId },
        select: { id: true },
      });
      if (!project) {
        throw new NotFoundError('Referenced project not found');
      }
    }

    const created = await this.prisma.departmentRequest.create({
      data: {
        departmentId,
        projectId: dto.projectId ?? null,
        requestedById: actor.userId,
        type: dto.type,
        title: dto.title,
        description: dto.description ?? null,
        requestedAmount: dto.requestedAmount ?? null,
      },
      include: {
        project: { select: { id: true, code: true, name: true, status: true } },
        requestedBy: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
      },
    });

    return {
      ...created,
      requestedAmount: toNullableNumber(created.requestedAmount),
    };
  }

  async decideRequest(
    requestId: string,
    dto: DecideDepartmentRequestDto,
    actor: WorkUserContext,
  ) {
    const request = await this.prisma.departmentRequest.findUnique({
      where: { id: requestId },
    });
    if (!request) {
      throw new NotFoundError('Department request not found');
    }
    if (request.status !== DepartmentRequestStatus.PENDING) {
      throw new BadRequestError(`Request has already been ${request.status.toLowerCase()}`);
    }

    const isHeadOrAdmin =
      this.workAccess.isAdmin(actor.role) ||
      (await this.workAccess.isDepartmentHead(actor.userId, request.departmentId));
    if (!isHeadOrAdmin) {
      throw new ForbiddenError('Only the Department Head or Admin can approve or reject requests');
    }

    if (dto.decision === 'REJECTED' && (!dto.reviewComment || !dto.reviewComment.trim())) {
      throw new BadRequestError('A review comment is required when rejecting a request');
    }

    const updated = await this.prisma.departmentRequest.update({
      where: { id: requestId },
      data: {
        status:
          dto.decision === 'APPROVED'
            ? DepartmentRequestStatus.APPROVED
            : DepartmentRequestStatus.REJECTED,
        reviewerId: actor.userId,
        reviewComment: dto.reviewComment?.trim() || null,
        reviewedAt: new Date(),
      },
      include: {
        project: { select: { id: true, code: true, name: true, status: true } },
        requestedBy: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
      },
    });

    return {
      ...updated,
      requestedAmount: toNullableNumber(updated.requestedAmount),
    };
  }

  // ─── Department Report ─────────────────────────────────────────────────────

  async getDepartmentReport(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    const department = await this.prisma.department.findUnique({
      where: { id: departmentId },
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        budget: true,
        budgetCurrency: true,
        branchLocation: true,
        costCenter: true,
        objectivesSummary: true,
        isActive: true,
        createdAt: true,
        head: { select: { id: true, name: true, email: true } },
        parentDepartment: { select: { id: true, name: true, code: true } },
        _count: { select: { users: true, subDepartments: true } },
      },
    });
    if (!department) {
      throw new NotFoundError('Department not found');
    }

    const [projectsData, objectives, workloadData, performanceData, requestsData] =
      await Promise.all([
        this.getDepartmentProjects(departmentId, actor),
        this.listObjectives(departmentId, actor),
        this.getDepartmentWorkload(departmentId, actor),
        this.getDepartmentPerformance(departmentId, actor),
        this.listRequests(departmentId, actor, DepartmentRequestStatus.PENDING),
      ]);

    const projectStatusBreakdown = Object.values(ProjectStatus).reduce<Record<string, number>>(
      (acc, st) => {
        const count = projectsData.ownedProjects.filter((p) => p.status === st).length;
        if (count > 0) acc[st] = count;
        return acc;
      },
      {},
    );

    return {
      generatedAt: new Date().toISOString(),
      department: {
        ...department,
        budget: toNullableNumber(department.budget),
      },
      budgetSummary: projectsData.budgetSummary,
      projectStatusBreakdown,
      ownedProjectsCount: projectsData.ownedProjects.length,
      participatingProjectsCount: projectsData.participatingProjects.length,
      objectives,
      workloadSummary: workloadData.summary,
      performanceSummary: performanceData.summary,
      teams: performanceData.teams,
      ownedProjects: projectsData.ownedProjects,
      pendingRequestsCount: requestsData.requests.length,
      pendingProjectApprovalsCount: requestsData.pendingProjectApprovals.length,
    };
  }

  // ─── Effective-Dated Department Leadership ─────────────────────────────────

  async listDepartmentLeadership(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);

    const assignments = await this.prisma.leadershipAssignment.findMany({
      where: {
        scope: LeadershipScope.DEPARTMENT,
        scopeId: departmentId,
      },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        assignedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ effectiveTo: 'asc' }, { effectiveFrom: 'desc' }],
    });

    const now = new Date();
    return {
      active: assignments.filter(
        (a) => a.effectiveFrom <= now && (!a.effectiveTo || a.effectiveTo > now),
      ),
      history: assignments,
    };
  }

  async assignDepartmentLeadership(
    departmentId: string,
    dto: AssignDepartmentLeadershipDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);

    const canManageStructure = this.workAccess.canManageDepartmentStructure(actor);
    const isHead = await this.workAccess.isDepartmentHead(actor.userId, departmentId, {
      includeDeputy: false,
    });

    if (dto.role === 'DEPT_HEAD') {
      if (!canManageStructure) {
        throw new ForbiddenError(
          'Only Admin or HR Manager can assign the Department Head',
        );
      }
    } else if (!canManageStructure && !isHead) {
      throw new ForbiddenError(
        'Only the Department Head, Admin, or HR Manager can assign department leadership',
      );
    }

    await this.validateActiveUser(dto.userId, 'Leadership assignee');
    const role = dto.role as LeadershipRole;
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      if (role === LeadershipRole.DEPT_HEAD) {
        await tx.leadershipAssignment.updateMany({
          where: {
            scope: LeadershipScope.DEPARTMENT,
            scopeId: departmentId,
            role: LeadershipRole.DEPT_HEAD,
            effectiveTo: null,
          },
          data: { effectiveTo: now },
        });

        await tx.department.update({
          where: { id: departmentId },
          data: { headId: dto.userId },
        });
      }

      return tx.leadershipAssignment.create({
        data: {
          scope: LeadershipScope.DEPARTMENT,
          scopeId: departmentId,
          userId: dto.userId,
          role,
          delegatedPerms: dto.delegatedPerms,
          effectiveFrom: now,
          assignedById: actor.userId,
          reason: dto.reason ?? null,
        },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          assignedBy: { select: { id: true, name: true, email: true } },
        },
      });
    });
  }

  async endDepartmentLeadership(
    departmentId: string,
    assignmentId: string,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);

    const assignment = await this.prisma.leadershipAssignment.findUnique({
      where: { id: assignmentId },
    });
    if (
      !assignment ||
      assignment.scope !== LeadershipScope.DEPARTMENT ||
      assignment.scopeId !== departmentId
    ) {
      throw new NotFoundError('Department leadership assignment not found');
    }

    const canManageStructure = this.workAccess.canManageDepartmentStructure(actor);
    const isHead = await this.workAccess.isDepartmentHead(actor.userId, departmentId, {
      includeDeputy: false,
    });
    if (!canManageStructure && (!isHead || assignment.role === LeadershipRole.DEPT_HEAD)) {
      throw new ForbiddenError('You do not have permission to end this leadership assignment');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.leadershipAssignment.update({
        where: { id: assignmentId },
        data: { effectiveTo: now },
      });

      if (assignment.role === LeadershipRole.DEPT_HEAD) {
        await tx.department.update({
          where: { id: departmentId },
          data: { headId: null },
        });
      }
    });

    return { ended: true, id: assignmentId };
  }

  // ─── Phase 4: Department Workspace (My Depts, Dashboard, Members, Calendar, Announcements)

  async getMyDepartments(actor: WorkUserContext) {
    if (this.workAccess.isAdmin(actor.role)) {
      return this.prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true, code: true, description: true, headId: true },
        orderBy: { name: 'asc' },
      });
    }

    const [user, headedIds] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { departmentId: true },
      }),
      this.workAccess.getHeadedDepartmentIds(actor.userId),
    ]);

    const ids = Array.from(
      new Set([
        ...(user?.departmentId ? [user.departmentId] : []),
        ...headedIds,
      ]),
    );
    if (ids.length === 0) return [];

    return this.prisma.department.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true, name: true, code: true, description: true, headId: true },
      orderBy: { name: 'asc' },
    });
  }

  async getDepartmentDashboard(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    const dept = await this.ensureDepartmentExists(departmentId);
    const todayStart = getUtcStartOfToday();
    const thirtyDaysAgo = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [users, projects, openRequestsCount, openVacanciesCount, onLeaveTodayCount] =
      await Promise.all([
        this.prisma.user.findMany({
          where: { departmentId, isActive: true },
          select: {
            id: true,
            profile: { select: { joiningDate: true } },
            teamMemberships: {
              where: { isActive: true },
              select: { allocationPercent: true },
            },
          },
        }),
        this.prisma.project.findMany({
          where: {
            OR: [
              { owningDepartmentId: departmentId },
              { participatingDepartments: { some: { departmentId } } },
            ],
            status: { notIn: [ProjectStatus.ARCHIVED, ProjectStatus.CANCELLED, ProjectStatus.REJECTED] },
          },
          select: {
            id: true,
            status: true,
            targetDate: true,
            budget: true,
            spentBudget: true,
            tasks: {
              where: { isActive: true },
              select: { id: true, status: true, dueDate: true },
            },
            progressReports: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { ragStatus: true },
            },
          },
        }),
        this.prisma.departmentRequest.count({
          where: { departmentId, status: DepartmentRequestStatus.PENDING },
        }),
        this.prisma.jobVacancy.count({
          where: { departmentId, status: 'PUBLISHED' },
        }),
        this.prisma.leaveRequest.count({
          where: {
            employee: { departmentId, isActive: true },
            status: 'APPROVED',
            startDate: { lte: todayStart },
            endDate: { gte: todayStart },
          },
        }),
      ]);

    const newJoiners = users.filter(
      (u) => u.profile?.joiningDate && u.profile.joiningDate >= thirtyDaysAgo,
    ).length;
    const overallocatedEmployees = users.filter(
      (u) => u.teamMemberships.reduce((s, m) => s + m.allocationPercent, 0) > 100,
    ).length;

    let onTrackCount = 0;
    let atRiskCount = 0;
    let delayedCount = 0;
    let totalBudget = 0;
    let spentBudget = 0;
    let openTasks = 0;
    let inProgressTasks = 0;
    let inReviewTasks = 0;
    let approvedTasks = 0;
    let blockedTasks = 0;
    let overdueTasks = 0;

    for (const p of projects) {
      totalBudget += toNumber(p.budget, 0);
      spentBudget += toNumber(p.spentBudget, 0);

      const rag = p.progressReports[0]?.ragStatus;
      const isPastTarget =
        Boolean(p.targetDate) &&
        p.targetDate!.getTime() < todayStart.getTime() &&
        p.status !== ProjectStatus.COMPLETED;

      if (rag === RagStatus.RED || isPastTarget) {
        delayedCount += 1;
      } else if (rag === RagStatus.AMBER) {
        atRiskCount += 1;
      } else {
        onTrackCount += 1;
      }

      for (const t of p.tasks) {
        if (t.status === TaskStatus.APPROVED) {
          approvedTasks += 1;
        } else if (t.status !== TaskStatus.CANCELLED) {
          openTasks += 1;
          if (t.status === TaskStatus.IN_PROGRESS) inProgressTasks += 1;
          if (t.status === TaskStatus.IN_REVIEW) inReviewTasks += 1;
          if (t.status === TaskStatus.BLOCKED) blockedTasks += 1;
          if (isTaskOverdue(t.dueDate, t.status, todayStart)) overdueTasks += 1;
        }
      }
    }

    return {
      department: {
        id: dept.id,
        name: dept.name,
        code: dept.code,
        budgetCurrency: dept.budgetCurrency,
      },
      people: {
        totalActiveEmployees: users.length,
        newJoiners,
        onLeaveToday: onLeaveTodayCount,
        vacanciesCount: openVacanciesCount,
        overallocatedEmployees,
      },
      projects: {
        activeProjects: projects.length,
        onTrackCount,
        atRiskCount,
        delayedCount,
        totalBudget,
        spentBudget,
      },
      tasks: {
        openTasks,
        inProgressTasks,
        inReviewTasks,
        approvedTasks,
        blockedTasks,
        overdueTasks,
      },
      attention: {
        tasksAwaitingReview: inReviewTasks,
        overdueTasks,
        overallocatedEmployees,
        pendingRequests: openRequestsCount,
      },
    };
  }

  async getDepartmentMembers(
    departmentId: string,
    tab: ListDepartmentMembersQueryDto['tab'],
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);
    const todayStart = getUtcStartOfToday();
    const thirtyDaysAgo = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [users, leavesToday] = await Promise.all([
      this.prisma.user.findMany({
        where: { departmentId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          designation: { select: { id: true, name: true, code: true } },
          grade: { select: { id: true, name: true, code: true } },
          manager: { select: { id: true, name: true, email: true } },
          profile: {
            select: {
              employeeCode: true,
              joiningDate: true,
              employmentStatus: true,
              employmentType: true,
              avatarUrl: true,
            },
          },
          teamMemberships: {
            where: { isActive: true },
            select: {
              roleInTeam: true,
              allocationPercent: true,
              team: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  project: { select: { id: true, name: true, code: true } },
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          employee: { departmentId },
          status: 'APPROVED',
          startDate: { lte: todayStart },
          endDate: { gte: todayStart },
        },
        select: { employeeId: true },
      }),
    ]);

    const onLeaveIds = new Set(leavesToday.map((l) => l.employeeId));

    const enriched = users.map((u) => {
      const allocationPercent = u.teamMemberships.reduce(
        (s, m) => s + m.allocationPercent,
        0,
      );
      const isOnLeave = onLeaveIds.has(u.id);
      const isNewJoiner = Boolean(
        u.profile?.joiningDate && u.profile.joiningDate >= thirtyDaysAgo,
      );
      const isTeamLeader = u.teamMemberships.some(
        (m) => m.roleInTeam === 'LEADER' || m.roleInTeam === 'TEAM_HEAD' || m.roleInTeam === 'SUB_LEADER',
      );
      const assignedProjects = Array.from(
        new Map(
          u.teamMemberships.map((m) => [m.team.project.id, m.team.project]),
        ).values(),
      );

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        employeeCode: u.profile?.employeeCode ?? null,
        employmentStatus: u.profile?.employmentStatus ?? null,
        employmentType: u.profile?.employmentType ?? null,
        joiningDate: u.profile?.joiningDate ?? null,
        avatarUrl: u.profile?.avatarUrl ?? null,
        designation: u.designation,
        grade: u.grade,
        manager: u.manager,
        assignedProjects,
        assignedTeams: u.teamMemberships.map((m) => ({
          id: m.team.id,
          name: m.team.name,
          code: m.team.code,
          roleInTeam: m.roleInTeam,
          allocationPercent: m.allocationPercent,
        })),
        allocationPercent,
        availability: isOnLeave
          ? 'ON_LEAVE'
          : allocationPercent > 100
            ? 'OVERALLOCATED'
            : 'AVAILABLE',
        isOnLeave,
        isNewJoiner,
        isTeamLeader,
      };
    });

    switch (tab) {
      case 'active':
        return enriched.filter((m) => m.isActive);
      case 'on_leave':
        return enriched.filter((m) => m.isOnLeave);
      case 'new_joiners':
        return enriched.filter((m) => m.isNewJoiner);
      case 'managers':
        return enriched.filter(
          (m) => m.role === 'MANAGER' || m.role === 'ADMIN' || m.role === 'HR_MANAGER',
        );
      case 'team_leaders':
        return enriched.filter((m) => m.isTeamLeader || m.role === 'TEAM_LEAD');
      case 'unassigned':
        return enriched.filter((m) => m.isActive && m.assignedTeams.length === 0);
      default:
        return enriched;
    }
  }

  async getDepartmentCalendar(
    departmentId: string,
    query: DepartmentCalendarQueryDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);

    const today = getUtcStartOfToday();
    const from = query.from
      ? new Date(`${query.from}T00:00:00.000Z`)
      : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const to = query.to
      ? new Date(`${query.to}T23:59:59.999Z`)
      : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0, 23, 59, 59, 999));

    const [milestones, tasks, leaves] = await Promise.all([
      this.prisma.projectMilestone.findMany({
        where: {
          project: { owningDepartmentId: departmentId },
          dueDate: { gte: from, lte: to },
        },
        select: {
          id: true,
          title: true,
          dueDate: true,
          status: true,
          project: { select: { id: true, code: true, name: true } },
        },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.projectTask.findMany({
        where: {
          project: { owningDepartmentId: departmentId },
          isActive: true,
          dueDate: { gte: from, lte: to },
        },
        select: {
          id: true,
          taskCode: true,
          name: true,
          dueDate: true,
          status: true,
          priority: true,
          assignee: { select: { id: true, name: true } },
        },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          employee: { departmentId, isActive: true },
          status: 'APPROVED',
          startDate: { lte: to },
          endDate: { gte: from },
        },
        select: {
          id: true,
          startDate: true,
          endDate: true,
          employee: { select: { id: true, name: true } },
          leaveType: { select: { name: true } },
        },
        orderBy: { startDate: 'asc' },
      }),
    ]);

    const isLeaderOrAdmin =
      this.workAccess.isAdmin(actor.role) ||
      (await this.workAccess.isDepartmentHead(actor.userId, departmentId));

    const safeLeaves = isLeaderOrAdmin
      ? leaves
      : leaves.map((leave) => ({ ...leave, leaveType: null }));

    return { from, to, milestones, tasks, leaves: safeLeaves };
  }

  async listAnnouncements(departmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewDepartment(departmentId, actor);
    await this.ensureDepartmentExists(departmentId);

    return this.prisma.departmentAnnouncement.findMany({
      where: { departmentId },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAnnouncement(
    departmentId: string,
    dto: CreateDepartmentAnnouncementDto,
    actor: WorkUserContext,
  ) {
    await this.ensureDepartmentExists(departmentId);
    const canManage =
      this.workAccess.isAdmin(actor.role) ||
      (await this.workAccess.isDepartmentHead(actor.userId, departmentId));
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Department Head, Deputy Head, or Admin can post announcements',
      );
    }

    return this.prisma.departmentAnnouncement.create({
      data: {
        departmentId,
        title: dto.title,
        body: dto.body,
        isPinned: dto.isPinned,
        createdById: actor.userId,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async deleteAnnouncement(
    departmentId: string,
    announcementId: string,
    actor: WorkUserContext,
  ) {
    const canManage =
      this.workAccess.isAdmin(actor.role) ||
      (await this.workAccess.isDepartmentHead(actor.userId, departmentId));
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Department Head, Deputy Head, or Admin can delete announcements',
      );
    }

    const existing = await this.prisma.departmentAnnouncement.findUnique({
      where: { id: announcementId },
      select: { id: true, departmentId: true },
    });
    if (!existing || existing.departmentId !== departmentId) {
      throw new NotFoundError('Department announcement not found');
    }

    await this.prisma.departmentAnnouncement.delete({ where: { id: announcementId } });
    return { deleted: true, id: announcementId };
  }
}
