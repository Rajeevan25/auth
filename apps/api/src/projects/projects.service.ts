import { Injectable } from '@nestjs/common';
import {
  MilestoneStatus,
  Prisma,
  ProjectStatus,
  TaskStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import { FileStorageService } from '../work-access/file-storage.service';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkActorRole, WorkUserContext } from '../work-access/work-access.types';
import {
  DEFAULT_PROJECT_LIFECYCLE_TRANSITIONS,
  WorkflowEngineService,
} from '../work-access/workflow-engine.service';
import {
  AssignProjectManagerBodyDto,
  CreateMilestoneDto,
  CreateProjectDto,
  ListProjectsQueryDto,
  TransitionProjectDto,
  UpdateMilestoneDto,
  UpdateProjectDto,
  UploadProjectDocumentDto,
  UpsertParticipatingDepartmentDto,
  UpsertProjectMemberDto,
} from './dto/project.dto';

function toNullableNumber(val: Prisma.Decimal | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  return Number(val);
}

function toNumber(val: Prisma.Decimal | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  return Number(val);
}

function toUtcDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function decodeBase64Content(input: string): Buffer {
  const cleaned = input.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleaned) {
    throw new BadRequestError('Uploaded file content cannot be empty');
  }
  return Buffer.from(cleaned, 'base64');
}

const USER_MINI_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const DEPT_MINI_SELECT = {
  id: true,
  name: true,
  code: true,
  budgetCurrency: true,
} as const;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
    private readonly workScope: WorkScopeService,
    private readonly workflowEngine: WorkflowEngineService,
    private readonly fileStorage: FileStorageService,
  ) {}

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

  private async validateActiveDepartment(departmentId: string, label = 'Department') {
    const dept = await this.prisma.department.findUnique({
      where: { id: departmentId },
      select: { id: true, name: true, code: true, isActive: true },
    });
    if (!dept) {
      throw new NotFoundError(`${label} not found`);
    }
    if (!dept.isActive) {
      throw new BadRequestError(`${label} must be active`);
    }
    return dept;
  }

  private async ensureProjectExists(projectId: string) {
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
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    return project;
  }

  private getAllowedTransitionsForActor(
    fromStatus: ProjectStatus,
    actorRoles: Set<WorkActorRole>,
  ): ProjectStatus[] {
    const candidates = DEFAULT_PROJECT_LIFECYCLE_TRANSITIONS[fromStatus] ?? [];
    return candidates.filter((toStatus) => {
      try {
        this.workflowEngine.validateProjectTransition({
          fromStatus,
          toStatus,
          actorRoles,
          reason:
            toStatus === ProjectStatus.REJECTED || toStatus === ProjectStatus.CANCELLED
              ? 'placeholder'
              : undefined,
        });
        return true;
      } catch {
        return false;
      }
    });
  }

  async listProjects(query: ListProjectsQueryDto, actor: WorkUserContext) {
    const where: Prisma.ProjectWhereInput = {};

    if (query.status) {
      where.status = query.status;
    } else if (!query.includeArchived) {
      where.status = { not: ProjectStatus.ARCHIVED };
    }

    if (query.priority) {
      where.priority = query.priority;
    }

    if (query.managerId) {
      where.projectManagerId = query.managerId;
    }

    if (query.departmentId) {
      where.OR = [
        { owningDepartmentId: query.departmentId },
        { participatingDepartments: { some: { departmentId: query.departmentId } } },
      ];
    }

    if (query.search) {
      const searchCond: Prisma.ProjectWhereInput[] = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
      where.AND = [...(Array.isArray(where.AND) ? where.AND : []), { OR: searchCond }];
    }

    if (query.scope === 'pending_approval') {
      where.status = ProjectStatus.PENDING_APPROVAL;
    } else if (query.scope === 'mine') {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { projectManagerId: actor.userId },
            { sponsorId: actor.userId },
            { members: { some: { userId: actor.userId } } },
            {
              teams: {
                some: {
                  OR: [
                    { headId: actor.userId },
                    { members: { some: { userId: actor.userId, isActive: true } } },
                  ],
                },
              },
            },
          ],
        },
      ];
    } else if (query.scope === 'managed') {
      const headedDeptIds = await this.workAccess.getHeadedDepartmentIds(actor.userId);
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { projectManagerId: actor.userId },
            { sponsorId: actor.userId },
            ...(headedDeptIds.length > 0
              ? [{ owningDepartmentId: { in: headedDeptIds } }]
              : []),
          ],
        },
      ];
    }

    const visibilityWhere = await this.workScope.buildProjectVisibilityWhere(actor);
    const isDefaultAllScope =
      query.scope !== 'mine' &&
      query.scope !== 'managed' &&
      query.scope !== 'pending_approval';

    if (
      isDefaultAllScope &&
      !this.workAccess.isAdmin(actor.role) &&
      actor.role !== 'HR_MANAGER'
    ) {
      const actorDeptId = (
        await this.prisma.user?.findUnique?.({
          where: { id: actor.userId },
          select: { departmentId: true },
        })
      )?.departmentId;

      if (actorDeptId) {
        const deptSummaryWhere: Prisma.ProjectWhereInput = {
          AND: [
            {
              OR: [
                { owningDepartmentId: actorDeptId },
                { participatingDepartments: { some: { departmentId: actorDeptId } } },
              ],
            },
            {
              status: {
                in: [
                  ProjectStatus.ACTIVE,
                  ProjectStatus.IN_PROGRESS,
                  ProjectStatus.ON_HOLD,
                  ProjectStatus.TESTING_REVIEW,
                  ProjectStatus.COMPLETED,
                ],
              },
            },
            { visibility: { not: 'RESTRICTED' } },
          ],
        };

        where.AND = [
          ...(Array.isArray(where.AND) ? where.AND : []),
          { OR: [visibilityWhere, deptSummaryWhere] },
        ];
      } else if (Object.keys(visibilityWhere).length > 0) {
        where.AND = [...(Array.isArray(where.AND) ? where.AND : []), visibilityWhere];
      }
    } else if (Object.keys(visibilityWhere).length > 0) {
      where.AND = [...(Array.isArray(where.AND) ? where.AND : []), visibilityWhere];
    }

    const projects = await this.prisma.project.findMany({
      where,
      include: {
        owningDepartment: { select: DEPT_MINI_SELECT },
        projectManager: { select: USER_MINI_SELECT },
        sponsor: { select: USER_MINI_SELECT },
        participatingDepartments: {
          include: { department: { select: DEPT_MINI_SELECT } },
        },
        members: {
          where: { userId: actor.userId },
          select: { id: true },
        },
        teams: {
          where: {
            OR: [
              { headId: actor.userId },
              { members: { some: { userId: actor.userId, isActive: true } } },
            ],
          },
          select: { id: true },
        },
        _count: {
          select: {
            teams: true,
            milestones: true,
            documents: true,
            tasks: true,
          },
        },
        tasks: {
          where: { isActive: true },
          select: { status: true },
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });

    const isFinanceOrAdmin =
      this.workAccess.isAdmin(actor.role) ||
      actor.role === 'FINANCE_MANAGER' ||
      actor.role === 'FINANCE_EXECUTIVE';
    const headedDeptIdsForFinance = isFinanceOrAdmin
      ? []
      : await this.workAccess.getHeadedDepartmentIds(actor.userId);

    return projects.map((p) => {
      const isAssigned =
        isFinanceOrAdmin ||
        actor.role === 'HR_MANAGER' ||
        p.projectManagerId === actor.userId ||
        p.sponsorId === actor.userId ||
        (p.owningDepartmentId ? headedDeptIdsForFinance.includes(p.owningDepartmentId) : false) ||
        (p.members?.length ?? 0) > 0 ||
        (p.teams?.length ?? 0) > 0;

      if (!isAssigned) {
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          description: null,
          clientName: null,
          owningDepartmentId: p.owningDepartmentId,
          owningDepartment: p.owningDepartment,
          projectManagerId: p.projectManagerId,
          projectManager: p.projectManager,
          sponsorId: null,
          sponsor: null,
          participatingDepartments: [],
          priority: p.priority,
          status: p.status,
          isBillableDefault: false,
          isActive: p.isActive,
          startDate: null,
          targetDate: p.targetDate,
          actualCompletionDate: null,
          budget: null,
          spentBudget: 0,
          totalTasks: 0,
          completedTasks: 0,
          taskCompletionPercent: 0,
          _count: { teams: 0, milestones: 0, documents: 0, tasks: 0 },
          isAssigned: false,
          isSummaryOnly: true,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        };
      }

      const totalTasks = p.tasks.length;
      const completedTasks = p.tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
      const canViewFinancials =
        isFinanceOrAdmin ||
        p.projectManagerId === actor.userId ||
        p.sponsorId === actor.userId ||
        (p.owningDepartmentId ? headedDeptIdsForFinance.includes(p.owningDepartmentId) : false);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        clientName: p.clientName,
        owningDepartmentId: p.owningDepartmentId,
        owningDepartment: p.owningDepartment,
        projectManagerId: p.projectManagerId,
        projectManager: p.projectManager,
        sponsorId: p.sponsorId,
        sponsor: p.sponsor,
        participatingDepartments: p.participatingDepartments.map((pd) => ({
          id: pd.id,
          departmentId: pd.departmentId,
          role: pd.role,
          department: pd.department,
        })),
        priority: p.priority,
        status: p.status,
        isBillableDefault: p.isBillableDefault,
        isActive: p.isActive,
        startDate: p.startDate,
        targetDate: p.targetDate,
        actualCompletionDate: p.actualCompletionDate,
        budget: canViewFinancials ? toNullableNumber(p.budget) : null,
        spentBudget: canViewFinancials ? toNumber(p.spentBudget) : 0,
        totalTasks,
        completedTasks,
        taskCompletionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        _count: p._count,
        isAssigned: true,
        isSummaryOnly: false,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    });
  }

  async getProjectById(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        owningDepartment: { select: { ...DEPT_MINI_SELECT, headId: true } },
        projectManager: { select: USER_MINI_SELECT },
        sponsor: { select: USER_MINI_SELECT },
        approvedBy: { select: USER_MINI_SELECT },
        participatingDepartments: {
          include: { department: { select: DEPT_MINI_SELECT } },
          orderBy: { createdAt: 'asc' },
        },
        teams: {
          include: {
            head: { select: USER_MINI_SELECT },
            _count: {
              select: {
                members: { where: { isActive: true } },
                tasks: { where: { isActive: true } },
              },
            },
          },
          orderBy: { name: 'asc' },
        },
        milestones: {
          include: {
            owner: { select: USER_MINI_SELECT },
          },
          orderBy: [{ orderIndex: 'asc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
        },
        documents: {
          include: {
            uploadedBy: { select: USER_MINI_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
        auditLogs: {
          include: {
            actor: { select: USER_MINI_SELECT },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        tasks: {
          where: { isActive: true },
          select: { id: true, status: true, estimatedHours: true, actualHours: true },
        },
      },
    });

    if (!project) {
      throw new NotFoundError('Project not found');
    }

    const actorRoles = await this.workAccess.resolveProjectActorRoles(actor, project);
    const allowedTransitions = this.getAllowedTransitionsForActor(project.status, actorRoles);
    const canManage = await this.workAccess.canManageProject(actor, project);
    const canApprove = await this.workAccess.canApproveProject(actor, project);
    const canViewFinancials =
      canManage ||
      actorRoles.has('PROJECT_SPONSOR') ||
      actor.role === 'FINANCE_MANAGER' ||
      actor.role === 'FINANCE_EXECUTIVE';

    const totalTasks = project.tasks.length;
    const completedTasks = project.tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
    const inProgressTasks = project.tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length;
    const blockedTasks = project.tasks.filter((t) => t.status === TaskStatus.BLOCKED).length;

    return {
      ...project,
      budget: canViewFinancials ? toNullableNumber(project.budget) : null,
      spentBudget: canViewFinancials ? toNumber(project.spentBudget) : 0,
      teams: project.teams.map((t) => ({
        ...t,
        weeklyCapacityHours: toNumber(t.weeklyCapacityHours, 40),
      })),
      participatingDepartments: project.participatingDepartments.map((pd) => ({
        id: pd.id,
        departmentId: pd.departmentId,
        role: pd.role,
        department: pd.department,
        createdAt: pd.createdAt,
      })),
      taskSummary: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        blockedTasks,
        completionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        estimatedHours: project.tasks.reduce((s, t) => s + toNumber(t.estimatedHours, 0), 0),
        actualHours: project.tasks.reduce((s, t) => s + toNumber(t.actualHours, 0), 0),
      },
      permissions: {
        actorRoles: Array.from(actorRoles),
        canManage,
        canApprove,
        canViewFinancials,
        allowedTransitions,
      },
    };
  }

  async createProject(dto: CreateProjectDto, actor: WorkUserContext) {
    const canCreate = await this.workAccess.canCreateProjectInDepartment(
      actor,
      dto.owningDepartmentId,
    );
    if (!canCreate) {
      throw new ForbiddenError(
        'Only an Admin, Manager, or the owning Department Head can create a project in this department',
      );
    }

    const conflict = await this.prisma.project.findUnique({
      where: { code: dto.code },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictError(`A project with code "${dto.code}" already exists`);
    }

    await this.validateActiveDepartment(dto.owningDepartmentId, 'Owning department');

    if (dto.projectManagerId) {
      await this.validateActiveUser(dto.projectManagerId, 'Project manager');
    }
    if (dto.sponsorId) {
      await this.validateActiveUser(dto.sponsorId, 'Project sponsor');
    }

    const participatingList = (dto.participatingDepartments ?? []).filter(
      (p) => p.departmentId !== dto.owningDepartmentId,
    );
    for (const part of participatingList) {
      await this.validateActiveDepartment(part.departmentId, 'Participating department');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const proj = await tx.project.create({
        data: {
          code: dto.code,
          name: dto.name,
          description: dto.description ?? null,
          clientName: dto.clientName ?? null,
          owningDepartmentId: dto.owningDepartmentId,
          projectManagerId: dto.projectManagerId ?? null,
          sponsorId: dto.sponsorId ?? null,
          startDate: toUtcDate(dto.startDate),
          endDate: toUtcDate(dto.targetDate),
          targetDate: toUtcDate(dto.targetDate),
          priority: dto.priority,
          status: ProjectStatus.DRAFT,
          budget: dto.budget ?? null,
          isBillableDefault: dto.isBillableDefault,
          isActive: true,
        },
        include: {
          owningDepartment: { select: DEPT_MINI_SELECT },
          projectManager: { select: USER_MINI_SELECT },
          sponsor: { select: USER_MINI_SELECT },
        },
      });

      if (participatingList.length > 0) {
        await tx.projectDepartment.createMany({
          data: participatingList.map((p) => ({
            projectId: proj.id,
            departmentId: p.departmentId,
            role: p.role,
          })),
          skipDuplicates: true,
        });
      }

      if (dto.projectManagerId) {
        await tx.projectMember.upsert({
          where: {
            projectId_userId: { projectId: proj.id, userId: dto.projectManagerId },
          },
          update: { role: 'PROJECT_MANAGER' },
          create: {
            projectId: proj.id,
            userId: dto.projectManagerId,
            role: 'PROJECT_MANAGER',
          },
        });
      }

      await tx.projectAuditLog.create({
        data: {
          projectId: proj.id,
          actorId: actor.userId,
          action: 'PROJECT_CREATED',
          toStatus: ProjectStatus.DRAFT,
          reason: 'Project created in Draft status',
        },
      });

      return proj;
    });

    return {
      ...created,
      budget: toNullableNumber(created.budget),
      spentBudget: toNumber(created.spentBudget),
    };
  }

  async updateProject(projectId: string, dto: UpdateProjectDto, actor: WorkUserContext) {
    const existing = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, existing);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can edit this project');
    }

    if (dto.owningDepartmentId && dto.owningDepartmentId !== existing.owningDepartmentId) {
      await this.validateActiveDepartment(dto.owningDepartmentId, 'Owning department');
    }
    if (dto.projectManagerId) {
      await this.validateActiveUser(dto.projectManagerId, 'Project manager');
    }
    if (dto.sponsorId) {
      await this.validateActiveUser(dto.sponsorId, 'Project sponsor');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.project.update({
        where: { id: projectId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.clientName !== undefined ? { clientName: dto.clientName } : {}),
          ...(dto.owningDepartmentId !== undefined ? { owningDepartmentId: dto.owningDepartmentId } : {}),
          ...(dto.projectManagerId !== undefined ? { projectManagerId: dto.projectManagerId } : {}),
          ...(dto.sponsorId !== undefined ? { sponsorId: dto.sponsorId } : {}),
          ...(dto.startDate !== undefined ? { startDate: toUtcDate(dto.startDate) } : {}),
          ...(dto.targetDate !== undefined
            ? { targetDate: toUtcDate(dto.targetDate), endDate: toUtcDate(dto.targetDate) }
            : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
          ...(dto.spentBudget !== undefined ? { spentBudget: dto.spentBudget } : {}),
          ...(dto.isBillableDefault !== undefined ? { isBillableDefault: dto.isBillableDefault } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          owningDepartment: { select: DEPT_MINI_SELECT },
          projectManager: { select: USER_MINI_SELECT },
          sponsor: { select: USER_MINI_SELECT },
        },
      });

      if (dto.projectManagerId) {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId: dto.projectManagerId } },
          update: { role: 'PROJECT_MANAGER' },
          create: { projectId, userId: dto.projectManagerId, role: 'PROJECT_MANAGER' },
        });
      }

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'PROJECT_UPDATED',
          metadataJson: { updatedFields: Object.keys(dto) },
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

  async assignProjectManager(
    projectId: string,
    dto: AssignProjectManagerBodyDto,
    actor: WorkUserContext,
  ) {
    const project = await this.ensureProjectExists(projectId);
    const isAdmin = this.workAccess.isAdmin(actor.role);
    const isDeptHead = project.owningDepartmentId
      ? await this.workAccess.isDepartmentHead(actor.userId, project.owningDepartmentId)
      : false;

    if (!isAdmin && !isDeptHead) {
      throw new ForbiddenError('Only the owning Department Head or Admin can assign a project manager');
    }

    const manager = await this.validateActiveUser(dto.projectManagerId, 'Project manager');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.project.update({
        where: { id: projectId },
        data: { projectManagerId: dto.projectManagerId },
        include: { projectManager: { select: USER_MINI_SELECT } },
      });

      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: dto.projectManagerId } },
        update: { role: 'PROJECT_MANAGER' },
        create: { projectId, userId: dto.projectManagerId, role: 'PROJECT_MANAGER' },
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

    return {
      ...updated,
      budget: toNullableNumber(updated.budget),
      spentBudget: toNumber(updated.spentBudget),
    };
  }

  async transitionProject(
    projectId: string,
    dto: TransitionProjectDto,
    actor: WorkUserContext,
  ) {
    const project = await this.ensureProjectExists(projectId);
    const actorRoles = await this.workAccess.resolveProjectActorRoles(actor, project);

    this.workflowEngine.validateProjectTransition({
      fromStatus: project.status,
      toStatus: dto.toStatus,
      actorRoles,
      reason: dto.reason,
    });

    if (dto.toStatus === ProjectStatus.COMPLETED && !dto.forceCompleteWithOpenWork) {
      const [openTasks, openMilestones] = await Promise.all([
        this.prisma.projectTask.count({
          where: {
            projectId,
            isActive: true,
            status: { notIn: [TaskStatus.APPROVED, TaskStatus.CANCELLED] },
          },
        }),
        this.prisma.projectMilestone.count({
          where: {
            projectId,
            status: { notIn: [MilestoneStatus.COMPLETED, MilestoneStatus.CANCELLED] },
          },
        }),
      ]);

      if (openTasks > 0 || openMilestones > 0) {
        throw new BadRequestError(
          `Cannot complete project with ${openTasks} open task(s) and ${openMilestones} incomplete milestone(s). Complete them first or confirm completion override.`,
        );
      }
    }

    const now = new Date();
    const updateData: Prisma.ProjectUpdateInput = {
      status: dto.toStatus,
    };

    if (
      project.status === ProjectStatus.PENDING_APPROVAL &&
      dto.toStatus === ProjectStatus.ACTIVE
    ) {
      updateData.approvedBy = { connect: { id: actor.userId } };
      updateData.approvedAt = now;
      updateData.rejectionReason = null;
      updateData.rejectedAt = null;
    }

    if (dto.toStatus === ProjectStatus.REJECTED) {
      updateData.rejectionReason = dto.reason!.trim();
      updateData.rejectedAt = now;
    }

    if (dto.toStatus === ProjectStatus.CANCELLED) {
      updateData.cancellationReason = dto.reason!.trim();
      updateData.cancelledAt = now;
      updateData.isActive = false;
    }

    if (dto.toStatus === ProjectStatus.COMPLETED) {
      updateData.actualCompletionDate = now;
    }

    if (dto.toStatus === ProjectStatus.ARCHIVED) {
      updateData.isActive = false;
    }

    const actionMap: Partial<Record<ProjectStatus, string>> = {
      [ProjectStatus.ACTIVE]:
        project.status === ProjectStatus.PENDING_APPROVAL ? 'PROJECT_APPROVED' : 'STATUS_CHANGED',
      [ProjectStatus.REJECTED]: 'PROJECT_REJECTED',
      [ProjectStatus.CANCELLED]: 'PROJECT_CANCELLED',
      [ProjectStatus.COMPLETED]: 'PROJECT_COMPLETED',
      [ProjectStatus.ARCHIVED]: 'PROJECT_ARCHIVED',
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.project.update({
        where: { id: projectId },
        data: updateData,
        include: {
          owningDepartment: { select: DEPT_MINI_SELECT },
          projectManager: { select: USER_MINI_SELECT },
          sponsor: { select: USER_MINI_SELECT },
          approvedBy: { select: USER_MINI_SELECT },
        },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: actionMap[dto.toStatus] ?? 'STATUS_CHANGED',
          fromStatus: project.status,
          toStatus: dto.toStatus,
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

  // ─── Participating Departments ─────────────────────────────────────────────

  async addParticipatingDepartment(
    projectId: string,
    dto: UpsertParticipatingDepartmentDto,
    actor: WorkUserContext,
  ) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can manage participating departments');
    }

    if (project.owningDepartmentId === dto.departmentId) {
      throw new BadRequestError('Owning department cannot be added as a participating department');
    }

    const dept = await this.validateActiveDepartment(dto.departmentId, 'Participating department');

    return this.prisma.$transaction(async (tx) => {
      const link = await tx.projectDepartment.upsert({
        where: {
          projectId_departmentId: { projectId, departmentId: dto.departmentId },
        },
        update: { role: dto.role },
        create: {
          projectId,
          departmentId: dto.departmentId,
          role: dto.role,
        },
        include: { department: { select: DEPT_MINI_SELECT } },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'PARTICIPATING_DEPT_UPSERTED',
          reason: `Linked ${dept.name} (${dto.role})`,
          metadataJson: { departmentId: dto.departmentId, role: dto.role },
        },
      });

      return link;
    });
  }

  async removeParticipatingDepartment(
    projectId: string,
    departmentId: string,
    actor: WorkUserContext,
  ) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can manage participating departments');
    }

    const existing = await this.prisma.projectDepartment.findUnique({
      where: { projectId_departmentId: { projectId, departmentId } },
      include: { department: { select: { name: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Participating department link not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.projectDepartment.delete({
        where: { projectId_departmentId: { projectId, departmentId } },
      });
      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'PARTICIPATING_DEPT_REMOVED',
          reason: `Removed ${existing.department.name}`,
          metadataJson: { departmentId },
        },
      });
    });

    return { removed: true, departmentId };
  }

  // ─── Milestones ────────────────────────────────────────────────────────────

  async listMilestones(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectMilestone.findMany({
      where: { projectId },
      include: { owner: { select: USER_MINI_SELECT } },
      orderBy: [{ orderIndex: 'asc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createMilestone(projectId: string, dto: CreateMilestoneDto, actor: WorkUserContext) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can manage milestones');
    }

    if (dto.ownerId) {
      await this.validateActiveUser(dto.ownerId, 'Milestone owner');
    }

    return this.prisma.$transaction(async (tx) => {
      const milestone = await tx.projectMilestone.create({
        data: {
          projectId,
          title: dto.title,
          description: dto.description ?? null,
          dueDate: toUtcDate(dto.dueDate),
          status: dto.status,
          completedAt: dto.status === MilestoneStatus.COMPLETED ? new Date() : null,
          ownerId: dto.ownerId ?? null,
          orderIndex: dto.orderIndex,
        },
        include: { owner: { select: USER_MINI_SELECT } },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'MILESTONE_CREATED',
          reason: `Milestone "${dto.title}" added`,
          metadataJson: { milestoneId: milestone.id },
        },
      });

      return milestone;
    });
  }

  async updateMilestone(
    projectId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
    actor: WorkUserContext,
  ) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can manage milestones');
    }

    const existing = await this.prisma.projectMilestone.findUnique({
      where: { id: milestoneId },
    });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project milestone not found');
    }

    if (dto.ownerId) {
      await this.validateActiveUser(dto.ownerId, 'Milestone owner');
    }

    const completedAtUpdate =
      dto.status !== undefined
        ? dto.status === MilestoneStatus.COMPLETED
          ? existing.completedAt ?? new Date()
          : null
        : undefined;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.projectMilestone.update({
        where: { id: milestoneId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.dueDate !== undefined ? { dueDate: toUtcDate(dto.dueDate) } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(completedAtUpdate !== undefined ? { completedAt: completedAtUpdate } : {}),
          ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
          ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
        },
        include: { owner: { select: USER_MINI_SELECT } },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'MILESTONE_UPDATED',
          reason: `Milestone "${updated.title}" updated`,
          metadataJson: { milestoneId, status: updated.status },
        },
      });

      return updated;
    });
  }

  async deleteMilestone(projectId: string, milestoneId: string, actor: WorkUserContext) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError('Only the Project Manager, owning Department Head, or Admin can manage milestones');
    }

    const existing = await this.prisma.projectMilestone.findUnique({
      where: { id: milestoneId },
    });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project milestone not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.projectMilestone.delete({ where: { id: milestoneId } });
      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'MILESTONE_DELETED',
          reason: `Milestone "${existing.title}" removed`,
          metadataJson: { milestoneId },
        },
      });
    });

    return { deleted: true, id: milestoneId };
  }

  // ─── Documents ─────────────────────────────────────────────────────────────

  async listDocuments(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectDocument.findMany({
      where: { projectId },
      include: { uploadedBy: { select: USER_MINI_SELECT } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async uploadDocument(projectId: string, dto: UploadProjectDocumentDto, actor: WorkUserContext) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);

    if (!canManage) {
      const isProjectMember = await this.prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: actor.userId } },
        select: { id: true },
      });
      if (!isProjectMember) {
        throw new ForbiddenError('Only project members, managers, or admins can upload documents');
      }
    }

    const buffer = decodeBase64Content(dto.contentBase64);
    const stored = await this.fileStorage.saveFile({
      buffer,
      originalName: dto.fileName,
      mimeType: dto.mimeType,
      category: 'project-docs',
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const doc = await tx.projectDocument.create({
          data: {
            projectId,
            title: dto.title,
            fileName: stored.fileName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            category: dto.category ?? null,
            uploadedById: actor.userId,
          },
          include: { uploadedBy: { select: USER_MINI_SELECT } },
        });

        await tx.projectAuditLog.create({
          data: {
            projectId,
            actorId: actor.userId,
            action: 'DOCUMENT_UPLOADED',
            reason: `Uploaded "${dto.title}" (${stored.fileName})`,
            metadataJson: { documentId: doc.id },
          },
        });

        return doc;
      });
    } catch (error) {
      await this.fileStorage.deleteFile(stored.storageKey);
      throw error;
    }
  }

  async downloadDocument(projectId: string, documentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const doc = await this.prisma.projectDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc || doc.projectId !== projectId) {
      throw new NotFoundError('Project document not found');
    }

    const buffer = await this.fileStorage.readFile(doc.storageKey);
    return { doc, buffer };
  }

  async deleteDocument(projectId: string, documentId: string, actor: WorkUserContext) {
    const project = await this.ensureProjectExists(projectId);
    const doc = await this.prisma.projectDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc || doc.projectId !== projectId) {
      throw new NotFoundError('Project document not found');
    }

    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage && doc.uploadedById !== actor.userId) {
      throw new ForbiddenError('Only the uploader, Project Manager, Department Head, or Admin can delete this document');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.projectDocument.delete({ where: { id: documentId } });
      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'DOCUMENT_DELETED',
          reason: `Deleted "${doc.title}" (${doc.fileName})`,
          metadataJson: { documentId },
        },
      });
    });

    await this.fileStorage.deleteFile(doc.storageKey);
    return { deleted: true, id: documentId };
  }

  // ─── Audit Trail ───────────────────────────────────────────────────────────

  async listAuditLogs(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectAuditLog.findMany({
      where: { projectId },
      include: { actor: { select: USER_MINI_SELECT } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ─── Project Members (Unified Membership + Cross-Dept Check) ───────────────

  async listProjectMembers(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectMember.findMany({
      where: { projectId, isActive: true },
      include: {
        user: {
          select: {
            ...USER_MINI_SELECT,
            department: { select: { id: true, name: true, code: true } },
            designation: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async upsertProjectMember(
    projectId: string,
    dto: UpsertProjectMemberDto,
    actor: WorkUserContext,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: { participatingDepartments: { select: { departmentId: true } } },
    });
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can manage project members',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      select: { id: true, name: true, isActive: true, departmentId: true },
    });
    if (!user) {
      throw new NotFoundError('User not found');
    }
    if (!user.isActive) {
      throw new BadRequestError('Project member must be an active user');
    }

    if (
      project.owningDepartmentId &&
      user.departmentId &&
      user.departmentId !== project.owningDepartmentId &&
      !project.participatingDepartments.some(
        (pd) => pd.departmentId === user.departmentId,
      )
    ) {
      throw new BadRequestError(
        'Employee belongs to another department that is not participating in this project. Add the department as a participating department first.',
      );
    }

    return this.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: dto.userId } },
      update: {
        role: dto.role,
        allocationPercent: dto.allocationPercent,
        sourceDepartmentId: user.departmentId ?? null,
        isActive: true,
      },
      create: {
        projectId,
        userId: dto.userId,
        role: dto.role,
        allocationPercent: dto.allocationPercent,
        sourceDepartmentId: user.departmentId ?? null,
        isActive: true,
      },
      include: { user: { select: USER_MINI_SELECT } },
    });
  }

  async removeProjectMember(projectId: string, userId: string, actor: WorkUserContext) {
    const project = await this.ensureProjectExists(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can remove project members',
      );
    }

    await this.prisma.projectMember.updateMany({
      where: { projectId, userId },
      data: { isActive: false },
    });
    return { removed: true, userId };
  }
}
