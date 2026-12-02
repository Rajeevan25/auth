import { jest } from '@jest/globals';
import { ProjectStatus, TaskStatus, TeamStatus, WorkPriority } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WorkspaceService } from './workspace.service';

describe('WorkspaceService', () => {
  let service: WorkspaceService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockPrisma = {
    projectTask: { findMany: fn() },
    projectTeamMember: { findMany: fn() },
    projectTeam: { findMany: fn() },
    project: { findMany: fn() },
  };

  beforeEach(() => {
    service = new WorkspaceService(mockPrisma as unknown as PrismaService);
  });

  describe('getDashboard', () => {
    it('computes task metrics, due today, overdue, upcoming deadlines, and project allocation', async () => {
      const now = new Date();
      const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const yesterdayUtc = new Date(todayUtc.getTime() - 24 * 60 * 60 * 1000);
      const inThreeDaysUtc = new Date(todayUtc.getTime() + 3 * 24 * 60 * 60 * 1000);

      mockPrisma.projectTask.findMany.mockResolvedValue([
        {
          id: 't-1',
          taskCode: 'ERP-101',
          name: 'Completed task',
          priority: WorkPriority.HIGH,
          status: TaskStatus.COMPLETED,
          dueDate: yesterdayUtc,
          project: { id: 'p-1', code: 'ERP', name: 'ERP' },
          team: null,
        },
        {
          id: 't-2',
          taskCode: 'ERP-102',
          name: 'Overdue task',
          priority: WorkPriority.CRITICAL,
          status: TaskStatus.IN_PROGRESS,
          dueDate: yesterdayUtc,
          project: { id: 'p-1', code: 'ERP', name: 'ERP' },
          team: null,
        },
        {
          id: 't-3',
          taskCode: 'ERP-103',
          name: 'Due today task',
          priority: WorkPriority.MEDIUM,
          status: TaskStatus.TO_DO,
          dueDate: todayUtc,
          project: { id: 'p-1', code: 'ERP', name: 'ERP' },
          team: null,
        },
        {
          id: 't-4',
          taskCode: 'ERP-104',
          name: 'Upcoming task',
          priority: WorkPriority.LOW,
          status: TaskStatus.IN_PROGRESS,
          dueDate: inThreeDaysUtc,
          project: { id: 'p-1', code: 'ERP', name: 'ERP' },
          team: null,
        },
      ]);

      mockPrisma.projectTeamMember.findMany.mockResolvedValue([
        {
          allocationPercent: 80,
          roleInTeam: 'ENGINEER',
          team: {
            id: 'team-1',
            code: 'CORE',
            name: 'Core API',
            status: TeamStatus.ACTIVE,
            headId: 'u-th',
            head: { id: 'u-th', name: 'Team Lead', email: 'tl@hrm.dev' },
            project: { id: 'p-1', code: 'ERP', name: 'ERP', status: ProjectStatus.IN_PROGRESS },
            _count: { members: 3 },
          },
        },
        {
          allocationPercent: 40,
          roleInTeam: 'SUPPORT',
          team: {
            id: 'team-2',
            code: 'OPS',
            name: 'Ops',
            status: TeamStatus.ACTIVE,
            headId: 'u-emp',
            head: { id: 'u-emp', name: 'Emp', email: 'emp@hrm.dev' },
            project: { id: 'p-2', code: 'OPS', name: 'OPS', status: ProjectStatus.ACTIVE },
            _count: { members: 2 },
          },
        },
      ]);
      mockPrisma.projectTeam.findMany.mockResolvedValue([]);

      const dash = await service.getDashboard('u-emp');

      expect(dash.metrics.totalAssignedTasks).toBe(4);
      expect(dash.metrics.inProgressTasks).toBe(2);
      expect(dash.metrics.completedTasks).toBe(1);
      expect(dash.metrics.overdueTasks).toBe(1);
      expect(dash.metrics.dueTodayTasks).toBe(1);
      expect(dash.metrics.totalAllocationPercent).toBe(120);
      expect(dash.metrics.isOverAllocated).toBe(true);
      expect(dash.upcomingDeadlines.map((d) => d.id)).toEqual(['t-3', 't-4']);
      expect(dash.teams).toHaveLength(2);
    });
  });

  describe('getMyProjects & getMyTeams', () => {
    it('returns assigned projects with role and task counts', async () => {
      mockPrisma.project.findMany.mockResolvedValue([
        {
          id: 'p-1',
          code: 'ERP-2026',
          name: 'ERP',
          status: ProjectStatus.IN_PROGRESS,
          priority: WorkPriority.HIGH,
          targetDate: null,
          projectManagerId: 'u-pm',
          sponsorId: 'u-sp',
          owningDepartment: { id: 'd-1', code: 'ENG', name: 'Engineering' },
          projectManager: { id: 'u-pm', name: 'PM', email: 'pm@hrm.dev' },
          tasks: [
            { id: 't-1', status: TaskStatus.COMPLETED },
            { id: 't-2', status: TaskStatus.IN_PROGRESS },
          ],
          _count: { teams: 2, milestones: 3 },
        },
      ]);

      const projects = await service.getMyProjects('u-pm');
      expect(projects[0].myRole).toBe('Project Manager');
      expect(projects[0].myAssignedTasks).toBe(2);
      expect(projects[0].myCompletedTasks).toBe(1);
    });
  });
});
