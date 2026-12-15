import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ApprovalInstanceStatus,
  ApprovalTaskStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { NotificationsService } from '../notifications/notifications.service';
import { SchedulerService } from '../scheduler/scheduler.service';

export interface ApprovalContext {
  employeeId?: string;
  departmentId?: string | null;
  targetDepartmentId?: string | null;
  designationId?: string | null;
  employeeCategoryId?: string | null;
  gradeRank?: number | null;
  amount?: number | null;
  eventType?: string | null;
  title?: string;
  linkUrl?: string;
  [key: string]: unknown;
}

export interface ApprovalCallbacks {
  onApproved?: (instance: { id: string; subjectType: string; subjectId: string; contextJson: unknown }) => Promise<void>;
  onRejected?: (instance: { id: string; subjectType: string; subjectId: string; contextJson: unknown }, comment?: string | null) => Promise<void>;
  onReturned?: (instance: { id: string; subjectType: string; subjectId: string; contextJson: unknown }, comment?: string | null) => Promise<void>;
  onWithdrawn?: (instance: { id: string; subjectType: string; subjectId: string; contextJson: unknown }, comment?: string | null) => Promise<void>;
}

interface SnapshotLevel {
  levelOrder: number;
  approverType: string;
  approverRoleCode?: string | null;
  approverPermissionKey?: string | null;
  approverUserId?: string | null;
  minAmount?: number | null;
  maxAmount?: number | null;
  slaHours?: number | null;
  escalationType?: string | null;
  escalationTarget?: string | null;
  isOptional?: boolean;
  conditionJson?: Record<string, unknown> | null;
  requireComment?: boolean;
  allowDelegation?: boolean;
}

@Injectable()
export class ApprovalsService implements OnModuleInit {
  private readonly logger = new Logger(ApprovalsService.name);
  private readonly handlers = new Map<string, ApprovalCallbacks>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly scheduler: SchedulerService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'approvals.sla-escalation',
      intervalMs: 60 * 60 * 1000,
      handler: () => this.processSlaAndEscalations().then(() => undefined),
    });
  }

  registerHandler(processKey: string, callbacks: ApprovalCallbacks): void {
    this.handlers.set(processKey, callbacks);
  }

  private matchesConditions(
    conditions: Record<string, unknown> | null | undefined,
    ctx: ApprovalContext,
  ): boolean {
    if (!conditions) return true;
    if (conditions.departmentId && conditions.departmentId !== ctx.departmentId) return false;
    if (conditions.designationId && conditions.designationId !== ctx.designationId) return false;
    if (conditions.employeeCategoryId && conditions.employeeCategoryId !== ctx.employeeCategoryId) {
      return false;
    }
    if (conditions.eventType && conditions.eventType !== ctx.eventType) return false;
    if (typeof conditions.minAmount === 'number' && (ctx.amount ?? 0) < conditions.minAmount) {
      return false;
    }
    if (typeof conditions.maxAmount === 'number' && (ctx.amount ?? 0) > conditions.maxAmount) {
      return false;
    }
    return true;
  }

  private async selectWorkflow(
    processKey: string,
    legalEntityId: string | null | undefined,
    ctx: ApprovalContext,
  ) {
    const candidates = await this.prisma.approvalWorkflow.findMany({
      where: {
        processKey,
        isActive: true,
        OR: [
          { legalEntityId: legalEntityId ?? null },
          { legalEntityId: null },
        ],
      },
      include: {
        levels: { orderBy: { levelOrder: 'asc' } },
      },
      orderBy: [{ priority: 'asc' }, { version: 'desc' }],
    });

    // Prefer entity-specific match first
    const ordered = [
      ...candidates.filter((c) => c.legalEntityId && c.legalEntityId === legalEntityId),
      ...candidates.filter((c) => !c.legalEntityId),
    ];

    for (const wf of ordered) {
      if (this.matchesConditions(wf.conditionsJson as Record<string, unknown> | null, ctx)) {
        return wf;
      }
    }
    return null;
  }

  private async applyDelegation(
    assigneeId: string,
    moduleName: string,
    allowDelegation = true,
  ): Promise<{ assigneeId: string; delegatedFromId: string | null }> {
    if (!allowDelegation) {
      return { assigneeId, delegatedFromId: null };
    }
    const now = new Date();
    const delegation = await this.prisma.approvalDelegation.findFirst({
      where: {
        delegatorId: assigneeId,
        isActive: true,
        startDate: { lte: now },
        endDate: { gte: now },
        module: { in: ['ALL', moduleName] },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (delegation && delegation.delegateId !== assigneeId) {
      return { assigneeId: delegation.delegateId, delegatedFromId: assigneeId };
    }
    return { assigneeId, delegatedFromId: null };
  }

  private async resolveApproverUserId(
    level: SnapshotLevel,
    requesterId: string,
    ctx: ApprovalContext,
  ): Promise<string | null> {
    const subjectUserId = ctx.employeeId ?? requesterId;
    switch (level.approverType) {
      case 'USER':
        return level.approverUserId ?? null;

      case 'MANAGER':
      case 'REPORTING_MANAGER': {
        const emp = await this.prisma.user.findUnique({
          where: { id: subjectUserId },
          select: { managerId: true },
        });
        return emp?.managerId ?? null;
      }

      case 'SKIP_LEVEL_MANAGER': {
        const emp = await this.prisma.user.findUnique({
          where: { id: subjectUserId },
          select: { manager: { select: { managerId: true } } },
        });
        return emp?.manager?.managerId ?? null;
      }

      case 'DEPARTMENT_HEAD': {
        const deptId = ctx.departmentId;
        if (!deptId) return null;
        const dept = await this.prisma.department.findUnique({
          where: { id: deptId },
          select: { headId: true },
        });
        return dept?.headId ?? null;
      }

      case 'TARGET_DEPARTMENT_HEAD': {
        const deptId = ctx.targetDepartmentId ?? ctx.departmentId;
        if (!deptId) return null;
        const dept = await this.prisma.department.findUnique({
          where: { id: deptId },
          select: { headId: true },
        });
        return dept?.headId ?? null;
      }

      case 'ENTITY_HR':
      case 'ROLE': {
        const roleCode = (level.approverRoleCode ?? UserRole.HR_MANAGER) as UserRole;
        const user = await this.prisma.user.findFirst({
          where: { role: roleCode, isActive: true },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        });
        return user?.id ?? null;
      }

      case 'PERMISSION': {
        if (!level.approverPermissionKey) return null;
        const now = new Date();
        // First check active custom/assigned roles
        const assignedUser = await this.prisma.userRoleAssignment.findFirst({
          where: {
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            user: { isActive: true },
            role: {
              isActive: true,
              permissions: {
                some: { permission: { key: level.approverPermissionKey } },
              },
            },
          },
          select: { userId: true },
        });
        if (assignedUser) return assignedUser.userId;

        const rolePerm = await this.prisma.rolePermission.findFirst({
          where: {
            permission: { key: level.approverPermissionKey },
            role: { isActive: true, isSystem: true },
          },
          select: { role: { select: { code: true } } },
        });
        if (!rolePerm) return null;
        const user = await this.prisma.user.findFirst({
          where: { role: rolePerm.role.code as UserRole, isActive: true },
          select: { id: true },
        });
        return user?.id ?? null;
      }

      default:
        return null;
    }
  }

  private levelApplies(level: SnapshotLevel, ctx: ApprovalContext): boolean {
    if (level.minAmount != null && (ctx.amount ?? 0) < Number(level.minAmount)) return false;
    if (level.maxAmount != null && (ctx.amount ?? 0) > Number(level.maxAmount)) return false;
    return this.matchesConditions(level.conditionJson ?? null, ctx);
  }

  async start(params: {
    processKey: string;
    subjectType: string;
    subjectId: string;
    legalEntityId?: string | null;
    requesterId: string;
    context?: ApprovalContext;
    ipAddress?: string;
  }) {
    const ctx: ApprovalContext = params.context ?? {};
    const workflow = await this.selectWorkflow(params.processKey, params.legalEntityId, ctx);

    const snapshotLevels: SnapshotLevel[] = workflow?.levels.length
      ? workflow.levels.map((l) => ({
          levelOrder: l.levelOrder,
          approverType: l.approverType,
          approverRoleCode: l.approverRoleCode,
          approverPermissionKey: l.approverPermissionKey,
          approverUserId: l.approverUserId,
          minAmount: l.minAmount != null ? Number(l.minAmount) : null,
          maxAmount: l.maxAmount != null ? Number(l.maxAmount) : null,
          slaHours: l.slaHours,
          escalationType: l.escalationType,
          escalationTarget: l.escalationTarget,
          isOptional: l.isOptional,
          conditionJson: l.conditionJson as Record<string, unknown> | null,
          requireComment: l.requireComment,
          allowDelegation: l.allowDelegation,
        }))
      : [
          {
            levelOrder: 1,
            approverType: 'ROLE',
            approverRoleCode: UserRole.HR_MANAGER,
            isOptional: false,
            allowDelegation: true,
          },
        ];

    const applicableLevels = snapshotLevels.filter((l) => this.levelApplies(l, ctx));
    const moduleName = workflow?.module ?? params.processKey.split('.')[0] ?? 'LIFECYCLE';

    const instance = await this.prisma.approvalInstance.create({
      data: {
        processKey: params.processKey,
        subjectType: params.subjectType,
        subjectId: params.subjectId,
        legalEntityId: params.legalEntityId ?? null,
        requesterId: params.requesterId,
        status: ApprovalInstanceStatus.PENDING,
        currentLevel: applicableLevels[0]?.levelOrder ?? 1,
        workflowId: workflow?.id ?? null,
        workflowSnapshotJson: {
          workflowName: workflow?.name ?? 'Default HR Approval',
          module: moduleName,
          levels: applicableLevels,
        } as unknown as Prisma.InputJsonValue,
        contextJson: ctx as Prisma.InputJsonValue,
      },
    });

    await this.prisma.approvalAction.create({
      data: {
        instanceId: instance.id,
        actorId: params.requesterId,
        action: 'SUBMITTED',
        ipAddress: params.ipAddress ?? null,
      },
    });

    await this.advanceInstance(instance.id, moduleName, applicableLevels, ctx);
    return this.getInstanceById(instance.id);
  }

  private async advanceInstance(
    instanceId: string,
    moduleName: string,
    levels: SnapshotLevel[],
    ctx: ApprovalContext,
  ): Promise<void> {
    const instance = await this.prisma.approvalInstance.findUniqueOrThrow({
      where: { id: instanceId },
      include: { tasks: true },
    });

    const completedLevels = new Set(
      instance.tasks
        .filter((t) =>
          t.status === ApprovalTaskStatus.APPROVED ||
          t.status === ApprovalTaskStatus.SKIPPED,
        )
        .map((t) => t.levelOrder),
    );

    const nextLevel = levels.find((l) => !completedLevels.has(l.levelOrder));
    if (!nextLevel) {
      const completed = await this.prisma.approvalInstance.update({
        where: { id: instanceId },
        data: {
          status: ApprovalInstanceStatus.APPROVED,
          completedAt: new Date(),
        },
      });
      await this.notifications.notify({
        userIds: [completed.requesterId],
        type: 'APPROVAL_APPROVED',
        title: `Approved: ${ctx.title ?? completed.processKey}`,
        body: `Your request (${completed.subjectType}) has been fully approved.`,
        linkUrl: ctx.linkUrl,
        entityType: completed.subjectType,
        entityId: completed.subjectId,
      });
      const handler = this.handlers.get(completed.processKey);
      if (handler?.onApproved) {
        await handler.onApproved(completed);
      }
      return;
    }

    let resolvedId = await this.resolveApproverUserId(nextLevel, instance.requesterId, ctx);

    // Fallback to HR_MANAGER if non-optional and unresolved
    if (!resolvedId && !nextLevel.isOptional) {
      const hr = await this.prisma.user.findFirst({
        where: { role: UserRole.HR_MANAGER, isActive: true },
        select: { id: true },
      });
      resolvedId = hr?.id ?? null;
    }

    // Auto-skip if unresolved optional or requester is the resolved approver
    if (!resolvedId || resolvedId === instance.requesterId) {
      await this.prisma.approvalTask.create({
        data: {
          instanceId,
          levelOrder: nextLevel.levelOrder,
          assigneeId: resolvedId,
          status: ApprovalTaskStatus.SKIPPED,
          actedAt: new Date(),
          comment: !resolvedId
            ? 'Auto-skipped (no optional approver resolved)'
            : 'Auto-skipped (requester is approver)',
        },
      });
      await this.prisma.approvalAction.create({
        data: {
          instanceId,
          actorId: instance.requesterId,
          action: 'SKIPPED',
          comment: `Level ${nextLevel.levelOrder} auto-skipped`,
        },
      });
      return this.advanceInstance(instanceId, moduleName, levels, ctx);
    }

    const delegated = await this.applyDelegation(
      resolvedId,
      moduleName,
      nextLevel.allowDelegation ?? true,
    );
    const dueAt = nextLevel.slaHours
      ? new Date(Date.now() + nextLevel.slaHours * 60 * 60 * 1000)
      : null;

    await this.prisma.approvalInstance.update({
      where: { id: instanceId },
      data: { currentLevel: nextLevel.levelOrder },
    });

    await this.prisma.approvalTask.create({
      data: {
        instanceId,
        levelOrder: nextLevel.levelOrder,
        assigneeId: delegated.assigneeId,
        delegatedFromId: delegated.delegatedFromId,
        status: ApprovalTaskStatus.PENDING,
        dueAt,
      },
    });

    await this.notifications.notify({
      userIds: [delegated.assigneeId],
      type: 'APPROVAL_TASK_ASSIGNED',
      title: `Approval needed: ${ctx.title ?? instance.processKey}`,
      body: `A request (${instance.subjectType}) is awaiting your approval.`,
      linkUrl: ctx.linkUrl ?? '/me/approvals',
      entityType: instance.subjectType,
      entityId: instance.subjectId,
      sendEmail: true,
    });
  }

  async act(params: {
    taskId: string;
    actorId: string;
    action: 'APPROVED' | 'REJECTED' | 'RETURNED';
    comment?: string;
    ipAddress?: string;
  }) {
    const task = await this.prisma.approvalTask.findUnique({
      where: { id: params.taskId },
      include: { instance: true },
    });
    if (!task) throw new NotFoundError('Approval task not found');
    if (task.status !== ApprovalTaskStatus.PENDING) {
      throw new BadRequestError('Approval task is no longer pending');
    }
    if (task.assigneeId !== params.actorId) {
      throw new ForbiddenError('You are not the assigned approver for this task');
    }

    const snapshot = task.instance.workflowSnapshotJson as unknown as {
      module: string;
      levels: SnapshotLevel[];
    };
    const levelDef = snapshot.levels.find((l) => l.levelOrder === task.levelOrder);
    if (
      (params.action === 'REJECTED' || params.action === 'RETURNED' || levelDef?.requireComment) &&
      !params.comment?.trim()
    ) {
      throw new BadRequestError('A comment is required for this decision');
    }

    const taskStatus =
      params.action === 'APPROVED'
        ? ApprovalTaskStatus.APPROVED
        : params.action === 'REJECTED'
          ? ApprovalTaskStatus.REJECTED
          : ApprovalTaskStatus.RETURNED;

    await this.prisma.approvalTask.update({
      where: { id: task.id },
      data: {
        status: taskStatus,
        actedAt: new Date(),
        actedById: params.actorId,
        comment: params.comment ?? null,
      },
    });

    await this.prisma.approvalAction.create({
      data: {
        instanceId: task.instanceId,
        taskId: task.id,
        actorId: params.actorId,
        action: params.action,
        comment: params.comment ?? null,
        ipAddress: params.ipAddress ?? null,
      },
    });

    const ctx = (task.instance.contextJson ?? {}) as ApprovalContext;

    if (params.action === 'APPROVED') {
      await this.advanceInstance(
        task.instanceId,
        snapshot.module ?? 'LIFECYCLE',
        snapshot.levels ?? [],
        ctx,
      );
      return this.getInstanceById(task.instanceId);
    }

    const finalStatus =
      params.action === 'REJECTED'
        ? ApprovalInstanceStatus.REJECTED
        : ApprovalInstanceStatus.RETURNED;

    const updated = await this.prisma.approvalInstance.update({
      where: { id: task.instanceId },
      data: {
        status: finalStatus,
        completedAt: new Date(),
      },
    });

    await this.notifications.notify({
      userIds: [updated.requesterId],
      type: `APPROVAL_${params.action}`,
      title: `${params.action === 'REJECTED' ? 'Rejected' : 'Returned'}: ${ctx.title ?? updated.processKey}`,
      body: params.comment ?? `Your request was ${params.action.toLowerCase()}.`,
      linkUrl: ctx.linkUrl,
      entityType: updated.subjectType,
      entityId: updated.subjectId,
    });

    const handler = this.handlers.get(updated.processKey);
    if (params.action === 'REJECTED' && handler?.onRejected) {
      await handler.onRejected(updated, params.comment);
    } else if (params.action === 'RETURNED' && handler?.onReturned) {
      await handler.onReturned(updated, params.comment);
    }

    return this.getInstanceById(task.instanceId);
  }

  async withdraw(params: {
    instanceId: string;
    actorId: string;
    comment?: string;
    ipAddress?: string;
  }) {
    const instance = await this.prisma.approvalInstance.findUnique({
      where: { id: params.instanceId },
    });
    if (!instance) throw new NotFoundError('Approval instance not found');
    if (instance.requesterId !== params.actorId) {
      throw new ForbiddenError('Only the requester can withdraw this approval');
    }
    if (instance.status !== ApprovalInstanceStatus.PENDING) {
      throw new BadRequestError('Only pending approvals can be withdrawn');
    }

    await this.prisma.$transaction([
      this.prisma.approvalTask.updateMany({
        where: { instanceId: instance.id, status: ApprovalTaskStatus.PENDING },
        data: { status: ApprovalTaskStatus.CANCELLED },
      }),
      this.prisma.approvalInstance.update({
        where: { id: instance.id },
        data: { status: ApprovalInstanceStatus.WITHDRAWN, completedAt: new Date() },
      }),
      this.prisma.approvalAction.create({
        data: {
          instanceId: instance.id,
          actorId: params.actorId,
          action: 'WITHDRAWN',
          comment: params.comment ?? null,
          ipAddress: params.ipAddress ?? null,
        },
      }),
    ]);

    const handler = this.handlers.get(instance.processKey);
    if (handler?.onWithdrawn) {
      await handler.onWithdrawn(instance, params.comment);
    }

    return this.getInstanceById(instance.id);
  }

  async getInbox(userId: string) {
    return this.prisma.approvalTask.findMany({
      where: {
        assigneeId: userId,
        status: ApprovalTaskStatus.PENDING,
      },
      include: {
        instance: true,
      },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getInstanceById(instanceId: string, actor?: { userId: string; role: string }) {
    const instance = await this.prisma.approvalInstance.findUnique({
      where: { id: instanceId },
      include: {
        tasks: { orderBy: { levelOrder: 'asc' } },
        actions: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!instance) throw new NotFoundError('Approval instance not found');
    if (actor) {
      const isPrivileged =
        actor.role === UserRole.SUPER_ADMIN ||
        actor.role === UserRole.ADMIN ||
        actor.role === UserRole.HR_MANAGER;
      const isParticipant =
        instance.requesterId === actor.userId ||
        instance.tasks.some(
          (t) => t.assigneeId === actor.userId || t.delegatedFromId === actor.userId,
        ) ||
        instance.actions.some((a) => a.actorId === actor.userId);
      if (!isPrivileged && !isParticipant) {
        throw new NotFoundError('Approval instance not found');
      }
    }
    return instance;
  }

  async processSlaAndEscalations(now = new Date()): Promise<{ escalated: number }> {
    const overdue = await this.prisma.approvalTask.findMany({
      where: {
        status: ApprovalTaskStatus.PENDING,
        dueAt: { lte: now },
        escalatedAt: null,
      },
      include: { instance: true },
      take: 100,
    });

    let escalated = 0;
    for (const task of overdue) {
      const hr = await this.prisma.user.findFirst({
        where: { role: UserRole.HR_MANAGER, isActive: true },
        select: { id: true },
      });

      await this.prisma.approvalTask.update({
        where: { id: task.id },
        data: { escalatedAt: now },
      });
      await this.prisma.approvalAction.create({
        data: {
          instanceId: task.instanceId,
          taskId: task.id,
          actorId: task.assigneeId ?? task.instance.requesterId,
          action: 'ESCALATED',
          comment: 'SLA exceeded',
        },
      });
      if (hr?.id) {
        await this.notifications.notify({
          userIds: [hr.id],
          type: 'APPROVAL_ESCALATED',
          title: `Overdue approval: ${task.instance.processKey}`,
          body: `Level ${task.levelOrder} approval task has exceeded its SLA.`,
          entityType: task.instance.subjectType,
          entityId: task.instance.subjectId,
        });
      }
      escalated += 1;
    }
    return { escalated };
  }
}
