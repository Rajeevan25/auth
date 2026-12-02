import { Injectable } from '@nestjs/common';
import {
  Prisma,
  RecurrenceFrequency,
  TaskDependencyType,
  TaskParticipantRole,
  TaskStatus,
  WorkflowScope,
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
import { TaskWorkflowRuleConfig, WorkActorRole, WorkUserContext } from '../work-access/work-access.types';
import { WorkflowEngineService } from '../work-access/workflow-engine.service';
import {
  AddDependencyDto,
  AssignTaskDto,
  CreateTaskCommentDto,
  CreateTaskDto,
  CreateWorkLabelDto,
  DecideReviewDto,
  ListTasksQueryDto,
  RequestReviewDto,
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
    private readonly workflowEngine: WorkflowEngineService,
    private readonly fileStorage: FileStorageService,
  ) {}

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
      if (s.status === TaskStatus.COMPLETED) return sum + 100;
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
  ): TaskStatus[] {
    const candidates = rules
      .filter((r) => r.fromStatus === fromStatus && r.isActive !== false)
      .map((r) => r.toStatus);

    return candidates.filter((toStatus) => {
      try {
        this.workflowEngine.validateTaskTransition({
          fromStatus,
          toStatus,
          actorRoles,
          comment: 'placeholder',
          hasReviewer,
          rules,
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
      where.status = { notIn: [TaskStatus.COMPLETED, TaskStatus.CANCELLED] };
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
      orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });

    return tasks.map((t) => ({
      ...t,
      estimatedHours: toNullableNumber(t.estimatedHours),
      actualHours: toNumber(t.actualHours, 0),
      labels: t.labels.map((l) => l.label),
      isOverdue:
        Boolean(t.dueDate) &&
        t.dueDate!.getTime() < todayStart.getTime() &&
        t.status !== TaskStatus.COMPLETED &&
        t.status !== TaskStatus.CANCELLED,
    }));
  }

  async getTaskById(taskId: string, actor: WorkUserContext) {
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
    if (!canManageProject && !canAssign) {
      throw new ForbiddenError('Only the Team Head, Project Manager, Department Head, or Admin can create tasks');
    }

    let parentTask: { id: string; projectId: string; parentTaskId: string | null } | null = null;
    if (dto.parentTaskId) {
      parentTask = await this.prisma.projectTask.findUnique({
        where: { id: dto.parentTaskId },
        select: { id: true, projectId: true, parentTaskId: true },
      });
      if (!parentTask || parentTask.projectId !== dto.projectId) {
        throw new BadRequestError('Parent task does not belong to this project');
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
    }

    if (dto.assigneeId) await this.validateActiveUser(dto.assigneeId, 'Assignee');
    if (dto.reviewerId) await this.validateActiveUser(dto.reviewerId, 'Reviewer');

    let taskCode = dto.taskCode;
    if (!taskCode) {
      const count = await this.prisma.projectTask.count({ where: { projectId: dto.projectId } });
      taskCode = `${project.code}-T${count + 101}`;
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const task = await tx.projectTask.create({
        data: {
          projectId: dto.projectId,
          teamId: dto.teamId ?? null,
          parentTaskId: dto.parentTaskId ?? null,
          taskCode,
          name: dto.name,
          description: dto.description ?? null,
          assigneeId: dto.assigneeId ?? null,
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

      if (dto.parentTaskId) {
        await this.recalculateParentProgress(tx, dto.parentTaskId);
      }

      return task;
    });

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
    });

    if (dto.toStatus === TaskStatus.COMPLETED) {
      const blockingDeps = await this.prisma.taskDependency.findMany({
        where: {
          taskId,
          type: TaskDependencyType.BLOCKS,
          dependsOnTask: { status: { not: TaskStatus.COMPLETED } },
        },
        include: {
          dependsOnTask: { select: { taskCode: true, name: true, status: true } },
        },
      });

      if (blockingDeps.length > 0) {
        const list = blockingDeps
          .map((d) => `${d.dependsOnTask.taskCode ?? d.dependsOnTask.name} (${d.dependsOnTask.status})`)
          .join(', ');
        throw new BadRequestError(`Cannot complete task while blocked by: ${list}`);
      }
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: dto.toStatus,
          ...(dto.toStatus === TaskStatus.COMPLETED
            ? { completedAt: now, progressPercent: 100 }
            : { completedAt: null }),
          ...(dto.toStatus === TaskStatus.BLOCKED
            ? { blockedReason: dto.comment?.trim() || null }
            : {}),
          ...(dto.toStatus === TaskStatus.CANCELLED
            ? { cancellationReason: dto.comment?.trim() || null }
            : {}),
        },
      });

      await tx.taskAuditLog.create({
        data: {
          taskId,
          actorId: actor.userId,
          action: 'STATUS_CHANGED',
          fromValueJson: { status: task.status },
          toValueJson: { status: dto.toStatus },
          comment: dto.comment?.trim() || null,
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

  async requestReview(taskId: string, dto: RequestReviewDto, actor: WorkUserContext) {
    if (dto.reviewerId) {
      await this.validateActiveUser(dto.reviewerId, 'Reviewer');
      await this.prisma.projectTask.update({
        where: { id: taskId },
        data: { reviewerId: dto.reviewerId },
      });
    }
    return this.transitionTask(
      taskId,
      { toStatus: TaskStatus.IN_REVIEW, comment: dto.comment ?? null },
      actor,
    );
  }

  async decideReview(taskId: string, dto: DecideReviewDto, actor: WorkUserContext) {
    if (dto.decision === 'REWORK' && (!dto.comment || !dto.comment.trim())) {
      throw new BadRequestError('A review comment is required when requesting rework');
    }

    const toStatus =
      dto.decision === 'APPROVE' ? TaskStatus.COMPLETED : TaskStatus.REWORK_REQUIRED;

    const updated = await this.transitionTask(
      taskId,
      { toStatus, comment: dto.comment ?? null },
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
          status: TaskStatus.TO_DO,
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

  async downloadAttachment(taskId: string, attachmentId: string) {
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
