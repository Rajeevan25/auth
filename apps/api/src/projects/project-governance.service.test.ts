import { jest } from '@jest/globals';
import { MilestoneStatus, ProjectStatus, TaskStatus, UserRole } from '@prisma/client';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { ProjectGovernanceService } from './project-governance.service';

describe('ProjectGovernanceService', () => {
  let service: ProjectGovernanceService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    projectTask: { create: fn(), findMany: fn(), updateMany: fn() },
    projectMeetingActionItem: { update: fn() },
    projectClosureRecord: { update: fn() },
    project: { update: fn() },
    projectAuditLog: { create: fn() },
    sprint: { update: fn() },
  };

  const mockPrisma = {
    project: { findUnique: fn() },
    projectMilestone: { findMany: fn() },
    projectTask: { findMany: fn() },
    taskDependency: { findMany: fn() },
    taskReview: { findMany: fn() },
    sprint: { findMany: fn(), create: fn(), findUnique: fn() },
    projectRisk: { count: fn(), findMany: fn(), create: fn(), findUnique: fn(), update: fn(), delete: fn() },
    projectIssue: { count: fn(), findMany: fn(), create: fn(), findUnique: fn(), update: fn(), delete: fn() },
    projectChangeRequest: { count: fn(), findMany: fn(), create: fn(), findUnique: fn(), update: fn() },
    projectBaseline: { count: fn(), findMany: fn(), create: fn() },
    projectClosureRecord: { findUnique: fn(), upsert: fn() },
    projectMeeting: { findMany: fn(), create: fn() },
    projectMeetingActionItem: { findUnique: fn() },
    $transaction: fn(),
  };

  const mockWorkAccess = {
    canManageProject: fn(),
    canApproveProject: fn(),
  };

  const mockWorkScope = {
    assertCanViewProject: fn(),
  };

  const mockNumbering = {
    next: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkScope.assertCanViewProject.mockResolvedValue(undefined);
    mockWorkAccess.canManageProject.mockResolvedValue(true);
    mockWorkAccess.canApproveProject.mockResolvedValue(true);
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'p-1',
      code: 'ERP',
      name: 'ERP',
      status: ProjectStatus.ACTIVE,
      owningDepartmentId: 'd-1',
      projectManagerId: 'u-pm',
      sponsorId: 'u-sp',
      startDate: null,
      targetDate: null,
      budget: 100000,
      spentBudget: 25000,
    });
    service = new ProjectGovernanceService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
      mockWorkScope as unknown as WorkScopeService,
      mockNumbering as unknown as NumberingService,
    );
  });

  it('computes weighted milestone progress from APPROVED task hours', async () => {
    mockPrisma.projectMilestone.findMany.mockResolvedValue([
      {
        id: 'm-1',
        title: 'Design',
        weight: 1,
        status: MilestoneStatus.IN_PROGRESS,
        tasks: [{ status: TaskStatus.APPROVED, estimatedHours: 10 }],
      },
      {
        id: 'm-2',
        title: 'Build',
        weight: 3,
        status: MilestoneStatus.IN_PROGRESS,
        tasks: [
          { status: TaskStatus.APPROVED, estimatedHours: 10 },
          { status: TaskStatus.IN_PROGRESS, estimatedHours: 10 },
        ],
      },
    ]);
    mockPrisma.projectTask.findMany.mockResolvedValue([]);
    mockPrisma.projectRisk.count.mockResolvedValue(1);
    mockPrisma.projectIssue.count.mockResolvedValue(0);
    mockPrisma.projectChangeRequest.count.mockResolvedValue(1);

    const dash = await service.getProjectDashboard('p-1', {
      userId: 'u-pm',
      role: UserRole.MANAGER,
    });

    // (100 * 1 + 50 * 3) / 4 = 62.5 -> 63%
    expect(dash.weightedProgressPercent).toBe(63);
    expect(dash.governance.openRisks).toBe(1);
  });

  it('requires all 5 closure checklist items before confirming project closure', async () => {
    mockPrisma.projectClosureRecord.findUnique.mockResolvedValue({
      deliverablesConfirmed: true,
      criticalTasksApproved: true,
      issuesResolved: false,
      docsArchived: true,
      budgetReconciled: true,
    });

    await expect(
      service.confirmProjectClosure('p-1', { userId: 'u-pm', role: UserRole.MANAGER }),
    ).rejects.toThrow(BadRequestError);
  });

  it('creates an automatic baseline snapshot when a change request is approved', async () => {
    mockPrisma.projectChangeRequest.findUnique.mockResolvedValue({
      id: 'cr-1',
      projectId: 'p-1',
      changeCode: 'CR-0001',
      title: 'Extend deadline',
      status: 'PENDING',
    });
    mockPrisma.projectChangeRequest.update.mockResolvedValue({
      id: 'cr-1',
      status: 'APPROVED',
    });
    mockPrisma.projectMilestone.findMany.mockResolvedValue([]);
    mockPrisma.projectBaseline.count.mockResolvedValue(1);
    mockPrisma.projectBaseline.create.mockResolvedValue({ id: 'bl-2', version: 2 });

    await service.decideChangeRequest(
      'p-1',
      'cr-1',
      { decision: 'APPROVED', reviewComment: 'Approved by sponsor' },
      { userId: 'u-pm', role: UserRole.MANAGER },
    );

    expect(mockPrisma.projectBaseline.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: 'p-1',
          version: 2,
        }),
      }),
    );
  });

  it('computes sprint velocity and carries over incomplete tasks when completing a sprint', async () => {
    mockPrisma.sprint.findUnique.mockResolvedValue({
      id: 'sp-1',
      projectId: 'p-1',
      status: 'ACTIVE',
      velocityPoints: null,
    });
    mockTx.projectTask.findMany.mockResolvedValue([
      { id: 't-1', status: TaskStatus.APPROVED, storyPoints: 5 },
      { id: 't-2', status: TaskStatus.IN_PROGRESS, storyPoints: 3 },
    ]);
    mockTx.sprint.update.mockResolvedValue({
      id: 'sp-1',
      status: 'COMPLETED',
      velocityPoints: 5,
    });

    const updated = await service.updateSprint(
      'p-1',
      'sp-1',
      { status: 'COMPLETED', carryOverToSprintId: 'sp-2' },
      { userId: 'u-pm', role: UserRole.MANAGER },
    );

    expect(updated.velocityPoints).toBe(5);
    expect(mockTx.projectTask.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['t-2'] } },
        data: { sprintId: 'sp-2' },
      }),
    );
  });

  it('calculates delivery report metrics including rework rate and review turnaround', async () => {
    const t0 = new Date('2026-12-01T10:00:00.000Z');
    const t1 = new Date('2026-12-01T14:00:00.000Z');
    mockPrisma.projectTask.findMany.mockResolvedValue([
      { id: 't-1', status: TaskStatus.APPROVED, dueDate: null, estimatedHours: 10, actualHours: 8 },
      { id: 't-2', status: TaskStatus.IN_PROGRESS, dueDate: null, estimatedHours: 6, actualHours: 4 },
    ]);
    mockPrisma.projectMilestone.findMany.mockResolvedValue([]);
    mockPrisma.taskReview.findMany.mockResolvedValue([
      { decision: 'CHANGES_REQUESTED', submittedAt: t0, decidedAt: t1 },
      { decision: 'APPROVED', submittedAt: t0, decidedAt: t1 },
    ]);

    const report = await service.getDeliveryReport('p-1', {
      userId: 'u-pm',
      role: UserRole.MANAGER,
    });

    expect(report.plannedHours).toBe(16);
    expect(report.actualHours).toBe(12);
    expect(report.completionRate).toBe(50);
    expect(report.reworkRate).toBe(50);
    expect(report.avgReviewTurnaroundHours).toBe(4);
  });
});
