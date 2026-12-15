import { jest } from '@jest/globals';
import { ProjectStatus, RagStatus, TaskStatus, TeamStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictError, ForbiddenError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { TeamsService } from './teams.service';

describe('TeamsService', () => {
  let service: TeamsService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    projectTeam: { create: fn(), update: fn() },
    projectTeamMember: { upsert: fn(), update: fn(), count: fn() },
    projectMember: { upsert: fn(), deleteMany: fn() },
    teamActivityLog: { create: fn() },
    teamProgressReport: { create: fn(), update: fn() },
  };

  const mockPrisma = {
    project: { findUnique: fn() },
    projectTeam: { findUnique: fn(), findMany: fn() },
    projectTeamMember: { findUnique: fn(), findMany: fn() },
    projectTask: { findMany: fn() },
    timesheet: { findMany: fn() },
    timeEntry: { findMany: fn() },
    teamProgressReport: { findFirst: fn(), findMany: fn(), findUnique: fn() },
    teamActivityLog: { findMany: fn() },
    user: { findUnique: fn() },
    $transaction: fn(),
  };

  const mockWorkAccess = {
    isAdmin: fn(),
    canManageProject: fn(),
    canAssignTeamHead: fn(),
    canManageTeamMembers: fn(),
  };

  const mockWorkScope = {
    buildTeamVisibilityWhere: fn(),
    assertCanViewTeam: fn(),
  };

  beforeEach(() => {
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockWorkScope.buildTeamVisibilityWhere.mockResolvedValue({});
    mockWorkScope.assertCanViewTeam.mockResolvedValue(undefined);
    service = new TeamsService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
      mockWorkScope as unknown as WorkScopeService,
    );
  });

  describe('createTeam', () => {
    it('rejects unauthorized user from creating a team', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(false);

      await expect(
        service.createTeam(
          {
            projectId: 'p-1',
            name: 'Core API',
            code: 'CORE-API',
            status: TeamStatus.ACTIVE,
            weeklyCapacityHours: 120,
          },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('rejects duplicate team code within the same project', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockPrisma.projectTeam.findUnique.mockResolvedValue({ id: 't-existing' });

      await expect(
        service.createTeam(
          {
            projectId: 'p-1',
            name: 'Core API',
            code: 'CORE-API',
            status: TeamStatus.ACTIVE,
            weeklyCapacityHours: 120,
          },
          { userId: 'u-pm', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(ConflictError);
    });

    it('creates team, enrolls head in team & projectMember, and logs TEAM_CREATED', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'p-1',
        owningDepartmentId: 'd-1',
        projectManagerId: 'u-pm',
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockPrisma.projectTeam.findUnique.mockResolvedValue(null);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'u-th',
        name: 'Team Lead',
        isActive: true,
      });
      mockTx.projectTeam.create.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        name: 'Core API',
        code: 'CORE-API',
        weeklyCapacityHours: 120,
      });

      const team = await service.createTeam(
        {
          projectId: 'p-1',
          name: 'Core API',
          code: 'CORE-API',
          headId: 'u-th',
          status: TeamStatus.ACTIVE,
          weeklyCapacityHours: 120,
        },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(team.id).toBe('t-1');
      expect(mockTx.projectTeamMember.upsert).toHaveBeenCalled();
      expect(mockTx.projectMember.upsert).toHaveBeenCalled();
      expect(mockTx.teamActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'TEAM_CREATED' }),
        }),
      );
    });
  });

  describe('addTeamMember & over-allocation warning', () => {
    it('syncs ProjectMember and returns over-allocation warning when total > 100%', async () => {
      mockPrisma.projectTeam.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        headId: 'u-th',
        project: { id: 'p-1', projectManagerId: 'u-pm' },
      });
      mockWorkAccess.canManageTeamMembers.mockReturnValue(true);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'u-dev',
        name: 'Junior Dev',
        isActive: true,
      });
      mockTx.projectTeamMember.upsert.mockResolvedValue({
        id: 'ptm-1',
        teamId: 't-1',
        userId: 'u-dev',
        allocationPercent: 80,
        weeklyCapacityHours: 32,
        user: { id: 'u-dev', name: 'Junior Dev', email: 'junior@hrm.dev', role: UserRole.EMPLOYEE },
      });
      mockPrisma.projectTeamMember.findMany.mockResolvedValue([
        { allocationPercent: 80 },
        { allocationPercent: 40 },
      ]);

      const result = await service.addTeamMember(
        't-1',
        { userId: 'u-dev', roleInTeam: 'ENGINEER', allocationPercent: 80, weeklyCapacityHours: 32 },
        { userId: 'u-th', role: UserRole.TEAM_LEAD },
      );

      expect(mockTx.projectMember.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { projectId_userId: { projectId: 'p-1', userId: 'u-dev' } },
        }),
      );
      expect(result.allocationWarning).toEqual(
        expect.objectContaining({
          overAllocated: true,
          totalAllocationPercent: 120,
        }),
      );
    });
  });

  describe('getTeamTimesheets & progress reports', () => {
    it('aggregates project hours and weekly timesheet status for team members', async () => {
      mockPrisma.projectTeam.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        headId: 'u-th',
        project: { id: 'p-1', code: 'ERP-2026', name: 'ERP' },
      });
      mockPrisma.projectTeamMember.findMany.mockResolvedValue([
        {
          userId: 'u-dev',
          roleInTeam: 'ENGINEER',
          user: { id: 'u-dev', name: 'Junior Dev', email: 'junior@hrm.dev', role: UserRole.EMPLOYEE },
        },
      ]);
      mockPrisma.timesheet.findMany.mockResolvedValue([
        { userId: 'u-dev', status: 'SUBMITTED', totalMinutes: 2400, billableMinutes: 1800 },
      ]);
      mockPrisma.timeEntry.findMany.mockResolvedValue([
        { userId: 'u-dev', totalMinutes: 480, isBillable: true },
        { userId: 'u-dev', totalMinutes: 120, isBillable: false },
      ]);

      const res = await service.getTeamTimesheets(
        't-1',
        { userId: 'u-th', role: UserRole.TEAM_LEAD },
        '2026-12-01',
      );
      expect(res.totalProjectHours).toBe(10);
      expect(res.members[0].projectHours).toBe(10);
      expect(res.members[0].projectBillableHours).toBe(8);
      expect(res.members[0].totalWeeklyHours).toBe(40);
      expect(res.members[0].timesheetStatus).toBe('SUBMITTED');
    });

    it('submits and acknowledges a progress report with snapshot metrics', async () => {
      mockPrisma.projectTeam.findUnique.mockResolvedValue({
        id: 't-1',
        projectId: 'p-1',
        headId: 'u-th',
        project: { id: 'p-1', projectManagerId: 'u-pm', status: ProjectStatus.IN_PROGRESS },
      });
      mockPrisma.projectTask.findMany.mockResolvedValue([
        {
          id: 'task-1',
          status: TaskStatus.APPROVED,
          dueDate: null,
          completedAt: null,
          estimatedHours: 8,
          actualHours: 8,
        },
      ]);
      mockPrisma.teamProgressReport.findFirst.mockResolvedValue(null);
      mockTx.teamProgressReport.create.mockResolvedValue({
        id: 'rep-1',
        teamId: 't-1',
        ragStatus: RagStatus.GREEN,
        summary: 'On schedule',
      });

      const report = await service.createProgressReport(
        't-1',
        {
          periodStart: '2026-11-24',
          periodEnd: '2026-11-30',
          ragStatus: RagStatus.GREEN,
          summary: 'On schedule',
        },
        { userId: 'u-th', role: UserRole.TEAM_LEAD },
      );

      expect(report.id).toBe('rep-1');
      expect(mockTx.teamActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'PROGRESS_REPORT_SUBMITTED' }),
        }),
      );

      mockPrisma.teamProgressReport.findUnique.mockResolvedValue({
        id: 'rep-1',
        teamId: 't-1',
        project: { id: 'p-1', owningDepartmentId: 'd-1', projectManagerId: 'u-pm' },
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockTx.teamProgressReport.update.mockResolvedValue({
        id: 'rep-1',
        acknowledgedById: 'u-pm',
      });

      const acked = await service.acknowledgeProgressReport('rep-1', {
        userId: 'u-pm',
        role: UserRole.MANAGER,
      });
      expect(acked.acknowledgedById).toBe('u-pm');
    });
  });
});
