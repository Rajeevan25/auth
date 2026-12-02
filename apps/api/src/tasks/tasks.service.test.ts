import { jest } from '@jest/globals';
import { RecurrenceFrequency, TaskDependencyType, TaskStatus, UserRole, WorkPriority } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError } from '../utils/errors';
import { FileStorageService } from '../work-access/file-storage.service';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkActorRole } from '../work-access/work-access.types';
import {
  DEFAULT_TASK_WORKFLOW_TRANSITIONS,
  WorkflowEngineService,
} from '../work-access/workflow-engine.service';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    projectTask: { create: fn(), update: fn(), findMany: fn() },
    taskParticipant: { createMany: fn(), deleteMany: fn() },
    taskLabel: { createMany: fn(), deleteMany: fn() },
    taskAuditLog: { create: fn() },
    taskDependency: { create: fn() },
    taskRecurrenceRule: { update: fn() },
    taskAttachment: { create: fn() },
  };

  const mockPrisma = {
    project: { findUnique: fn() },
    projectTeam: { findUnique: fn() },
    projectTask: { findUnique: fn(), findMany: fn(), count: fn(), update: fn() },
    taskDependency: { findMany: fn(), findUnique: fn(), delete: fn() },
    taskComment: { create: fn() },
    taskRecurrenceRule: { upsert: fn(), deleteMany: fn() },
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

  const mockFileStorage = {
    saveFile: fn(),
    readFile: fn(),
    deleteFile: fn(),
  };

  const workflowEngine = new WorkflowEngineService(mockPrisma as unknown as PrismaService);

  beforeEach(() => {
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockPrisma.workflowTransitionRule.findMany.mockResolvedValue([]);
    service = new TasksService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
      workflowEngine,
      mockFileStorage as unknown as FileStorageService,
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
            status: TaskStatus.TO_DO,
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
            status: TaskStatus.TO_DO,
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
          { toStatus: TaskStatus.COMPLETED },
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
        status: TaskStatus.REWORK_REQUIRED,
        estimatedHours: 8,
        actualHours: 4,
      });

      const res = await service.decideReview(
        't-1',
        { decision: 'REWORK', comment: 'Please add unit tests' },
        { userId: 'u-rev', role: UserRole.TEAM_LEAD },
      );

      expect(res.status).toBe(TaskStatus.REWORK_REQUIRED);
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
});
