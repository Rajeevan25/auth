import { jest } from '@jest/globals';
import { ProjectStatus, TaskStatus, WorkflowScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError } from '../utils/errors';
import { WorkActorRole } from './work-access.types';
import {
  DEFAULT_TASK_WORKFLOW_TRANSITIONS,
  WorkflowEngineService,
} from './workflow-engine.service';

describe('WorkflowEngineService', () => {
  let service: WorkflowEngineService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockPrisma = {
    workflowTransitionRule: {
      findMany: fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new WorkflowEngineService(mockPrisma as unknown as PrismaService);
  });

  describe('validateProjectTransition', () => {
    it('allows valid lifecycle progression by PM', () => {
      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.DRAFT,
          toStatus: ProjectStatus.PLANNING,
          actorRoles: new Set<WorkActorRole>(['PROJECT_MANAGER']),
        }),
      ).not.toThrow();
    });

    it('rejects invalid lifecycle jump such as DRAFT -> COMPLETED', () => {
      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.DRAFT,
          toStatus: ProjectStatus.COMPLETED,
          actorRoles: new Set<WorkActorRole>(['ADMIN']),
        }),
      ).toThrow(BadRequestError);
    });

    it('requires a reason for CANCELLED and REJECTED transitions', () => {
      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.PENDING_APPROVAL,
          toStatus: ProjectStatus.REJECTED,
          actorRoles: new Set<WorkActorRole>(['DEPT_HEAD']),
          reason: '   ',
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.ACTIVE,
          toStatus: ProjectStatus.CANCELLED,
          actorRoles: new Set<WorkActorRole>(['PROJECT_MANAGER']),
          reason: '',
        }),
      ).toThrow(BadRequestError);
    });

    it('restricts PENDING_APPROVAL approval/rejection to Dept Head, Sponsor, or Admin', () => {
      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.PENDING_APPROVAL,
          toStatus: ProjectStatus.ACTIVE,
          actorRoles: new Set<WorkActorRole>(['PROJECT_MANAGER']),
        }),
      ).toThrow(ForbiddenError);

      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.PENDING_APPROVAL,
          toStatus: ProjectStatus.ACTIVE,
          actorRoles: new Set<WorkActorRole>(['DEPT_HEAD']),
        }),
      ).not.toThrow();

      expect(() =>
        service.validateProjectTransition({
          fromStatus: ProjectStatus.PENDING_APPROVAL,
          toStatus: ProjectStatus.REJECTED,
          actorRoles: new Set<WorkActorRole>(['PROJECT_SPONSOR']),
          reason: 'Budget exceeds quarterly cap',
        }),
      ).not.toThrow();
    });
  });

  describe('getEffectiveTaskRules', () => {
    it('prefers project rules over department and global rules', async () => {
      mockPrisma.workflowTransitionRule.findMany.mockResolvedValueOnce([
        {
          scope: WorkflowScope.PROJECT,
          scopeId: 'proj-1',
          fromStatus: TaskStatus.READY,
          toStatus: TaskStatus.IN_PROGRESS,
          allowedActors: ['ASSIGNEE'],
          requiresComment: false,
          requiresReviewer: false,
          isActive: true,
        },
      ]);

      const rules = await service.getEffectiveTaskRules('proj-1', 'dept-1');
      expect(rules).toHaveLength(1);
      expect(rules[0].fromStatus).toBe(TaskStatus.READY);
      expect(mockPrisma.workflowTransitionRule.findMany).toHaveBeenCalledTimes(1);
    });

    it('falls back to default rules when no DB overrides exist', async () => {
      mockPrisma.workflowTransitionRule.findMany.mockResolvedValue([]);

      const rules = await service.getEffectiveTaskRules('proj-1', 'dept-1');
      expect(rules).toEqual(DEFAULT_TASK_WORKFLOW_TRANSITIONS);
      expect(mockPrisma.workflowTransitionRule.findMany).toHaveBeenCalledTimes(3);
    });
  });

  describe('validateTaskTransition', () => {
    it('enforces mandatory comment for BLOCKED and REWORK_REQUIRED', () => {
      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_PROGRESS,
          toStatus: TaskStatus.BLOCKED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          comment: '',
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.CHANGES_REQUESTED,
          actorRoles: new Set<WorkActorRole>(['REVIEWER']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          comment: 'Missing edge-case validation',
        }),
      ).not.toThrow();
    });

    it('enforces separation of duties when a reviewer is assigned', () => {
      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_PROGRESS,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
        }),
      ).toThrow(ForbiddenError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['REVIEWER']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
        }),
      ).not.toThrow();
    });

    it('requires top-level tasks to go through IN_REVIEW and allows self-managed subtasks to complete', () => {
      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_PROGRESS,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE']),
          hasReviewer: false,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          isSubtask: false,
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_PROGRESS,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE']),
          hasReviewer: false,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          isSubtask: true,
        }),
      ).not.toThrow();
    });

    it('blocks self-approval even if actor holds reviewer or team head role', () => {
      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['ASSIGNEE', 'TEAM_HEAD']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
        }),
      ).toThrow(ForbiddenError);
    });

    it('keeps DEPT_HEAD read-only by default and allows override only with a reason', () => {
      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['DEPT_HEAD']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
        }),
      ).toThrow(ForbiddenError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['DEPT_HEAD']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          isOverride: true,
          comment: '   ',
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        service.validateTaskTransition({
          fromStatus: TaskStatus.IN_REVIEW,
          toStatus: TaskStatus.APPROVED,
          actorRoles: new Set<WorkActorRole>(['DEPT_HEAD']),
          hasReviewer: true,
          rules: DEFAULT_TASK_WORKFLOW_TRANSITIONS,
          isOverride: true,
          comment: 'Reviewer on leave; approved by department head',
        }),
      ).not.toThrow();
    });
  });
});
