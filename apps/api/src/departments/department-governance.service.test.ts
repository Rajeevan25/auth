import { jest } from '@jest/globals';
import {
  DepartmentObjectiveStatus,
  DepartmentRequestStatus,
  DepartmentRequestType,
  ProjectStatus,
  TaskStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkflowEngineService } from '../work-access/workflow-engine.service';
import { DepartmentGovernanceService } from './department-governance.service';
import { DepartmentsRepository } from './departments.repository';

describe('DepartmentGovernanceService', () => {
  let service: DepartmentGovernanceService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    project: { update: fn() },
    projectAuditLog: { create: fn() },
  };

  const mockPrisma = {
    department: { findUnique: fn(), findMany: fn() },
    user: { findUnique: fn(), findMany: fn() },
    departmentObjective: {
      findMany: fn(),
      findUnique: fn(),
      create: fn(),
      update: fn(),
      delete: fn(),
    },
    departmentRequest: {
      findMany: fn(),
      findUnique: fn(),
      create: fn(),
      update: fn(),
      count: fn(),
    },
    departmentAnnouncement: {
      findMany: fn(),
      findUnique: fn(),
      create: fn(),
      delete: fn(),
    },
    jobVacancy: { count: fn() },
    leaveRequest: { count: fn(), findMany: fn() },
    project: {
      findUnique: fn(),
      findMany: fn(),
    },
    projectTeam: {
      findMany: fn(),
    },
    $transaction: fn(),
  };

  const mockRepo = {
    findAllForTree: fn(),
  };

  const mockWorkAccess = {
    isAdmin: fn(),
    isDepartmentHead: fn(),
    canManageDepartmentObjectives: fn(),
    resolveProjectActorRoles: fn(),
  };

  const mockWorkScope = {
    assertCanViewDepartment: fn(),
  };

  const workflowEngine = new WorkflowEngineService(mockPrisma as unknown as PrismaService);

  beforeEach(() => {
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockPrisma.department.findUnique.mockResolvedValue({
      id: 'dept-1',
      name: 'Engineering',
      code: 'ENG',
      headId: 'u-head',
      budget: 5000000,
      budgetCurrency: 'LKR',
      isActive: true,
    });
    mockWorkScope.assertCanViewDepartment.mockResolvedValue(undefined);
    service = new DepartmentGovernanceService(
      mockPrisma as unknown as PrismaService,
      mockRepo as unknown as DepartmentsRepository,
      mockWorkAccess as unknown as WorkAccessService,
      mockWorkScope as unknown as WorkScopeService,
      workflowEngine,
    );
  });

  describe('getDepartmentTree', () => {
    it('nests child departments under their parent and sorts alphabetically', async () => {
      mockRepo.findAllForTree.mockResolvedValue([
        {
          id: 'd-plat',
          name: 'Platform',
          code: 'PLAT',
          description: null,
          parentDepartmentId: null,
          headId: null,
          budget: 5000000,
          budgetCurrency: 'LKR',
          branchLocation: 'HQ',
          costCenter: 'CC-01',
          isActive: true,
          createdAt: new Date(),
          head: null,
          _count: { users: 1, ownedProjects: 0, subDepartments: 2, objectives: 0 },
        },
        {
          id: 'd-it',
          name: 'IT',
          code: 'IT',
          description: null,
          parentDepartmentId: 'd-plat',
          headId: null,
          budget: 4500000,
          budgetCurrency: 'LKR',
          branchLocation: 'HQ',
          costCenter: 'CC-02',
          isActive: true,
          createdAt: new Date(),
          head: null,
          _count: { users: 2, ownedProjects: 1, subDepartments: 0, objectives: 2 },
        },
        {
          id: 'd-eng',
          name: 'Engineering',
          code: 'ENG',
          description: null,
          parentDepartmentId: 'd-plat',
          headId: null,
          budget: 6500000,
          budgetCurrency: 'LKR',
          branchLocation: 'HQ',
          costCenter: 'CC-03',
          isActive: true,
          createdAt: new Date(),
          head: null,
          _count: { users: 6, ownedProjects: 1, subDepartments: 0, objectives: 2 },
        },
      ]);

      const tree = await service.getDepartmentTree();
      expect(tree).toHaveLength(1);
      expect(tree[0].code).toBe('PLAT');
      expect(tree[0].children.map((c) => c.code)).toEqual(['ENG', 'IT']);
    });
  });

  describe('objectives authorization', () => {
    it('forbids non-head employee from creating an objective', async () => {
      mockWorkAccess.canManageDepartmentObjectives.mockResolvedValue(false);

      await expect(
        service.createObjective(
          'dept-1',
          {
            title: 'Ship v2',
            status: DepartmentObjectiveStatus.ON_TRACK,
            progressPercent: 10,
          },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('allows department head to create an objective', async () => {
      mockWorkAccess.canManageDepartmentObjectives.mockResolvedValue(true);
      mockPrisma.departmentObjective.create.mockResolvedValue({
        id: 'obj-1',
        departmentId: 'dept-1',
        title: 'Ship v2',
      });

      const res = await service.createObjective(
        'dept-1',
        {
          title: 'Ship v2',
          status: DepartmentObjectiveStatus.ON_TRACK,
          progressPercent: 25,
        },
        { userId: 'u-head', role: UserRole.MANAGER },
      );

      expect(res.id).toBe('obj-1');
    });
  });

  describe('assignProjectManager', () => {
    it('forbids non-head manager from assigning project manager', async () => {
      mockWorkAccess.isDepartmentHead.mockResolvedValue(false);

      await expect(
        service.assignProjectManager(
          'dept-1',
          'proj-1',
          { projectManagerId: 'u-pm' },
          { userId: 'u-other-mgr', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('assigns PM and writes ProjectAuditLog when called by department head', async () => {
      mockWorkAccess.isDepartmentHead.mockResolvedValue(true);
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        owningDepartmentId: 'dept-1',
        projectManagerId: null,
      });
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'u-pm',
        name: 'Team Manager',
        isActive: true,
      });
      mockTx.project.update.mockResolvedValue({
        id: 'proj-1',
        projectManagerId: 'u-pm',
      });

      const res = await service.assignProjectManager(
        'dept-1',
        'proj-1',
        { projectManagerId: 'u-pm' },
        { userId: 'u-head', role: UserRole.MANAGER },
      );

      expect(res.projectManagerId).toBe('u-pm');
      expect(mockTx.projectAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            projectId: 'proj-1',
            action: 'PROJECT_MANAGER_ASSIGNED',
          }),
        }),
      );
    });
  });

  describe('decideProjectApproval', () => {
    it('approves PENDING_APPROVAL project to ACTIVE and writes audit log', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        code: 'IT-SEC-01',
        name: 'Zero-Trust',
        status: ProjectStatus.PENDING_APPROVAL,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: 'u-sponsor',
      });
      mockWorkAccess.resolveProjectActorRoles.mockResolvedValue(new Set(['DEPT_HEAD']));
      mockTx.project.update.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.ACTIVE,
        budget: 1800000,
        spentBudget: 0,
      });

      const res = await service.decideProjectApproval(
        'dept-1',
        'proj-1',
        { decision: 'APPROVED', reason: 'Budget approved' },
        { userId: 'u-head', role: UserRole.MANAGER },
      );

      expect(res.status).toBe(ProjectStatus.ACTIVE);
      expect(mockTx.projectAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROJECT_APPROVED',
            fromStatus: ProjectStatus.PENDING_APPROVAL,
            toStatus: ProjectStatus.ACTIVE,
          }),
        }),
      );
    });

    it('rejects transition to REJECTED if reason is missing', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.PENDING_APPROVAL,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: 'u-sponsor',
      });
      mockWorkAccess.resolveProjectActorRoles.mockResolvedValue(new Set(['DEPT_HEAD']));

      await expect(
        service.decideProjectApproval(
          'dept-1',
          'proj-1',
          { decision: 'REJECTED', reason: '' },
          { userId: 'u-head', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('decideRequest', () => {
    it('requires reviewComment when rejecting and blocks deciding non-pending request', async () => {
      mockPrisma.departmentRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        departmentId: 'dept-1',
        type: DepartmentRequestType.BUDGET_CHANGE,
        status: DepartmentRequestStatus.PENDING,
      });
      mockWorkAccess.isDepartmentHead.mockResolvedValue(true);

      await expect(
        service.decideRequest(
          'req-1',
          { decision: 'REJECTED', reviewComment: '   ' },
          { userId: 'u-head', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);

      mockPrisma.departmentRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        departmentId: 'dept-1',
        status: DepartmentRequestStatus.APPROVED,
      });

      await expect(
        service.decideRequest(
          'req-1',
          { decision: 'APPROVED' },
          { userId: 'u-head', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('getDepartmentWorkload & getDepartmentPerformance', () => {
    it('detects over-allocated employees across multiple project teams', async () => {
      const yesterday = new Date(Date.now() - 48 * 3600 * 1000);
      mockPrisma.user.findMany.mockResolvedValue([
        {
          id: 'u-1',
          name: 'Junior Dev',
          email: 'junior@hrm.dev',
          role: UserRole.EMPLOYEE,
          designation: { id: 'des-1', name: 'Junior', code: 'JUNIOR' },
          teamMemberships: [
            {
              allocationPercent: 80,
              weeklyCapacityHours: 32,
              roleInTeam: 'ENGINEER',
              team: { id: 't-1', name: 'Core API', code: 'CORE', project: { id: 'p-1', code: 'ERP', name: 'ERP' } },
            },
            {
              allocationPercent: 40,
              weeklyCapacityHours: 16,
              roleInTeam: 'SUPPORT',
              team: { id: 't-2', name: 'Growth', code: 'GRW', project: { id: 'p-2', code: 'MKT', name: 'MKT' } },
            },
          ],
          assignedTasks: [
            {
              id: 'task-1',
              status: TaskStatus.IN_PROGRESS,
              dueDate: yesterday,
              estimatedHours: 12,
              actualHours: 4,
            },
          ],
        },
      ]);

      const workload = await service.getDepartmentWorkload('dept-1', {
        userId: 'u-head',
        role: UserRole.MANAGER,
      });
      expect(workload.summary.overAllocatedEmployees).toBe(1);
      expect(workload.employees[0].totalAllocationPercent).toBe(120);
      expect(workload.employees[0].isOverAllocated).toBe(true);
      expect(workload.employees[0].overdueTaskCount).toBe(1);
    });

    it('computes team completion and on-time rates accurately', async () => {
      mockPrisma.project.findMany.mockResolvedValue([
        { id: 'p-1', status: ProjectStatus.IN_PROGRESS },
      ]);
      mockPrisma.departmentObjective.findMany.mockResolvedValue([
        { progressPercent: 60, status: DepartmentObjectiveStatus.ON_TRACK },
        { progressPercent: 80, status: DepartmentObjectiveStatus.ON_TRACK },
      ]);
      mockPrisma.projectTeam.findMany.mockResolvedValue([
        {
          id: 't-1',
          code: 'CORE-API',
          name: 'Core API',
          status: 'ACTIVE',
          weeklyCapacityHours: 120,
          project: { id: 'p-1', code: 'ERP', name: 'ERP', status: ProjectStatus.IN_PROGRESS },
          head: { id: 'u-tl', name: 'Team Lead', email: 'tl@hrm.dev' },
          _count: { members: 3 },
          progressReports: [{ ragStatus: 'GREEN', createdAt: new Date() }],
          tasks: [
            {
              id: '1',
              status: TaskStatus.APPROVED,
              dueDate: new Date('2026-11-25T00:00:00.000Z'),
              completedAt: new Date('2026-11-24T10:00:00.000Z'),
              estimatedHours: 10,
              actualHours: 8,
            },
            {
              id: '2',
              status: TaskStatus.APPROVED,
              dueDate: new Date('2026-11-20T00:00:00.000Z'),
              completedAt: new Date('2026-11-22T10:00:00.000Z'),
              estimatedHours: 10,
              actualHours: 14,
            },
          ],
        },
      ]);

      const perf = await service.getDepartmentPerformance('dept-1', {
        userId: 'u-head',
        role: UserRole.MANAGER,
      });
      expect(perf.summary.objectivesAverageProgress).toBe(70);
      expect(perf.summary.overallCompletionRate).toBe(100);
      expect(perf.summary.overallOnTimeRate).toBe(50);
      expect(perf.teams[0].hoursVariance).toBe(2);
      expect(perf.teams[0].latestRagStatus).toBe('GREEN');
    });
  });

  describe('Phase 4 Department Workspace', () => {
    it('computes department operational dashboard metrics', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          id: 'u-1',
          profile: { joiningDate: new Date() },
          teamMemberships: [{ allocationPercent: 120 }],
        },
      ]);
      mockPrisma.project.findMany.mockResolvedValue([
        {
          id: 'p-1',
          status: ProjectStatus.ACTIVE,
          targetDate: null,
          budget: 100000,
          spentBudget: 25000,
          progressReports: [{ ragStatus: 'GREEN' }],
          tasks: [
            { id: 't-1', status: TaskStatus.IN_REVIEW, dueDate: null },
            { id: 't-2', status: TaskStatus.APPROVED, dueDate: null },
          ],
        },
      ]);
      mockPrisma.departmentRequest.count.mockResolvedValue(2);
      mockPrisma.jobVacancy.count.mockResolvedValue(1);
      mockPrisma.leaveRequest.count.mockResolvedValue(0);

      const dash = await service.getDepartmentDashboard('dept-1', {
        userId: 'u-head',
        role: UserRole.MANAGER,
      });

      expect(dash.people.totalActiveEmployees).toBe(1);
      expect(dash.people.overallocatedEmployees).toBe(1);
      expect(dash.projects.activeProjects).toBe(1);
      expect(dash.tasks.inReviewTasks).toBe(1);
      expect(dash.tasks.approvedTasks).toBe(1);
      expect(dash.attention.pendingRequests).toBe(2);
    });

    it('restricts posting announcements to Department Head, Deputy, or Admin', async () => {
      mockWorkAccess.isDepartmentHead.mockResolvedValue(false);

      await expect(
        service.createAnnouncement(
          'dept-1',
          { title: 'All hands', body: 'Friday at 3pm', isPinned: false },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });
  });
});
