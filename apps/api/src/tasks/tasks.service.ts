import { Injectable } from '@nestjs/common';
import {
  Prisma,
  RecurrenceFrequency,
  TaskDependencyType,
  TaskParticipantRole,
  TaskReviewDecision,
  TaskStatus,
  WorkflowScope,
} from '@prisma/client';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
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
import { TaskWorkflowRuleConfig, WorkActorRole, WorkUserContext } from '../work-access/work-access.types';
import { WorkflowEngineService } from '../work-access/workflow-engine.service';
import { computeBoardRank } from './board-rank.util';
import {
  AddDependencyDto,
  AssignTaskDto,
  CreateChecklistDto,
  CreateChecklistItemDto,
  CreateTaskCommentDto,
  CreateTaskDto,
  CreateTaskTemplateDto,
  CreateWorkLabelDto,
  DecideReviewDto,
  InstantiateTaskTemplateDto,
  ListTasksQueryDto,
  MoveTaskDto,
  RequestReviewDto,
  ToggleChecklistItemDto,
  TransitionTaskDto,
  UpdateTaskDto,
  UploadTaskAttachmentDto,
  UpsertRecurrenceDto,
  UpsertWorkflowRulesDto,
} from './dto/task.dto';

function toNumber(val: Prisma.Decimal | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  return Number(val);
}

function toNullableNumber(val: Prisma.Decimal | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  return Number(val);
}

function toUtcDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function getUtcStartOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function decodeBase64Content(input: string): Buffer {
  const cleaned = input.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleaned) {
    throw new BadRequestError('Uploaded file content cannot be empty');
  }
  return Buffer.from(cleaned, 'base64');
}

function computeNextRunAt(from: Date, frequency: RecurrenceFrequency, interval: number): Date {
  const next = new Date(from.getTime());
  if (frequency === RecurrenceFrequency.DAILY) {
    next.setUTCDate(next.getUTCDate() + interval);
  } else if (frequency === RecurrenceFrequency.WEEKLY) {
    next.setUTCDate(next.getUTCDate() + interval * 7);
  } else if (frequency === RecurrenceFrequency.BIWEEKLY) {
    next.setUTCDate(next.getUTCDate() + interval * 14);
  } else {
    next.setUTCMonth(next.getUTCMonth() + interval);
  }
  return next;
}

const USER_MINI_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
    private readonly workScope: WorkScopeService,
    private readonly workflowEngine: WorkflowEngineService,
    private readonly fileStorage: FileStorageService,
    private readonly notifications: NotificationsService,
    private readonly numbering: NumberingService,
  ) {}

  private async notifySafe(input: Parameters<NotificationsService['notify']>[0]): Promise<void> {
    try {
      await this.notifications.notify(input);
    } catch {
      // Notifications must never fail core task operations
    }
  }

  private async validateActiveUser(userId: string, label = 'User') {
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

  private async ensureTaskExists(taskId: string) {
    const task = await this.prisma.projectTask.findUnique({
      where: { id: taskId },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            owningDepartmentId: true,
            projectManagerId: true,
          },
        },
        team: {
          select: { id: true, name: true, code: true, headId: true },
        },
      },
    });
    if (!task) {
      throw new NotFoundError('Task not found');
    }
    return task;
  }

  private async recalculateParentProgress(tx: Prisma.TransactionClient, parentTaskId: string) {
    const subtasks = await tx.projectTask.findMany({
      where: { parentTaskId, isActive: true },
      select: { status: true, progressPercent: true },
    });
    if (subtasks.length === 0) return;

    const total = subtasks.reduce((sum, s) => {
      if (s.status === TaskStatus.APPROVED) return sum + 100;
      if (s.status === TaskStatus.CANCELLED) return sum + 100;
      return sum + s.progressPercent;
    }, 0);
    const avg = Math.round(total / subtasks.length);

    await tx.projectTask.update({
      where: { id: parentTaskId },
      data: { progressPercent: avg },
    });
  }

  private getAllowedTransitionsForActor(
    fromStatus: TaskStatus,
    actorRoles: Set<WorkActorRole>,
    hasReviewer: boolean,
    rules: TaskWorkflowRuleConfig[],
    isSubtask = false,
  ): TaskStatus[] {
    const candidates = Array.from(
      new Set(
        rules
          .filter((r) => r.fromStatus === fromStatus && r.isActive !== false)
          .map((r) => r.toStatus)
          .concat(
            isSubtask && !hasReviewer && fromStatus === TaskStatus.IN_PROGRESS
              ? [TaskStatus.APPROVED]
              : [],
          ),
      ),
    );

    return candidates.filter((toStatus) => {
      try {
        this.workflowEngine.validateTaskTransition({
          fromStatus,
          toStatus,
          actorRoles,
          comment: 'placeholder',
          hasReviewer,
          rules,
          isSubtask,
        });
        return true;
      } catch {
        return false;
      }
    });
  }

  async listTasks(query: ListTasksQueryDto, actor: WorkUserContext) {
    const todayStart = getUtcStartOfToday();
    const where: Prisma.ProjectTaskWhereInput = { isActive: true };

    if (query.projectId) where.projectId = query.projectId;
    if (query.teamId) where.teamId = query.teamId;
    if (query.assigneeId) where.assigneeId = query.assigneeId;
    if (query.reviewerId) where.reviewerId = query.reviewerId;
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.parentOnly) where.parentTaskId = null;
    if (query.labelId) {
      where.labels = { some: { labelId: query.labelId } };
    }
    if (query.overdueOnly) {
      where.dueDate = { lt: todayStart };
      where.status = { notIn: [TaskStatus.APPROVED, TaskStatus.CANCELLED] };
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { taskCode: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.scope === 'assigned') {
      where.assigneeId = actor.userId;
    } else if (query.scope === 'collaborating') {
      where.participants = {
        some: { userId: actor.userId, role: TaskParticipantRole.COLLABORATOR },
      };
    } else if (query.scope === 'watching') {
      where.participants = {
        some: { userId: actor.userId, role: TaskParticipantRole.WATCHER },
      };
    } else if (query.scope === 'reviewing') {
      where.reviewerId = actor.userId;
    }

    const visibilityWhere = await this.workScope.buildTaskVisibilityWhere(actor);
    if (Object.keys(visibilityWhere).length > 0) {
      where.AND = [...(Array.isArray(where.AND) ? where.AND : []), visibilityWhere];
    }

    const tasks = await this.prisma.projectTask.findMany({
      where,
      include: {
        project: { select: { id: true, code: true, name: true } },
        team: { select: { id: true, code: true, name: true } },
        assignee: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
        reporter: { select: USER_MINI_SELECT },
        parentTask: { select: { id: true, taskCode: true, name: true } },
        labels: { include: { label: true } },
        _count: {
          select: { subtasks: true, comments: true, attachments: true, dependencies: true },
        },
      },
      orderBy: [
        { boardRank: 'asc' },
        { priority: 'desc' },
        { dueDate: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return tasks.map((t) => ({
      ...t,
      estimatedHours: toNullableNumber(t.estimatedHours),
      actualHours: toNumber(t.actualHours, 0),
      labels: t.labels.map((l) => l.label),
      isOverdue:
        Boolean(t.dueDate) &&
        t.dueDate!.getTime() < todayStart.getTime() &&
        t.status !== TaskStatus.APPROVED &&
        t.status !== TaskStatus.CANCELLED,
    }));
  }

  async getTaskById(taskId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const task = await this.prisma.projectTask.findUnique({
      where: { id: taskId },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            owningDepartmentId: true,
            projectManagerId: true,
          },
        },
        team: { select: { id: true, code: true, name: true, headId: true } },
        parentTask: { select: { id: true, taskCode: true, name: true, status: true } },
        subtasks: {
          where: { isActive: true },
          include: {
            assignee: { select: USER_MINI_SELECT },
            reviewer: { select: USER_MINI_SELECT },
          },
          orderBy: { createdAt: 'asc' },
        },
        assignee: { select: USER_MINI_SELECT },
        reporter: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
        participants: {
          include: { user: { select: USER_MINI_SELECT } },
          orderBy: { createdAt: 'asc' },
        },
        labels: { include: { label: true } },
        dependencies: {
          include: {
            dependsOnTask: {
              select: { id: true, taskCode: true, name: true, status: true, priority: true },
            },
          },
        },
        dependents: {
          include: {
            task: {
              select: { id: true, taskCode: true, name: true, status: true, priority: true },
            },
          },
        },
        templateRecurrenceRule: true,
        comments: {
          include: { author: { select: USER_MINI_SELECT } },
          orderBy: { createdAt: 'asc' },
        },
        attachments: {
          include: { uploadedBy: { select: USER_MINI_SELECT } },
          orderBy: { createdAt: 'desc' },
        },
        auditLogs: {
          include: { actor: { select: USER_MINI_SELECT } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        statusHistory: {
          include: { actor: { select: USER_MINI_SELECT } },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        reviews: {
          include: {
            submittedBy: { select: USER_MINI_SELECT },
            reviewer: { select: USER_MINI_SELECT },
            decidedBy: { select: USER_MINI_SELECT },
          },
          orderBy: { roundNumber: 'desc' },
        },
        checklists: {
          include: {
            items: {
              include: { completedBy: { select: USER_MINI_SELECT } },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const actorRoles = await this.workAccess.resolveTaskActorRoles(actor, taskId);
    const rules = await this.workflowEngine.getEffectiveTaskRules(
      task.projectId,
      task.project.owningDepartmentId,
    );
    const allowedTransitions = this.getAllowedTransitionsForActor(
      task.status,
      actorRoles,
      Boolean(task.reviewerId),
      rules,
      Boolean(task.parentTaskId),
    );
    const canAssign = this.workAccess.canAssignTasks(actor, task.team, task.project);

    return {
      ...task,
      estimatedHours: toNullableNumber(task.estimatedHours),
      actualHours: toNumber(task.actualHours, 0),
      subtasks: task.subtasks.map((s) => ({
        ...s,
        estimatedHours: toNullableNumber(s.estimatedHours),
        actualHours: toNumber(s.actualHours, 0),
      })),
      labels: task.labels.map((l) => l.label),
      collaborators: task.participants
        .filter((p) => p.role === TaskParticipantRole.COLLABORATOR)
        .map((p) => p.user),
      watchers: task.participants
        .filter((p) => p.role === TaskParticipantRole.WATCHER)
        .map((p) => p.user),
      permissions: {
        actorRoles: Array.from(actorRoles),
        canAssign,
        canEdit:
          canAssign ||
          actorRoles.has('DEPT_HEAD') ||
          actorRoles.has('ASSIGNEE') ||
          actorRoles.has('COLLABORATOR'),
        canReview:
          actorRoles.has('REVIEWER') ||
          actorRoles.has('TEAM_HEAD') ||
          actorRoles.has('PROJECT_MANAGER') ||
          actorRoles.has('ADMIN'),
        allowedTransitions,
      },
    };
  }

  async createTask(dto: CreateTaskDto, actor: WorkUserContext) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: {
        id: true,
        code: true,
        owningDepartmentId: true,
        projectManagerId: true,
      },
    });
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    let team: { id: string; projectId: string; headId: string | null } | null = null;
    if (dto.teamId) {
      team = await this.prisma.projectTeam.findUnique({
        where: { id: dto.teamId },
        select: { id: true, projectId: true, headId: true },
      });
      if (!team || team.projectId !== dto.projectId) {
        throw new BadRequestError('Selected team does not belong to this project');
      }
    }

    const canManageProject = await this.workAccess.canManageProject(actor, project);
    const canAssign = this.workAccess.canAssignTasks(actor, team, project);

    let parentTask: {
      id: string;
      projectId: string;
      teamId: string | null;
      parentTaskId: string | null;
      assigneeId: string | null;
      team?: { allowMemberSubtaskDelegation: boolean } | null;
      participants?: Array<{ userId: string }>;
    } | null = null;

    if (dto.parentTaskId) {
      parentTask = await this.prisma.projectTask.findUnique({
        where: { id: dto.parentTaskId },
        select: {
          id: true,
          projectId: true,
          teamId: true,
          parentTaskId: true,
          assigneeId: true,
          team: {
            select: { allowMemberSubtaskDelegation: true },
          },
          participants: {
            where: { userId: actor.userId, role: TaskParticipantRole.COLLABORATOR },
            select: { userId: true },
          },
        },
      });
      if (!parentTask || parentTask.projectId !== dto.projectId) {
        throw new BadRequestError('Parent task does not belong to this project');
      }

      const isParentExecutor =
        parentTask.assigneeId === actor.userId ||
        (parentTask.participants?.length ?? 0) > 0;

      if (!canManageProject && !canAssign && !isParentExecutor) {
        throw new ForbiddenError(
          'Only the parent task assignee, collaborator, Team Head, Project Manager, or Admin can create subtasks',
        );
      }

      // Enforce max depth of 3 levels
      let depth = 1;
      let cursorId: string | null = parentTask.parentTaskId;
      while (cursorId) {
        depth += 1;
        if (depth >= 3) {
          throw new BadRequestError('Subtask nesting cannot exceed 3 levels');
        }
        const ancestor = await this.prisma.projectTask.findUnique({
          where: { id: cursorId },
          select: { parentTaskId: true },
        });
        cursorId = ancestor?.parentTaskId ?? null;
      }
    } else if (!canManageProject && !canAssign) {
      throw new ForbiddenError(
        'Only the Team Head, Project Manager, Department Head, or Admin can create tasks',
      );
    }

    let effectiveTeamId = dto.teamId ?? null;
    let effectiveAssigneeId = dto.assigneeId ?? null;

    if (parentTask) {
      effectiveTeamId = parentTask.teamId ?? effectiveTeamId;
      if (!canManageProject && !canAssign) {
        if (dto.assigneeId && dto.assigneeId !== actor.userId) {
          const delegationAllowed = parentTask.team?.allowMemberSubtaskDelegation ?? false;
          if (!delegationAllowed) {
            throw new ForbiddenError(
              'Only the Team Leader or Project Manager can assign subtasks to other team members',
            );
          }
          if (effectiveTeamId) {
            const targetInTeam = await this.prisma.projectTeamMember.findUnique({
              where: { teamId_userId: { teamId: effectiveTeamId, userId: dto.assigneeId } },
              select: { isActive: true },
            });
            if (!targetInTeam || !targetInTeam.isActive) {
              throw new BadRequestError(
                'Subtask assignee must be an active member of the parent task team',
              );
            }
          }
          effectiveAssigneeId = dto.assigneeId;
        } else {
          effectiveAssigneeId = actor.userId;
        }
      }
    }

    if (
      dto.reviewerId &&
      effectiveAssigneeId &&
      dto.reviewerId === effectiveAssigneeId
    ) {
      throw new BadRequestError('Task assignee cannot be assigned as their own reviewer');
    }

    if (effectiveAssigneeId) await this.validateActiveUser(effectiveAssigneeId, 'Assignee');
    if (dto.reviewerId) await this.validateActiveUser(dto.reviewerId, 'Reviewer');

    const created = await this.prisma.$transaction(async (tx) => {
      const generatedTaskCode =
        dto.taskCode ??
        (await this.numbering.next(`TASK_${project.code}`, tx, {
          prefix: `${project.code}-T`,
          padding: 4,
        }));

      const task = await tx.projectTask.create({
        data: {
          projectId: dto.projectId,
          teamId: effectiveTeamId,
          parentTaskId: dto.parentTaskId ?? null,
          taskCode: generatedTaskCode,
          name: dto.name,
          description: dto.description ?? null,
          acceptanceCriteria: dto.acceptanceCriteria ?? null,
          assigneeId: effectiveAssigneeId,
          reporterId: actor.userId,
          reviewerId: dto.reviewerId ?? null,
          priority: dto.priority,
          status: dto.status,
          startDate: toUtcDate(dto.startDate),
          dueDate: toUtcDate(dto.dueDate),
          estimatedHours: dto.estimatedHours ?? null,
          isBillable: dto.isBillable,
          isActive: true,
        },
        include: {
          project: { select: { id: true, code: true, name: true } },
          team: { select: { id: true, code: true, name: true } },
          assignee: { select: USER_MINI_SELECT },
          reviewer: { select: USER_MINI_SELECT },
        },
      });

      const participantsData: Array<{
        taskId: string;
        userId: string;
        role: TaskParticipantRole;
        addedById: string;
      }> = [];
      for (const uid of new Set(dto.collaboratorIds)) {
        participantsData.push({
          taskId: task.id,
          userId: uid,
          role: TaskParticipantRole.COLLABORATOR,
          addedById: actor.userId,
        });
      }
      for (const uid of new Set(dto.watcherIds)) {
        participantsData.push({
          taskId: task.id,
          userId: uid,
          role: TaskParticipantRole.WATCHER,
          addedById: actor.userId,
        });
      }
      if (participantsData.length > 0) {
        await tx.taskParticipant.createMany({ data: participantsData, skipDuplicates: true });
      }

      if (dto.labelIds.length > 0) {
        await tx.taskLabel.createMany({
          data: Array.from(new Set(dto.labelIds)).map((labelId) => ({
            taskId: task.id,
            labelId,
          })),
          skipDuplicates: true,
        });
      }

      await tx.taskAuditLog.create({
        data: {
          taskId: task.id,
          actorId: actor.userId,
          action: 'TASK_CREATED',
          toValueJson: {
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId,
          },
        },
      });

      await tx.taskStatusHistory.create({
        data: {
          taskId: task.id,
          fromStatus: null,
          toStatus: task.status,
          actorId: actor.userId,
        },
      });

      if (dto.parentTaskId) {
        await this.recalculateParentProgress(tx, dto.parentTaskId);
      }

      return task;
    });

    if (created.assigneeId && created.assigneeId !== actor.userId) {
      await this.notifySafe({
        userIds: [created.assigneeId],
        type: 'TASK_ASSIGNED',
        title: `New task assigned: ${created.taskCode ?? created.name}`,
        body: `You were assigned "${created.name}".`,
        entityType: 'PROJECT_TASK',
        entityId: created.id,
      });
    }

    return {
      ...created,
      estimatedHours: toNullableNumber(created.estimatedHours),
      actualHours: toNumber(created.actualHours, 0),
    };
  }

  async updateTask(taskId: string, dto: UpdateTaskDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const actorRoles = await this.workAccess.resolveTaskActorRoles(actor, taskId);
    const isGovernance =
      actorRoles.has('ADMIN') ||
      actorRoles.has('DEPT_HEAD') ||
      actorRoles.has('PROJECT_MANAGER') ||
      actorRoles.has('TEAM_HEAD');
    const isExecutor = actorRoles.has('ASSIGNEE') || actorRoles.has('COLLABORATOR');

    if (!isGovernance && !isExecutor) {
      throw new ForbiddenError('You do not have permission to update this task');
    }

    if (dto.teamId) {
      const team = await this.prisma.projectTeam.findUnique({
        where: { id: dto.teamId },
        select: { projectId: true },
      });
      if (!team || team.projectId !== task.projectId) {
        throw new BadRequestError('Selected team does not belong to this project');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          ...(dto.teamId !== undefined ? { teamId: dto.teamId } : {}),
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.acceptanceCriteria !== undefined
            ? { acceptanceCriteria: dto.acceptanceCriteria }
            : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.startDate !== undefined ? { startDate: toUtcDate(dto.startDate) } : {}),
          ...(dto.dueDate !== undefined ? { dueDate: toUtcDate(dto.dueDate) } : {}),
          ...(dto.estimatedHours !== undefined ? { estimatedHours: dto.estimatedHours } : {}),
          ...(dto.actualHours !== undefined ? { actualHours: dto.actualHours } : {}),
          ...(dto.progressPercent !== undefined ? { progressPercent: dto.progressPercent } : {}),
          ...(dto.isBillable !== undefined ? { isBillable: dto.isBillable } : {}),
        },
      });

      if (dto.labelIds !== undefined) {
        await tx.taskLabel.deleteMany({ where: { taskId } });
        if (dto.labelIds.length > 0) {
          await tx.taskLabel.createMany({
            data: Array.from(new Set(dto.labelIds)).map((labelId) => ({
              taskId,
              labelId,
            })),
            skipDuplicates: true,
          });
        }
      }

      await tx.taskAuditLog.create({
        data: {
          taskId,
          actorId: actor.userId,
          action: 'TASK_UPDATED',
          toValueJson: { updatedFields: Object.keys(dto) },
        },
      });

      if (task.parentTaskId) {
        await this.recalculateParentProgress(tx, task.parentTaskId);
      }

      return saved;
    });

    return {
      ...updated,
      estimatedHours: toNullableNumber(updated.estimatedHours),
      actualHours: toNumber(updated.actualHours, 0),
    };
  }

  async assignTask(taskId: string, dto: AssignTaskDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const canAssign =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      (await this.workAccess.canManageProject(actor, task.project));

    if (!canAssign) {
      throw new ForbiddenError('Only the Team Head, Project Manager, Department Head, or Admin can assign tasks');
    }

    const nextAssigneeId = dto.assigneeId !== undefined ? dto.assigneeId : task.assigneeId;
    const nextReviewerId = dto.reviewerId !== undefined ? dto.reviewerId : task.reviewerId;
    if (nextAssigneeId && nextReviewerId && nextAssigneeId === nextReviewerId) {
      throw new BadRequestError('Task assignee cannot be assigned as their own reviewer');
    }

    if (dto.assigneeId) await this.validateActiveUser(dto.assigneeId, 'Assignee');
    if (dto.reviewerId) await this.validateActiveUser(dto.reviewerId, 'Reviewer');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
          ...(dto.reviewerId !== undefined ? { reviewerId: dto.reviewerId } : {}),
        },
        include: {
          assignee: { select: USER_MINI_SELECT },
          reviewer: { select: USER_MINI_SELECT },
        },
      });

      if (dto.collaboratorIds !== undefined) {
        await tx.taskParticipant.deleteMany({
          where: { taskId, role: TaskParticipantRole.COLLABORATOR },
        });
        if (dto.collaboratorIds.length > 0) {
          await tx.taskParticipant.createMany({
            data: Array.from(new Set(dto.collaboratorIds)).map((userId) => ({
              taskId,
              userId,
              role: TaskParticipantRole.COLLABORATOR,
              addedById: actor.userId,
            })),
            skipDuplicates: true,
          });
        }
      }

      if (dto.watcherIds !== undefined) {
        await tx.taskParticipant.deleteMany({
          where: { taskId, role: TaskParticipantRole.WATCHER },
        });
        if (dto.watcherIds.length > 0) {
          await tx.taskParticipant.createMany({
            data: Array.from(new Set(dto.watcherIds)).map((userId) => ({
              taskId,
              userId,
              role: TaskParticipantRole.WATCHER,
              addedById: actor.userId,
            })),
            skipDuplicates: true,
          });
        }
      }

      await tx.taskAuditLog.create({
        data: {
          taskId,
          actorId: actor.userId,
          action: task.assigneeId && dto.assigneeId !== task.assigneeId ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED',
          fromValueJson: { assigneeId: task.assigneeId, reviewerId: task.reviewerId },
          toValueJson: { assigneeId: saved.assigneeId, reviewerId: saved.reviewerId },
          comment: dto.comment ?? null,
        },
      });

      return saved;
    });

    return {
      ...updated,
      estimatedHours: toNullableNumber(updated.estimatedHours),
      actualHours: toNumber(updated.actualHours, 0),
    };
  }

  async transitionTask(taskId: string, dto: TransitionTaskDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const actorRoles = await this.workAccess.resolveTaskActorRoles(actor, taskId);
    const rules = await this.workflowEngine.getEffectiveTaskRules(
      task.projectId,
      task.project.owningDepartmentId,
    );

    this.workflowEngine.validateTaskTransition({
      fromStatus: task.status,
      toStatus: dto.toStatus,
      actorRoles,
      comment: dto.comment,
      hasReviewer: Boolean(task.reviewerId),
      rules,
      isSubtask: Boolean(task.parentTaskId),
      isOverride: dto.isOverride,
    });

    if (dto.toStatus === TaskStatus.IN_REVIEW && !dto.isOverride) {
      const openSubtasks = await this.prisma.projectTask.count({
        where: {
          parentTaskId: taskId,
          isActive: true,
          status: { notIn: [TaskStatus.APPROVED, TaskStatus.CANCELLED] },
        },
      });
      if (openSubtasks > 0) {
        throw new BadRequestError(
          'Complete or cancel all subtasks before submitting this task for review',
        );
      }
    }

    if (dto.toStatus === TaskStatus.IN_PROGRESS && !dto.isOverride) {
      const blockingStartDeps = await this.prisma.taskDependency.findMany({
        where: {
          taskId,
          type: TaskDependencyType.BLOCKS,
          dependsOnTask: { status: { not: TaskStatus.APPROVED } },
        },
        include: {
          dependsOnTask: { select: { taskCode: true, name: true, status: true } },
        },
      });

      if (blockingStartDeps.length > 0) {
        const list = blockingStartDeps
          .map((d) => `${d.dependsOnTask.taskCode ?? d.dependsOnTask.name} (${d.dependsOnTask.status})`)
          .join(', ');
        throw new BadRequestError(`Cannot start task while blocked by: ${list}`);
      }
    }

    if (dto.toStatus === TaskStatus.APPROVED) {
      const blockingDeps = await this.prisma.taskDependency.findMany({
        where: {
          taskId,
          type: TaskDependencyType.BLOCKS,
          dependsOnTask: { status: { not: TaskStatus.APPROVED } },
        },
        include: {
          dependsOnTask: { select: { taskCode: true, name: true, status: true } },
        },
      });

      if (blockingDeps.length > 0) {
        const list = blockingDeps
          .map((d) => `${d.dependsOnTask.taskCode ?? d.dependsOnTask.name} (${d.dependsOnTask.status})`)
          .join(', ');
        throw new BadRequestError(`Cannot approve task while blocked by: ${list}`);
      }
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: dto.toStatus,
          version: { increment: 1 },
          ...(dto.toStatus === TaskStatus.IN_REVIEW ? { submittedAt: now } : {}),
          ...(dto.toStatus === TaskStatus.APPROVED
            ? {
                completedAt: now,
                approvedAt: now,
                approvedById: actor.userId,
                progressPercent: 100,
              }
            : { completedAt: null, approvedAt: null, approvedById: null }),
          ...(dto.toStatus === TaskStatus.BLOCKED
            ? { blockedReason: dto.comment?.trim() || null }
            : {}),
          ...(dto.toStatus === TaskStatus.CANCELLED
            ? { cancellationReason: dto.comment?.trim() || null }
            : {}),
        },
      });

      await tx.taskStatusHistory.create({
        data: {
          taskId,
          fromStatus: task.status,
          toStatus: dto.toStatus,
          actorId: actor.userId,
          reason: dto.comment?.trim() || null,
          isOverride: Boolean(dto.isOverride),
        },
      });

      if (dto.toStatus === TaskStatus.IN_REVIEW) {
        const roundCount = await tx.taskReview.count({ where: { taskId } });
        await tx.taskReview.create({
          data: {
            taskId,
            roundNumber: roundCount + 1,
            submittedById: actor.userId,
            submittedAt: now,
            submissionNote: dto.comment?.trim() || null,
            reviewerId: task.reviewerId ?? null,
            decision: TaskReviewDecision.PENDING,
          },
        });
      } else if (
        task.status === TaskStatus.IN_REVIEW &&
        (dto.toStatus === TaskStatus.APPROVED ||
          dto.toStatus === TaskStatus.CHANGES_REQUESTED ||
          dto.toStatus === TaskStatus.CANCELLED)
      ) {
        const pendingReview = await tx.taskReview.findFirst({
          where: { taskId, decision: TaskReviewDecision.PENDING },
          orderBy: { roundNumber: 'desc' },
          select: { id: true },
        });
        if (pendingReview) {
          await tx.taskReview.update({
            where: { id: pendingReview.id },
            data: {
              decision:
                dto.toStatus === TaskStatus.APPROVED
                  ? TaskReviewDecision.APPROVED
                  : dto.toStatus === TaskStatus.CHANGES_REQUESTED
                    ? TaskReviewDecision.CHANGES_REQUESTED
                    : TaskReviewDecision.REJECTED,
              feedback: dto.comment?.trim() || null,
              decidedById: actor.userId,
              decidedAt: now,
            },
          });
        }
      }

      await tx.taskAuditLog.create({
        data: {
          taskId,
          actorId: actor.userId,
          action: dto.isOverride ? 'STATUS_OVERRIDE' : 'STATUS_CHANGED',
          fromValueJson: { status: task.status },
          toValueJson: { status: dto.toStatus, ...(dto.isOverride ? { isOverride: true } : {}) },
          comment: dto.comment?.trim() || null,
        },
      });

      if (task.parentTaskId) {
        await this.recalculateParentProgress(tx, task.parentTaskId);
      }

      return saved;
    });

    if (dto.toStatus === TaskStatus.IN_REVIEW) {
      const notifyTarget = task.reviewerId ?? task.team?.headId ?? task.project.projectManagerId;
      if (notifyTarget && notifyTarget !== actor.userId) {
        await this.notifySafe({
          userIds: [notifyTarget],
          type: 'TASK_SUBMITTED_FOR_REVIEW',
          title: `Review requested: ${task.taskCode ?? task.name}`,
          body: `${task.name} was submitted for review.`,
          entityType: 'PROJECT_TASK',
          entityId: task.id,
        });
      }
    } else if (
      (dto.toStatus === TaskStatus.APPROVED || dto.toStatus === TaskStatus.CHANGES_REQUESTED) &&
      task.assigneeId &&
      task.assigneeId !== actor.userId
    ) {
      await this.notifySafe({
        userIds: [task.assigneeId],
        type: dto.toStatus === TaskStatus.APPROVED ? 'TASK_APPROVED' : 'TASK_CHANGES_REQUESTED',
        title:
          dto.toStatus === TaskStatus.APPROVED
            ? `Task approved: ${task.taskCode ?? task.name}`
            : `Changes requested: ${task.taskCode ?? task.name}`,
        body: dto.comment?.trim() || `Status updated to ${dto.toStatus}.`,
        entityType: 'PROJECT_TASK',
        entityId: task.id,
      });
    }

    return {
      ...updated,
      estimatedHours: toNullableNumber(updated.estimatedHours),
      actualHours: toNumber(updated.actualHours, 0),
    };
  }

  async moveTask(taskId: string, dto: MoveTaskDto, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const task = await this.ensureTaskExists(taskId);

    if (dto.version !== undefined && task.version !== dto.version) {
      throw new ConflictError(
        'This task was updated by another user. Refresh the board and try again.',
      );
    }

    let targetStatus: TaskStatus = dto.toStatus ?? task.status;
    if (dto.toColumnId) {
      const col = await this.prisma.teamBoardColumn.findUnique({
        where: { id: dto.toColumnId },
        select: { mappedStatus: true },
      });
      if (!col) {
        throw new NotFoundError('Target board column not found');
      }
      targetStatus = col.mappedStatus;
    }

    const [beforeTask, afterTask] = await Promise.all([
      dto.beforeId
        ? this.prisma.projectTask.findUnique({
            where: { id: dto.beforeId },
            select: { boardRank: true },
          })
        : Promise.resolve(null),
      dto.afterId
        ? this.prisma.projectTask.findUnique({
            where: { id: dto.afterId },
            select: { boardRank: true },
          })
        : Promise.resolve(null),
    ]);

    const nextRank = computeBoardRank(
      beforeTask?.boardRank ?? null,
      afterTask?.boardRank ?? null,
    );

    if (targetStatus !== task.status) {
      await this.transitionTask(
        taskId,
        {
          toStatus: targetStatus,
          comment: dto.comment ?? null,
          isOverride: dto.isOverride ?? false,
        },
        actor,
      );
    } else {
      const actorRoles = await this.workAccess.resolveTaskActorRoles(actor, taskId);
      const canReorder =
        actorRoles.has('ADMIN') ||
        actorRoles.has('PROJECT_MANAGER') ||
        actorRoles.has('TEAM_HEAD') ||
        actorRoles.has('TEAM_SUB_LEADER') ||
        actorRoles.has('ASSIGNEE') ||
        actorRoles.has('COLLABORATOR');
      if (!canReorder) {
        throw new ForbiddenError('You do not have permission to reorder tasks on this board');
      }
    }

    const saved = await this.prisma.projectTask.update({
      where: { id: taskId },
      data: {
        boardRank: nextRank,
        ...(targetStatus === task.status ? { version: { increment: 1 } } : {}),
      },
    });

    return {
      ...saved,
      estimatedHours: toNullableNumber(saved.estimatedHours),
      actualHours: toNumber(saved.actualHours, 0),
    };
  }

  async requestReview(taskId: string, dto: RequestReviewDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    if (dto.reviewerId && dto.reviewerId !== task.reviewerId) {
      const canAssign =
        this.workAccess.canAssignTasks(actor, task.team, task.project) ||
        (await this.workAccess.canManageProject(actor, task.project));
      if (!canAssign) {
        throw new ForbiddenError(
          'Only the Team Head, Project Manager, or Admin can change the task reviewer',
        );
      }
      if (task.assigneeId && dto.reviewerId === task.assigneeId) {
        throw new BadRequestError('Task assignee cannot be assigned as their own reviewer');
      }
      await this.validateActiveUser(dto.reviewerId, 'Reviewer');
      await this.prisma.projectTask.update({
        where: { id: taskId },
        data: { reviewerId: dto.reviewerId },
      });
    }
    return this.transitionTask(
      taskId,
      { toStatus: TaskStatus.IN_REVIEW, comment: dto.comment ?? null, isOverride: false },
      actor,
    );
  }

  async decideReview(taskId: string, dto: DecideReviewDto, actor: WorkUserContext) {
    const isChanges = dto.decision === 'REWORK' || dto.decision === 'CHANGES_REQUESTED';
    const isReject = dto.decision === 'REJECT';

    if ((isChanges || isReject) && (!dto.comment || !dto.comment.trim())) {
      throw new BadRequestError('A review comment is required when requesting changes or rejecting');
    }

    const toStatus =
      dto.decision === 'APPROVE'
        ? TaskStatus.APPROVED
        : isReject
          ? TaskStatus.CANCELLED
          : TaskStatus.CHANGES_REQUESTED;

    const updated = await this.transitionTask(
      taskId,
      { toStatus, comment: dto.comment ?? null, isOverride: false },
      actor,
    );

    if (dto.comment && dto.comment.trim()) {
      await this.prisma.taskComment.create({
        data: {
          taskId,
          authorId: actor.userId,
          body: dto.comment.trim(),
          isReviewNote: true,
        },
      });
    }

    return updated;
  }

  // ─── Dependencies ──────────────────────────────────────────────────────────

  async addDependency(taskId: string, dto: AddDependencyDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const canManage =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      (await this.workAccess.canManageProject(actor, task.project));
    if (!canManage) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can link dependencies');
    }

    const blocker = await this.prisma.projectTask.findUnique({
      where: { id: dto.dependsOnTaskId },
      select: { id: true, taskCode: true, name: true },
    });
    if (!blocker) {
      throw new NotFoundError('Target dependency task not found');
    }

    const hasCycle = await this.workAccess.detectDependencyCycle(
      taskId,
      dto.dependsOnTaskId,
      async (id) => {
        const deps = await this.prisma.taskDependency.findMany({
          where: { taskId: id },
          select: { dependsOnTaskId: true },
        });
        return deps.map((d) => d.dependsOnTaskId);
      },
    );
    if (hasCycle) {
      throw new BadRequestError('Adding this dependency would create a circular dependency');
    }

    const existing = await this.prisma.taskDependency.findUnique({
      where: {
        taskId_dependsOnTaskId: { taskId, dependsOnTaskId: dto.dependsOnTaskId },
      },
    });
    if (existing) {
      throw new ConflictError('This dependency link already exists');
    }

    return this.prisma.$transaction(async (tx) => {
      const dep = await tx.taskDependency.create({
        data: {
          taskId,
          dependsOnTaskId: dto.dependsOnTaskId,
          type: dto.type,
        },
        include: {
          dependsOnTask: { select: { id: true, taskCode: true, name: true, status: true } },
        },
      });

      await tx.taskAuditLog.create({
        data: {
          taskId,
          actorId: actor.userId,
          action: 'DEPENDENCY_ADDED',
          toValueJson: { dependsOnTaskId: dto.dependsOnTaskId, type: dto.type },
        },
      });

      return dep;
    });
  }

  async removeDependency(taskId: string, dependsOnTaskId: string, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const canManage =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      (await this.workAccess.canManageProject(actor, task.project));
    if (!canManage) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can remove dependencies');
    }

    await this.prisma.taskDependency.delete({
      where: { taskId_dependsOnTaskId: { taskId, dependsOnTaskId } },
    });

    return { removed: true, dependsOnTaskId };
  }

  // ─── Recurrence ────────────────────────────────────────────────────────────

  async upsertRecurrence(taskId: string, dto: UpsertRecurrenceDto, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const canManage =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      (await this.workAccess.canManageProject(actor, task.project));
    if (!canManage) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can configure recurrence');
    }

    const nextRunAt = computeNextRunAt(new Date(), dto.frequency, dto.interval);

    return this.prisma.taskRecurrenceRule.upsert({
      where: { templateTaskId: taskId },
      update: {
        frequency: dto.frequency,
        interval: dto.interval,
        daysOfWeek: dto.daysOfWeek,
        dayOfMonth: dto.dayOfMonth ?? null,
        endDate: toUtcDate(dto.endDate),
        maxOccurrences: dto.maxOccurrences ?? null,
        isActive: dto.isActive,
        nextRunAt,
      },
      create: {
        templateTaskId: taskId,
        frequency: dto.frequency,
        interval: dto.interval,
        daysOfWeek: dto.daysOfWeek,
        dayOfMonth: dto.dayOfMonth ?? null,
        endDate: toUtcDate(dto.endDate),
        maxOccurrences: dto.maxOccurrences ?? null,
        isActive: dto.isActive,
        nextRunAt,
      },
    });
  }

  async generateNextOccurrence(taskId: string, actor: WorkUserContext) {
    const template = await this.prisma.projectTask.findUnique({
      where: { id: taskId },
      include: {
        templateRecurrenceRule: true,
        project: { select: { id: true, code: true, owningDepartmentId: true, projectManagerId: true } },
        team: { select: { id: true, headId: true } },
      },
    });
    if (!template || !template.templateRecurrenceRule) {
      throw new NotFoundError('Recurrence rule not found for this task');
    }

    const rule = template.templateRecurrenceRule;
    if (!rule.isActive) {
      throw new BadRequestError('Recurrence rule is inactive');
    }
    if (rule.maxOccurrences && rule.occurrencesCreated >= rule.maxOccurrences) {
      throw new BadRequestError('Maximum recurring occurrences reached');
    }

    const nextIndex = rule.occurrencesCreated + 1;
    const nextDue = template.dueDate
      ? computeNextRunAt(template.dueDate, rule.frequency, rule.interval * nextIndex)
      : null;

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.projectTask.create({
        data: {
          projectId: template.projectId,
          teamId: template.teamId,
          taskCode: template.taskCode ? `${template.taskCode}-R${nextIndex}` : null,
          name: `${template.name} (#${nextIndex})`,
          description: template.description,
          assigneeId: template.assigneeId,
          reporterId: actor.userId,
          reviewerId: template.reviewerId,
          priority: template.priority,
          status: TaskStatus.READY,
          dueDate: nextDue,
          estimatedHours: template.estimatedHours,
          isBillable: template.isBillable,
          recurrenceRuleId: rule.id,
          occurrenceIndex: nextIndex,
        },
      });

      await tx.taskRecurrenceRule.update({
        where: { id: rule.id },
        data: {
          occurrencesCreated: nextIndex,
          nextRunAt: computeNextRunAt(new Date(), rule.frequency, rule.interval),
        },
      });

      return created;
    });
  }

  async deleteRecurrence(taskId: string, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const canManage =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      (await this.workAccess.canManageProject(actor, task.project));
    if (!canManage) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can remove recurrence');
    }

    await this.prisma.taskRecurrenceRule.deleteMany({ where: { templateTaskId: taskId } });
    return { deleted: true };
  }

  // ─── Comments & Attachments ────────────────────────────────────────────────

  async addComment(taskId: string, dto: CreateTaskCommentDto, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    await this.ensureTaskExists(taskId);
    return this.prisma.taskComment.create({
      data: {
        taskId,
        authorId: actor.userId,
        body: dto.body,
        isReviewNote: dto.isReviewNote,
      },
      include: { author: { select: USER_MINI_SELECT } },
    });
  }

  async uploadAttachment(
    taskId: string,
    dto: UploadTaskAttachmentDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewTask(taskId, actor);
    await this.ensureTaskExists(taskId);
    const buffer = decodeBase64Content(dto.contentBase64);
    const stored = await this.fileStorage.saveFile({
      buffer,
      originalName: dto.fileName,
      mimeType: dto.mimeType,
      category: 'task-attachments',
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const attachment = await tx.taskAttachment.create({
          data: {
            taskId,
            fileName: stored.fileName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            uploadedById: actor.userId,
          },
          include: { uploadedBy: { select: USER_MINI_SELECT } },
        });

        await tx.taskAuditLog.create({
          data: {
            taskId,
            actorId: actor.userId,
            action: 'ATTACHMENT_UPLOADED',
            toValueJson: { fileName: stored.fileName },
          },
        });

        return attachment;
      });
    } catch (error) {
      await this.fileStorage.deleteFile(stored.storageKey);
      throw error;
    }
  }

  async downloadAttachment(taskId: string, attachmentId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const attachment = await this.prisma.taskAttachment.findUnique({
      where: { id: attachmentId },
    });
    if (!attachment || attachment.taskId !== taskId) {
      throw new NotFoundError('Task attachment not found');
    }
    const buffer = await this.fileStorage.readFile(attachment.storageKey);
    return { attachment, buffer };
  }

  async deleteAttachment(taskId: string, attachmentId: string, actor: WorkUserContext) {
    const task = await this.ensureTaskExists(taskId);
    const attachment = await this.prisma.taskAttachment.findUnique({
      where: { id: attachmentId },
    });
    if (!attachment || attachment.taskId !== taskId) {
      throw new NotFoundError('Task attachment not found');
    }

    const canManage =
      this.workAccess.canAssignTasks(actor, task.team, task.project) ||
      attachment.uploadedById === actor.userId;
    if (!canManage) {
      throw new ForbiddenError('Only the uploader, Team Head, Project Manager, or Admin can delete this attachment');
    }

    await this.prisma.taskAttachment.delete({ where: { id: attachmentId } });
    await this.fileStorage.deleteFile(attachment.storageKey);
    return { deleted: true, id: attachmentId };
  }

  async getReviewInbox(actor: WorkUserContext) {
    const visibilityWhere = await this.workScope.buildTaskVisibilityWhere(actor);
    const isAdmin = this.workAccess.isAdmin(actor.role);

    const tasks = await this.prisma.projectTask.findMany({
      where: {
        AND: [
          { isActive: true, status: TaskStatus.IN_REVIEW },
          ...(Object.keys(visibilityWhere).length > 0 ? [visibilityWhere] : []),
          ...(isAdmin
            ? []
            : [
                {
                  OR: [
                    { reviewerId: actor.userId },
                    { team: { headId: actor.userId } },
                    { project: { projectManagerId: actor.userId } },
                  ],
                },
              ]),
        ],
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        team: { select: { id: true, code: true, name: true } },
        assignee: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
        reviews: {
          orderBy: { roundNumber: 'desc' },
          take: 3,
          include: {
            submittedBy: { select: USER_MINI_SELECT },
            decidedBy: { select: USER_MINI_SELECT },
          },
        },
        _count: {
          select: { subtasks: true, attachments: true, comments: true, checklists: true },
        },
      },
      orderBy: [{ submittedAt: 'asc' }, { dueDate: 'asc' }],
    });

    return tasks.map((t) => ({
      ...t,
      estimatedHours: toNullableNumber(t.estimatedHours),
      actualHours: toNumber(t.actualHours, 0),
    }));
  }

  async getTaskHistory(taskId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const [statusHistory, reviews] = await Promise.all([
      this.prisma.taskStatusHistory.findMany({
        where: { taskId },
        include: { actor: { select: USER_MINI_SELECT } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.taskReview.findMany({
        where: { taskId },
        include: {
          submittedBy: { select: USER_MINI_SELECT },
          reviewer: { select: USER_MINI_SELECT },
          decidedBy: { select: USER_MINI_SELECT },
        },
        orderBy: { roundNumber: 'desc' },
      }),
    ]);
    return { statusHistory, reviews };
  }

  // ─── Checklists ────────────────────────────────────────────────────────────

  async createChecklist(taskId: string, dto: CreateChecklistDto, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const actorRoles = await this.workAccess.resolveTaskActorRoles(actor, taskId);
    const canEdit =
      actorRoles.has('ADMIN') ||
      actorRoles.has('PROJECT_MANAGER') ||
      actorRoles.has('TEAM_HEAD') ||
      actorRoles.has('ASSIGNEE') ||
      actorRoles.has('COLLABORATOR');
    if (!canEdit) {
      throw new ForbiddenError('You do not have permission to add checklists to this task');
    }

    const existingCount = await this.prisma.taskChecklist.count({ where: { taskId } });
    return this.prisma.taskChecklist.create({
      data: {
        taskId,
        title: dto.title,
        orderIndex: existingCount,
        items: {
          create: dto.items.map((label, idx) => ({
            label,
            orderIndex: idx,
          })),
        },
      },
      include: {
        items: { orderBy: { orderIndex: 'asc' } },
      },
    });
  }

  async addChecklistItem(
    taskId: string,
    checklistId: string,
    dto: CreateChecklistItemDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const checklist = await this.prisma.taskChecklist.findUnique({
      where: { id: checklistId },
      select: { id: true, taskId: true },
    });
    if (!checklist || checklist.taskId !== taskId) {
      throw new NotFoundError('Checklist not found');
    }

    const count = await this.prisma.taskChecklistItem.count({ where: { checklistId } });
    return this.prisma.taskChecklistItem.create({
      data: {
        checklistId,
        label: dto.label,
        orderIndex: count,
      },
    });
  }

  async toggleChecklistItem(
    taskId: string,
    itemId: string,
    dto: ToggleChecklistItemDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const item = await this.prisma.taskChecklistItem.findUnique({
      where: { id: itemId },
      include: { checklist: { select: { taskId: true } } },
    });
    if (!item || item.checklist.taskId !== taskId) {
      throw new NotFoundError('Checklist item not found');
    }

    return this.prisma.taskChecklistItem.update({
      where: { id: itemId },
      data: {
        isCompleted: dto.isCompleted,
        completedById: dto.isCompleted ? actor.userId : null,
        completedAt: dto.isCompleted ? new Date() : null,
      },
      include: { completedBy: { select: USER_MINI_SELECT } },
    });
  }

  async deleteChecklist(taskId: string, checklistId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTask(taskId, actor);
    const checklist = await this.prisma.taskChecklist.findUnique({
      where: { id: checklistId },
      select: { id: true, taskId: true },
    });
    if (!checklist || checklist.taskId !== taskId) {
      throw new NotFoundError('Checklist not found');
    }

    await this.prisma.taskChecklist.delete({ where: { id: checklistId } });
    return { deleted: true, id: checklistId };
  }

  // ─── Task Templates (Phase 6) ──────────────────────────────────────────────

  async listTemplates(projectId?: string, departmentId?: string) {
    return this.prisma.taskTemplate.findMany({
      where: {
        isActive: true,
        ...(projectId
          ? { OR: [{ projectId }, { projectId: null }] }
          : departmentId
            ? { OR: [{ departmentId }, { departmentId: null }] }
            : {}),
      },
      include: {
        items: { orderBy: { orderIndex: 'asc' } },
        createdBy: { select: USER_MINI_SELECT },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createTemplate(dto: CreateTaskTemplateDto, actor: WorkUserContext) {
    if (dto.projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: dto.projectId },
        select: { owningDepartmentId: true, projectManagerId: true },
      });
      if (!project) throw new NotFoundError('Project not found');
      const canManage = await this.workAccess.canManageProject(actor, project);
      if (!canManage) {
        throw new ForbiddenError('Only the Project Manager, Department Head, or Admin can create project templates');
      }
    }

    return this.prisma.taskTemplate.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        departmentId: dto.departmentId ?? null,
        projectId: dto.projectId ?? null,
        defaultPriority: dto.defaultPriority,
        createdById: actor.userId,
        items: {
          create: dto.items.map((item, idx) => ({
            title: item.title,
            description: item.description ?? null,
            acceptanceCriteria: item.acceptanceCriteria ?? null,
            estimatedHours: item.estimatedHours ?? null,
            orderIndex: idx,
            isSubtask: item.isSubtask,
            checklistItemsJson: item.checklistItems.length > 0 ? item.checklistItems : undefined,
          })),
        },
      },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async instantiateTemplate(
    templateId: string,
    dto: InstantiateTaskTemplateDto,
    actor: WorkUserContext,
  ) {
    const template = await this.prisma.taskTemplate.findUnique({
      where: { id: templateId },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!template || !template.isActive) {
      throw new NotFoundError('Task template not found');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: { id: true, code: true, owningDepartmentId: true, projectManagerId: true },
    });
    if (!project) throw new NotFoundError('Project not found');

    const team = dto.teamId
      ? await this.prisma.projectTeam.findUnique({
          where: { id: dto.teamId },
          select: { id: true, projectId: true, headId: true },
        })
      : null;

    const canManageProject = await this.workAccess.canManageProject(actor, project);
    const canAssign = this.workAccess.canAssignTasks(actor, team, project);
    if (!canManageProject && !canAssign) {
      throw new ForbiddenError('Only the Team Leader, Project Manager, or Admin can instantiate templates');
    }

    return this.prisma.$transaction(async (tx) => {
      let lastParentId: string | null = null;
      const createdTasks: Array<{ id: string; taskCode: string | null; name: string }> = [];

      for (const item of template.items) {
        const taskCode = await this.numbering.next(`TASK_${project.code}`, tx, {
          prefix: `${project.code}-T`,
          padding: 4,
        });

        const task: { id: string; taskCode: string | null; name: string } =
          await tx.projectTask.create({
          data: {
            projectId: dto.projectId,
            teamId: dto.teamId ?? null,
            parentTaskId: item.isSubtask ? lastParentId : null,
            taskCode,
            name: item.title,
            description: item.description,
            acceptanceCriteria: item.acceptanceCriteria,
            estimatedHours: item.estimatedHours,
            assigneeId: dto.assigneeId ?? null,
            reporterId: actor.userId,
            reviewerId: dto.reviewerId ?? null,
            priority: template.defaultPriority,
            status: TaskStatus.READY,
          },
          select: { id: true, taskCode: true, name: true },
        });

        if (!item.isSubtask) {
          lastParentId = task.id;
        }

        const checklistLabels = Array.isArray(item.checklistItemsJson)
          ? (item.checklistItemsJson as string[])
          : [];
        if (checklistLabels.length > 0) {
          await tx.taskChecklist.create({
            data: {
              taskId: task.id,
              title: 'Checklist',
              orderIndex: 0,
              items: {
                create: checklistLabels.map((label, idx) => ({
                  label: String(label),
                  orderIndex: idx,
                })),
              },
            },
          });
        }

        createdTasks.push(task);
      }

      return { templateId: template.id, createdCount: createdTasks.length, tasks: createdTasks };
    });
  }

  // ─── Labels & Configurable Workflow Rules ──────────────────────────────────

  async listLabels(projectId?: string) {
    return this.prisma.workLabel.findMany({
      where: projectId
        ? { OR: [{ projectId }, { projectId: null }] }
        : undefined,
      orderBy: { name: 'asc' },
    });
  }

  async createLabel(dto: CreateWorkLabelDto, actor: WorkUserContext) {
    if (dto.projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: dto.projectId },
        select: { owningDepartmentId: true, projectManagerId: true },
      });
      if (!project) throw new NotFoundError('Project not found');
      const canManage = await this.workAccess.canManageProject(actor, project);
      if (!canManage) {
        throw new ForbiddenError('Only the Project Manager, Department Head, or Admin can create project labels');
      }
    } else if (!this.workAccess.isAdmin(actor.role)) {
      throw new ForbiddenError('Only an Admin can create global labels');
    }

    return this.prisma.workLabel.create({
      data: {
        projectId: dto.projectId ?? null,
        name: dto.name,
        color: dto.color,
      },
    });
  }

  async getWorkflowRules(projectId?: string, departmentId?: string) {
    if (projectId) {
      const rules = await this.workflowEngine.getEffectiveTaskRules(projectId, departmentId);
      return { scope: 'EFFECTIVE', rules };
    }
    const globalRules = await this.workflowEngine.getEffectiveTaskRules('NONE', departmentId);
    return { scope: departmentId ? 'DEPARTMENT_OR_GLOBAL' : 'GLOBAL', rules: globalRules };
  }

  async upsertWorkflowRules(dto: UpsertWorkflowRulesDto, actor: WorkUserContext) {
    if (dto.scope === WorkflowScope.GLOBAL && !this.workAccess.isAdmin(actor.role)) {
      throw new ForbiddenError('Only an Admin can update global workflow rules');
    }
    if (dto.scope === WorkflowScope.DEPARTMENT) {
      const isHeadOrAdmin =
        this.workAccess.isAdmin(actor.role) ||
        (await this.workAccess.isDepartmentHead(actor.userId, dto.scopeId));
      if (!isHeadOrAdmin) {
        throw new ForbiddenError('Only the Department Head or Admin can update department workflow rules');
      }
    }
    if (dto.scope === WorkflowScope.PROJECT) {
      const project = await this.prisma.project.findUnique({
        where: { id: dto.scopeId },
        select: { owningDepartmentId: true, projectManagerId: true },
      });
      if (!project) throw new NotFoundError('Project not found');
      const canManage = await this.workAccess.canManageProject(actor, project);
      if (!canManage) {
        throw new ForbiddenError('Only the Project Manager, Department Head, or Admin can update project workflow rules');
      }
    }

    await this.prisma.$transaction(
      dto.rules.map((r) =>
        this.prisma.workflowTransitionRule.upsert({
          where: {
            scope_scopeId_fromStatus_toStatus: {
              scope: dto.scope,
              scopeId: dto.scopeId,
              fromStatus: r.fromStatus,
              toStatus: r.toStatus,
            },
          },
          update: {
            allowedActors: r.allowedActors,
            requiresComment: r.requiresComment,
            requiresReviewer: r.requiresReviewer,
            isActive: r.isActive,
          },
          create: {
            scope: dto.scope,
            scopeId: dto.scopeId,
            fromStatus: r.fromStatus,
            toStatus: r.toStatus,
            allowedActors: r.allowedActors,
            requiresComment: r.requiresComment,
            requiresReviewer: r.requiresReviewer,
            isActive: r.isActive,
          },
        }),
      ),
    );

    return { updated: dto.rules.length };
  }
}
