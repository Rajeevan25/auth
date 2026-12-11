import { Injectable } from '@nestjs/common';
import { ProjectStatus, TaskStatus, WorkflowScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError } from '../utils/errors';
import { TaskWorkflowRuleConfig, WorkActorRole } from './work-access.types';

export const DEFAULT_PROJECT_LIFECYCLE_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  [ProjectStatus.DRAFT]: [ProjectStatus.PLANNING, ProjectStatus.CANCELLED],
  [ProjectStatus.PLANNING]: [
    ProjectStatus.PENDING_APPROVAL,
    ProjectStatus.DRAFT,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.PENDING_APPROVAL]: [
    ProjectStatus.ACTIVE,
    ProjectStatus.REJECTED,
    ProjectStatus.PLANNING,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.REJECTED]: [ProjectStatus.PLANNING, ProjectStatus.CANCELLED],
  [ProjectStatus.ACTIVE]: [
    ProjectStatus.IN_PROGRESS,
    ProjectStatus.ON_HOLD,
    ProjectStatus.TESTING_REVIEW,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.IN_PROGRESS]: [
    ProjectStatus.ON_HOLD,
    ProjectStatus.TESTING_REVIEW,
    ProjectStatus.ACTIVE,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.ON_HOLD]: [
    ProjectStatus.ACTIVE,
    ProjectStatus.IN_PROGRESS,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.TESTING_REVIEW]: [
    ProjectStatus.COMPLETED,
    ProjectStatus.IN_PROGRESS,
    ProjectStatus.ON_HOLD,
    ProjectStatus.CANCELLED,
  ],
  [ProjectStatus.COMPLETED]: [ProjectStatus.ARCHIVED, ProjectStatus.IN_PROGRESS],
  [ProjectStatus.ARCHIVED]: [],
  [ProjectStatus.CANCELLED]: [],
};

const GOVERNANCE_ACTORS: WorkActorRole[] = ['ADMIN', 'DEPT_HEAD', 'PROJECT_MANAGER'];
const APPROVAL_ACTORS: WorkActorRole[] = ['ADMIN', 'DEPT_HEAD', 'PROJECT_SPONSOR'];
const TEAM_LEAD_ACTORS: WorkActorRole[] = ['ADMIN', 'PROJECT_MANAGER', 'TEAM_HEAD'];
const EXECUTION_ACTORS: WorkActorRole[] = [
  'ADMIN',
  'PROJECT_MANAGER',
  'TEAM_HEAD',
  'ASSIGNEE',
  'COLLABORATOR',
];
const REVIEW_ACTORS: WorkActorRole[] = [
  'ADMIN',
  'PROJECT_MANAGER',
  'TEAM_HEAD',
  'REVIEWER',
];
const OVERRIDE_ACTORS: WorkActorRole[] = ['ADMIN', 'DEPT_HEAD'];

export const DEFAULT_TASK_WORKFLOW_TRANSITIONS: TaskWorkflowRuleConfig[] = [
  {
    fromStatus: TaskStatus.BACKLOG,
    toStatus: TaskStatus.READY,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.BACKLOG,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: [...TEAM_LEAD_ACTORS, 'ASSIGNEE'],
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.BACKLOG,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.READY,
    toStatus: TaskStatus.BACKLOG,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.READY,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.READY,
    toStatus: TaskStatus.BLOCKED,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.READY,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_PROGRESS,
    toStatus: TaskStatus.READY,
    allowedActors: [...TEAM_LEAD_ACTORS, 'ASSIGNEE'],
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_PROGRESS,
    toStatus: TaskStatus.BLOCKED,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_PROGRESS,
    toStatus: TaskStatus.IN_REVIEW,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_PROGRESS,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.BLOCKED,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.BLOCKED,
    toStatus: TaskStatus.READY,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.BLOCKED,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_REVIEW,
    toStatus: TaskStatus.APPROVED,
    allowedActors: REVIEW_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_REVIEW,
    toStatus: TaskStatus.CHANGES_REQUESTED,
    allowedActors: REVIEW_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_REVIEW,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: REVIEW_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.IN_REVIEW,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.CHANGES_REQUESTED,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.CHANGES_REQUESTED,
    toStatus: TaskStatus.IN_REVIEW,
    allowedActors: EXECUTION_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.CHANGES_REQUESTED,
    toStatus: TaskStatus.CANCELLED,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.APPROVED,
    toStatus: TaskStatus.CHANGES_REQUESTED,
    allowedActors: REVIEW_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.APPROVED,
    toStatus: TaskStatus.IN_PROGRESS,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: true,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.CANCELLED,
    toStatus: TaskStatus.BACKLOG,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
  {
    fromStatus: TaskStatus.CANCELLED,
    toStatus: TaskStatus.READY,
    allowedActors: TEAM_LEAD_ACTORS,
    requiresComment: false,
    requiresReviewer: false,
  },
];

@Injectable()
export class WorkflowEngineService {
  constructor(private readonly prisma: PrismaService) {}

  validateProjectTransition(params: {
    fromStatus: ProjectStatus;
    toStatus: ProjectStatus;
    actorRoles: Set<WorkActorRole>;
    reason?: string | null;
  }): void {
    const { fromStatus, toStatus, actorRoles, reason } = params;

    if (fromStatus === toStatus) {
      throw new BadRequestError(`Project is already in ${toStatus} status`);
    }

    const allowedNext = DEFAULT_PROJECT_LIFECYCLE_TRANSITIONS[fromStatus] ?? [];
    if (!allowedNext.includes(toStatus)) {
      throw new BadRequestError(
        `Invalid project lifecycle transition from ${fromStatus} to ${toStatus}`,
      );
    }

    if (
      (toStatus === ProjectStatus.REJECTED || toStatus === ProjectStatus.CANCELLED) &&
      (!reason || !reason.trim())
    ) {
      throw new BadRequestError(
        `A reason is required when transitioning a project to ${toStatus}`,
      );
    }

    const isApprovalAction =
      fromStatus === ProjectStatus.PENDING_APPROVAL &&
      (toStatus === ProjectStatus.ACTIVE || toStatus === ProjectStatus.REJECTED);

    if (isApprovalAction) {
      const canApprove = APPROVAL_ACTORS.some((role) => actorRoles.has(role));
      if (!canApprove) {
        throw new ForbiddenError(
          'Only the Department Head, Project Sponsor, or Admin can approve or reject a project',
        );
      }
      return;
    }

    const canManage = GOVERNANCE_ACTORS.some((role) => actorRoles.has(role));
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, Department Head, or Admin can change project lifecycle status',
      );
    }
  }

  async getEffectiveTaskRules(
    projectId: string,
    departmentId?: string | null,
  ): Promise<TaskWorkflowRuleConfig[]> {
    const projectRules = await this.prisma.workflowTransitionRule.findMany({
      where: { scope: WorkflowScope.PROJECT, scopeId: projectId, isActive: true },
    });
    if (projectRules.length > 0) {
      return this.mapDbRules(projectRules);
    }

    if (departmentId) {
      const deptRules = await this.prisma.workflowTransitionRule.findMany({
        where: { scope: WorkflowScope.DEPARTMENT, scopeId: departmentId, isActive: true },
      });
      if (deptRules.length > 0) {
        return this.mapDbRules(deptRules);
      }
    }

    const globalRules = await this.prisma.workflowTransitionRule.findMany({
      where: { scope: WorkflowScope.GLOBAL, scopeId: 'GLOBAL', isActive: true },
    });
    if (globalRules.length > 0) {
      return this.mapDbRules(globalRules);
    }

    return DEFAULT_TASK_WORKFLOW_TRANSITIONS;
  }

  private mapDbRules(
    rows: Array<{
      fromStatus: TaskStatus;
      toStatus: TaskStatus;
      allowedActors: string[];
      requiresComment: boolean;
      requiresReviewer: boolean;
      isActive: boolean;
    }>,
  ): TaskWorkflowRuleConfig[] {
    return rows.map((r) => ({
      fromStatus: r.fromStatus,
      toStatus: r.toStatus,
      allowedActors: r.allowedActors as WorkActorRole[],
      requiresComment: r.requiresComment,
      requiresReviewer: r.requiresReviewer,
      isActive: r.isActive,
    }));
  }

  validateTaskTransition(params: {
    fromStatus: TaskStatus;
    toStatus: TaskStatus;
    actorRoles: Set<WorkActorRole>;
    comment?: string | null;
    hasReviewer: boolean;
    rules: TaskWorkflowRuleConfig[];
    isSubtask?: boolean;
    isOverride?: boolean;
  }): void {
    const {
      fromStatus,
      toStatus,
      actorRoles,
      comment,
      hasReviewer,
      rules,
      isSubtask = false,
      isOverride = false,
    } = params;

    if (fromStatus === toStatus) {
      throw new BadRequestError(`Task is already in ${toStatus} status`);
    }

    if (isOverride) {
      const canOverride = OVERRIDE_ACTORS.some((role) => actorRoles.has(role));
      if (!canOverride) {
        throw new ForbiddenError(
          'Only a Department Head or Admin can perform a workflow override',
        );
      }
      if (!comment || !comment.trim()) {
        throw new BadRequestError(
          'A reason is required when performing a workflow override',
        );
      }
      if (toStatus === TaskStatus.APPROVED && actorRoles.has('ASSIGNEE')) {
        throw new ForbiddenError('Task assignees cannot approve their own task');
      }
      return;
    }

    if (
      isSubtask &&
      !hasReviewer &&
      fromStatus === TaskStatus.IN_PROGRESS &&
      toStatus === TaskStatus.APPROVED
    ) {
      const canFinishSubtask = EXECUTION_ACTORS.some((role) => actorRoles.has(role));
      if (!canFinishSubtask) {
        throw new ForbiddenError(
          'You do not have permission to complete this subtask',
        );
      }
      return;
    }

    const rule = rules.find(
      (r) =>
        r.fromStatus === fromStatus &&
        r.toStatus === toStatus &&
        r.isActive !== false,
    );

    if (!rule) {
      throw new BadRequestError(
        `Task transition from ${fromStatus} to ${toStatus} is not permitted by workflow`,
      );
    }

    const hasActorPermission = rule.allowedActors.some((role) => actorRoles.has(role));
    if (!hasActorPermission) {
      throw new ForbiddenError(
        `You do not have permission to move this task from ${fromStatus} to ${toStatus}`,
      );
    }

    if (rule.requiresComment && (!comment || !comment.trim())) {
      throw new BadRequestError(
        `A comment is required when moving a task from ${fromStatus} to ${toStatus}`,
      );
    }

    if (rule.requiresReviewer && !hasReviewer) {
      throw new BadRequestError(
        `A reviewer must be assigned before transitioning from ${fromStatus} to ${toStatus}`,
      );
    }

    if (
      fromStatus === TaskStatus.IN_REVIEW &&
      (toStatus === TaskStatus.APPROVED || toStatus === TaskStatus.CHANGES_REQUESTED) &&
      actorRoles.has('ASSIGNEE')
    ) {
      throw new ForbiddenError(
        'Task assignees cannot approve or request changes on their own task',
      );
    }

    if (toStatus === TaskStatus.APPROVED && (!isSubtask || hasReviewer)) {
      const canCompleteReviewedTask = REVIEW_ACTORS.some((role) => actorRoles.has(role));
      if (fromStatus !== TaskStatus.IN_REVIEW) {
        throw new ForbiddenError(
          'Tasks must go through In Review before completion',
        );
      }
      if (!canCompleteReviewedTask) {
        throw new ForbiddenError(
          'Only the assigned reviewer, team head, project manager, or admin can complete a reviewed task',
        );
      }
    }
  }
}
