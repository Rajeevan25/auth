import { jest } from '@jest/globals';
import { RecurrenceFrequency, TaskDependencyType, TaskStatus, UserRole, WorkPriority } from '@prisma/client';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, ForbiddenError } from '../utils/errors';
import { FileStorageService } from '../work-access/file-storage.service';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkActorRole } from '../work-access/work-access.types';
import {
  DEFAULT_TASK_WORKFLOW_TRANSITIONS,
  WorkflowEngineService,
} from '../work-access/workflow-engine.service';
import { computeBoardRank } from './board-rank.util';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    projectTask: { create: fn(), update: fn(), findMany: fn() },
    taskParticipant: { createMany: fn(), deleteMany: fn() },
    taskLabel: { createMany: fn(), deleteMany: fn() },
    taskAuditLog: { create: fn() },
    taskStatusHistory: { create: fn() },
    taskReview: { count: fn(), create: fn(), findFirst: fn(), update: fn() },
    taskChecklist: { create: fn() },
    taskDependency: { create: fn() },
    taskRecurrenceRule: { update: fn() },
    taskAttachment: { create: fn() },
  };

  const mockPrisma = {
    project: { findUnique: fn() },
    projectTeam: { findUnique: fn() },
    projectTeamMember: { findUnique: fn() },
    projectTask: { findUnique: fn(), findMany: fn(), count: fn(), update: fn() },
    taskDependency: { findMany: fn(), findUnique: fn(), delete: fn() },
    taskComment: { create: fn() },
    taskRecurrenceRule: { upsert: fn(), deleteMany: fn() },
    taskChecklist: { count: fn(), create: fn(), findUnique: fn(), delete: fn() },
    taskChecklistItem: { count: fn(), create: fn(), findUnique: fn(), update: fn() },
    taskTemplate: { findMany: fn(), findUnique: fn(), create: fn() },
    teamBoardColumn: { findUnique: fn() },
    workflowTransitionRule: { findMany: fn() },
    user: { findUnique: fn() },
    $transaction: fn(),
  };

  const mockWorkAccess = {
    isAdmin: fn(),
    isDepartmentHead: fn(),
    canManageProject: fn(),
    canAssignTasks: fn(),
    resolveTaskActorRoles: fn(),
    detectDependencyCycle: fn(),
  };

  const mockWorkScope = {
    buildTaskVisibilityWhere: fn(),
    assertCanViewTask: fn(),
  };

  const mockFileStorage = {
    saveFile: fn(),
    readFile: fn(),
    deleteFile: fn(),
  };

  const mockNotifications = {
    notify: fn(),
  };

  const mockNumbering = {
    next: fn(),
  };

  const workflowEngine = new WorkflowEngineService(mockPrisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockPrisma.workflowTransitionRule.findMany.mockResolvedValue([]);
    mockWorkScope.buildTaskVisibilityWhere.mockResolvedValue({});
    mockWorkScope.assertCanViewTask.mockResolvedValue(undefined);
    mockNotifications.notify.mockResolvedValue(undefined);
    mockNumbering.next.mockResolvedValue('ERP-T0001');
    mockTx.taskReview.count.mockResolvedValue(0);
    mockTx.taskReview.findFirst.mockResolvedValue(null);
    service = new TasksService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
      mockWorkScope as unknown as WorkScopeService,
      workflowEngine,
      mockFileStorage as unknown as FileStorageService,
      mockNotifications as unknown as NotificationsService,
      mockNumbering as unknown as NumberingService,
    );
  });

  describe('createTask', () => {
    it('forbids regular employee without assignment rights from creating a task', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(false);
      mockWorkAccess.canAssignTasks.mockReturnValue(false);

      await expect(
        service.createTask(
          {
            projectId: 'p-1',
            name: 'Unauthorized task',
            collaboratorIds: [],
            watcherIds: [],
            labelIds: [],
            priority: WorkPriority.MEDIUM,
            status: TaskStatus.READY,
            isBillable: true,
          },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('rejects subtask nesting deeper than 3 levels', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockWorkAccess.canAssignTasks.mockReturnValue(true);
      mockPrisma.projectTask.findUnique
        .mockResolvedValueOnce({ id: 't-3', projectId: 'p-1', parentTaskId: 't-2' })
        .mockResolvedValueOnce({ parentTaskId: 't-1' })
        .mockResolvedValueOnce({ parentTaskId: null });

      await expect(
        service.createTask(
          {
            projectId: 'p-1',
            parentTaskId: 't-3',
            name: 'Level 4 subtask',
            collaboratorIds: [],
            watcherIds: [],
            labelIds: [],
            priority: WorkPriority.MEDIUM,
            status: TaskStatus.READY,
            isBillable: true,
          },
          { userId: 'u-pm', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('transitionTask & decideReview', () => {
    it('blocks COMPLETED transition when a BLOCKS dependency is incomplete', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        status: TaskStatus.IN_REVIEW,
        reviewerId: 'u-rev',
        parentTaskId: null,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: null,
      });
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['REVIEWER']));
      mockPrisma.taskDependency.findMany.mockResolvedValue([
        {
          dependsOnTask: { taskCode: 'ERP-100', name: 'Schema', status: TaskStatus.IN_PROGRESS },
        },
      ]);

      await expect(
        service.transitionTask(
          't-1',
          { toStatus: TaskStatus.APPROVED },
          { userId: 'u-rev', role: UserRole.TEAM_LEAD },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('requires a review comment when deciding REWORK and records a review note', async () => {
      await expect(
        service.decideReview(
          't-1',
          { decision: 'REWORK', comment: '' },
          { userId: 'u-rev', role: UserRole.TEAM_LEAD },
        ),
      ).rejects.toThrow(BadRequestError);

      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        status: TaskStatus.IN_REVIEW,
        reviewerId: 'u-rev',
        parentTaskId: null,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: null,
      });
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['REVIEWER']));
      mockTx.projectTask.update.mockResolvedValue({
        id: 't-1',
        status: TaskStatus.CHANGES_REQUESTED,
        estimatedHours: 8,
        actualHours: 4,
      });

      const res = await service.decideReview(
        't-1',
        { decision: 'REWORK', comment: 'Please add unit tests' },
        { userId: 'u-rev', role: UserRole.TEAM_LEAD },
      );

      expect(res.status).toBe(TaskStatus.CHANGES_REQUESTED);
      expect(mockPrisma.taskComment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isReviewNote: true }),
        }),
      );
    });
  });

  describe('dependencies & recurrence', () => {
    it('rejects circular task dependencies', async () => {
      mockPrisma.projectTask.findUnique
        .mockResolvedValueOnce({
          id: 't-1',
          projectId: 'p-1',
          project: { id: 'p-1', projectManagerId: 'u-pm' },
          team: { id: 'team-1', headId: 'u-th' },
        })
        .mockResolvedValueOnce({ id: 't-2', taskCode: 'T-2', name: 'Other' });
      mockWorkAccess.canAssignTasks.mockReturnValue(true);
      mockWorkAccess.detectDependencyCycle.mockResolvedValue(true);

      await expect(
        service.addDependency(
          't-1',
          { dependsOnTaskId: 't-2', type: TaskDependencyType.BLOCKS },
          { userId: 'u-th', role: UserRole.TEAM_LEAD },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('generates next recurring task occurrence and increments counter', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-tpl',
        projectId: 'p-1',
        teamId: 'team-1',
        taskCode: 'OPS-10',
        name: 'Weekly Backup Audit',
        description: 'Verify snapshots',
        assigneeId: 'u-dev',
        reviewerId: 'u-th',
        priority: WorkPriority.MEDIUM,
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        estimatedHours: 2,
        isBillable: false,
        templateRecurrenceRule: {
          id: 'rec-1',
          frequency: RecurrenceFrequency.WEEKLY,
          interval: 1,
          occurrencesCreated: 2,
          maxOccurrences: 10,
          isActive: true,
        },
        project: { id: 'p-1', code: 'OPS', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: { id: 'team-1', headId: 'u-th' },
      });
      mockTx.projectTask.create.mockResolvedValue({
        id: 't-gen-3',
        taskCode: 'OPS-10-R3',
        occurrenceIndex: 3,
      });

      const created = await service.generateNextOccurrence('t-tpl', {
        userId: 'u-th',
        role: UserRole.TEAM_LEAD,
      });

      expect(created.occurrenceIndex).toBe(3);
      expect(mockTx.taskRecurrenceRule.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rec-1' },
          data: expect.objectContaining({ occurrencesCreated: 3 }),
        }),
      );
    });

    it('uses default workflow rules when DB has no overrides', async () => {
      const result = await service.getWorkflowRules('p-1', 'd-1');
      expect(result.rules).toEqual(DEFAULT_TASK_WORKFLOW_TRANSITIONS);
    });
  });

  describe('Phase 0 security & subtask rules', () => {
    it('allows parent task assignee to create a self-assigned subtask', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(false);
      mockWorkAccess.canAssignTasks.mockReturnValue(false);
      mockPrisma.projectTask.findUnique.mockResolvedValueOnce({
        id: 't-parent',
        projectId: 'p-1',
        teamId: 'team-1',
        parentTaskId: null,
        assigneeId: 'u-emp',
        participants: [],
      });
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u-emp', name: 'Emp', isActive: true });
      mockPrisma.projectTask.count.mockResolvedValue(2);
      mockTx.projectTask.findMany.mockResolvedValue([]);
      mockTx.projectTask.create.mockResolvedValue({
        id: 't-sub',
        projectId: 'p-1',
        teamId: 'team-1',
        parentTaskId: 't-parent',
        assigneeId: 'u-emp',
        estimatedHours: null,
        actualHours: 0,
      });

      const created = await service.createTask(
        {
          projectId: 'p-1',
          parentTaskId: 't-parent',
          name: 'My subtask',
          collaboratorIds: [],
          watcherIds: [],
          labelIds: [],
          priority: WorkPriority.MEDIUM,
          status: TaskStatus.READY,
          isBillable: true,
        },
        { userId: 'u-emp', role: UserRole.EMPLOYEE },
      );

      expect(created.assigneeId).toBe('u-emp');
      expect(created.teamId).toBe('team-1');
    });

    it('forbids employee from assigning a subtask to another teammate', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(false);
      mockWorkAccess.canAssignTasks.mockReturnValue(false);
      mockPrisma.projectTask.findUnique.mockResolvedValueOnce({
        id: 't-parent',
        projectId: 'p-1',
        teamId: 'team-1',
        parentTaskId: null,
        assigneeId: 'u-emp',
        participants: [],
      });

      await expect(
        service.createTask(
          {
            projectId: 'p-1',
            parentTaskId: 't-parent',
            assigneeId: 'u-other',
            name: 'Delegated subtask',
            collaboratorIds: [],
            watcherIds: [],
            labelIds: [],
            priority: WorkPriority.MEDIUM,
            status: TaskStatus.READY,
            isBillable: true,
          },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('prevents assignee from changing reviewerId via requestReview', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        assigneeId: 'u-emp',
        reviewerId: 'u-th',
        status: TaskStatus.IN_PROGRESS,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: { id: 'team-1', headId: 'u-th' },
      });
      mockWorkAccess.canAssignTasks.mockReturnValue(false);
      mockWorkAccess.canManageProject.mockResolvedValue(false);

      await expect(
        service.requestReview(
          't-1',
          { reviewerId: 'u-emp', comment: 'Self review' },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('blocks submitting parent task for review when subtasks remain open', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        assigneeId: 'u-emp',
        reviewerId: 'u-th',
        parentTaskId: null,
        status: TaskStatus.IN_PROGRESS,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: { id: 'team-1', headId: 'u-th' },
      });
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['ASSIGNEE']));
      mockPrisma.projectTask.count.mockResolvedValue(1);

      await expect(
        service.transitionTask(
          't-1',
          { toStatus: TaskStatus.IN_REVIEW, isOverride: false },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('blocks READY -> IN_PROGRESS when a BLOCKS dependency is not APPROVED', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-2',
        projectId: 'p-1',
        assigneeId: 'u-emp',
        reviewerId: 'u-th',
        parentTaskId: null,
        status: TaskStatus.READY,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: { id: 'team-1', headId: 'u-th' },
      });
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['ASSIGNEE']));
      mockPrisma.taskDependency.findMany.mockResolvedValue([
        { dependsOnTask: { taskCode: 'ERP-T0001', name: 'Schema', status: TaskStatus.IN_PROGRESS } },
      ]);

      await expect(
        service.transitionTask(
          't-2',
          { toStatus: TaskStatus.IN_PROGRESS, isOverride: false },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('creates a TaskReview round and TaskStatusHistory when submitting for review', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        taskCode: 'ERP-T0001',
        name: 'Build UI',
        assigneeId: 'u-emp',
        reviewerId: 'u-th',
        parentTaskId: null,
        status: TaskStatus.IN_PROGRESS,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: { id: 'team-1', headId: 'u-th' },
      });
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['ASSIGNEE']));
      mockPrisma.projectTask.count.mockResolvedValue(0);
      mockTx.projectTask.update.mockResolvedValue({
        id: 't-1',
        status: TaskStatus.IN_REVIEW,
        estimatedHours: 4,
        actualHours: 3,
      });

      await service.transitionTask(
        't-1',
        { toStatus: TaskStatus.IN_REVIEW, comment: 'Ready for review' },
        { userId: 'u-emp', role: UserRole.EMPLOYEE },
      );

      expect(mockTx.taskStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            fromStatus: TaskStatus.IN_PROGRESS,
            toStatus: TaskStatus.IN_REVIEW,
          }),
        }),
      );
      expect(mockTx.taskReview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            roundNumber: 1,
            submittedById: 'u-emp',
            reviewerId: 'u-th',
          }),
        }),
      );
      expect(mockNotifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'TASK_SUBMITTED_FOR_REVIEW',
          userIds: ['u-th'],
        }),
      );
    });

    it('creates a checklist with items and toggles item completion', async () => {
      mockWorkAccess.resolveTaskActorRoles.mockResolvedValue(new Set<WorkActorRole>(['ASSIGNEE']));
      mockPrisma.taskChecklist.count.mockResolvedValue(0);
      mockPrisma.taskChecklist.create.mockResolvedValue({
        id: 'cl-1',
        taskId: 't-1',
        title: 'Definition of Done',
        items: [{ id: 'cli-1', label: 'Unit tests', isCompleted: false }],
      });

      const cl = await service.createChecklist(
        't-1',
        { title: 'Definition of Done', items: ['Unit tests'] },
        { userId: 'u-emp', role: UserRole.EMPLOYEE },
      );
      expect(cl.items).toHaveLength(1);

      mockPrisma.taskChecklistItem.findUnique.mockResolvedValue({
        id: 'cli-1',
        checklist: { taskId: 't-1' },
      });
      mockPrisma.taskChecklistItem.update.mockResolvedValue({
        id: 'cli-1',
        isCompleted: true,
      });

      const toggled = await service.toggleChecklistItem(
        't-1',
        'cli-1',
        { isCompleted: true },
        { userId: 'u-emp', role: UserRole.EMPLOYEE },
      );
      expect(toggled.isCompleted).toBe(true);
    });

    it('allows employee to delegate subtask to teammate when team.allowMemberSubtaskDelegation is true', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(false);
      mockWorkAccess.canAssignTasks.mockReturnValue(false);
      mockPrisma.projectTask.findUnique.mockResolvedValueOnce({
        id: 't-parent',
        projectId: 'p-1',
        teamId: 'team-1',
        parentTaskId: null,
        assigneeId: 'u-emp',
        team: { allowMemberSubtaskDelegation: true },
        participants: [],
      });
      mockPrisma.projectTeamMember.findUnique.mockResolvedValue({ isActive: true });
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u-other', name: 'Other', isActive: true });
      mockTx.projectTask.findMany.mockResolvedValue([]);
      mockTx.projectTask.create.mockResolvedValue({
        id: 't-sub',
        projectId: 'p-1',
        teamId: 'team-1',
        parentTaskId: 't-parent',
        assigneeId: 'u-other',
        estimatedHours: null,
        actualHours: 0,
      });

      const created = await service.createTask(
        {
          projectId: 'p-1',
          parentTaskId: 't-parent',
          assigneeId: 'u-other',
          name: 'Delegated subtask',
          collaboratorIds: [],
          watcherIds: [],
          labelIds: [],
          priority: WorkPriority.MEDIUM,
          status: TaskStatus.READY,
          isBillable: true,
        },
        { userId: 'u-emp', role: UserRole.EMPLOYEE },
      );

      expect(created.assigneeId).toBe('u-other');
    });

    it('computes lexicographical boardRank midpoints and enforces optimistic locking on moveTask', async () => {
      const mid = computeBoardRank('a', 'z');
      expect(mid > 'a' && mid < 'z').toBe(true);
      const tightMid = computeBoardRank('a', 'b');
      expect(tightMid > 'a' && tightMid < 'b').toBe(true);

      mockPrisma.projectTask.findUnique.mockResolvedValueOnce({
        id: 't-1',
        projectId: 'p-1',
        status: TaskStatus.READY,
        version: 3,
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
        team: null,
      });

      await expect(
        service.moveTask(
          't-1',
          { toStatus: TaskStatus.IN_PROGRESS, version: 2 },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ConflictError);
    });

    it('instantiates parent tasks, subtasks, and checklists from a TaskTemplate', async () => {
      mockPrisma.taskTemplate.findUnique.mockResolvedValue({
        id: 'tpl-1',
        name: 'API Endpoint',
        defaultPriority: WorkPriority.HIGH,
        isActive: true,
        items: [
          {
            title: 'Build endpoint',
            description: null,
            acceptanceCriteria: null,
            estimatedHours: 8,
            isSubtask: false,
            checklistItemsJson: ['Add Zod DTO'],
          },
          {
            title: 'Write unit tests',
            description: null,
            acceptanceCriteria: null,
            estimatedHours: 4,
            isSubtask: true,
            checklistItemsJson: [],
          },
        ],
      });
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        code: 'ERP',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockWorkAccess.canAssignTasks.mockReturnValue(true);
      mockTx.projectTask.create
        .mockResolvedValueOnce({ id: 't-new-1', taskCode: 'ERP-T0001', name: 'Build endpoint' })
        .mockResolvedValueOnce({ id: 't-new-2', taskCode: 'ERP-T0002', name: 'Write unit tests' });

      const res = await service.instantiateTemplate(
        'tpl-1',
        { projectId: 'p-1' },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(res.createdCount).toBe(2);
      expect(mockTx.taskChecklist.create).toHaveBeenCalledTimes(1);
    });
  });
});
