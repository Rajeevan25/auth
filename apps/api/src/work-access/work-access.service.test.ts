import { jest } from '@jest/globals';
import { TaskParticipantRole, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';
import { WorkAccessService } from './work-access.service';

describe('WorkAccessService', () => {
  let service: WorkAccessService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockPrisma = {
    department: {
      findUnique: fn(),
      findMany: fn(),
    },
    leadershipAssignment: {
      findFirst: fn(),
      findMany: fn(),
    },
    projectTask: {
      findUnique: fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.leadershipAssignment.findFirst.mockResolvedValue(null);
    mockPrisma.leadershipAssignment.findMany.mockResolvedValue([]);
    service = new WorkAccessService(mockPrisma as unknown as PrismaService);
  });

  describe('isDepartmentHead', () => {
    it('returns true when user is direct department head', async () => {
      mockPrisma.department.findUnique.mockResolvedValue({
        headId: 'u-head',
        parentDepartmentId: null,
      });

      await expect(service.isDepartmentHead('u-head', 'dept-1')).resolves.toBe(true);
    });

    it('walks ancestors when includeAncestors is true', async () => {
      mockPrisma.department.findUnique
        .mockResolvedValueOnce({ headId: 'other', parentDepartmentId: 'dept-parent' })
        .mockResolvedValueOnce({ headId: 'u-parent-head', parentDepartmentId: null });

      await expect(
        service.isDepartmentHead('u-parent-head', 'dept-child', { includeAncestors: true }),
      ).resolves.toBe(true);
    });

    it('stops safely if department hierarchy contains a cycle', async () => {
      mockPrisma.department.findUnique
        .mockResolvedValueOnce({ headId: 'other-1', parentDepartmentId: 'dept-2' })
        .mockResolvedValueOnce({ headId: 'other-2', parentDepartmentId: 'dept-1' });

      await expect(
        service.isDepartmentHead('u-missing', 'dept-1', { includeAncestors: true }),
      ).resolves.toBe(false);
    });
  });

  describe('project & team authority checks', () => {
    it('allows ADMIN and SUPER_ADMIN to bypass ownership checks', async () => {
      const admin = { userId: 'u-admin', role: UserRole.ADMIN };
      const superAdmin = { userId: 'u-super', role: UserRole.SUPER_ADMIN };

      await expect(
        service.canApproveProject(admin, { owningDepartmentId: 'd1', sponsorId: 'other' }),
      ).resolves.toBe(true);
      await expect(
        service.canManageProject(superAdmin, { owningDepartmentId: 'd1', projectManagerId: 'other' }),
      ).resolves.toBe(true);
      expect(
        service.canManageTeamMembers(admin, { headId: 'other' }, { projectManagerId: 'other' }),
      ).toBe(true);
    });

    it('allows project sponsor or owning department head to approve project', async () => {
      const sponsor = { userId: 'u-sponsor', role: UserRole.MANAGER };
      const deptHead = { userId: 'u-dept-head', role: UserRole.MANAGER };
      const regular = { userId: 'u-emp', role: UserRole.EMPLOYEE };

      await expect(
        service.canApproveProject(sponsor, { owningDepartmentId: 'd1', sponsorId: 'u-sponsor' }),
      ).resolves.toBe(true);

      mockPrisma.department.findUnique.mockResolvedValue({
        headId: 'u-dept-head',
        parentDepartmentId: null,
      });
      await expect(
        service.canApproveProject(deptHead, { owningDepartmentId: 'd1', sponsorId: 'u-sponsor' }),
      ).resolves.toBe(true);

      mockPrisma.department.findUnique.mockResolvedValue({
        headId: 'u-dept-head',
        parentDepartmentId: null,
      });
      await expect(
        service.canApproveProject(regular, { owningDepartmentId: 'd1', sponsorId: 'u-sponsor' }),
      ).resolves.toBe(false);
    });

    it('restricts team member management & task assignment to PM, Team Head, or Admin', () => {
      const pm = { userId: 'u-pm', role: UserRole.MANAGER };
      const teamHead = { userId: 'u-th', role: UserRole.TEAM_LEAD };
      const dev = { userId: 'u-dev', role: UserRole.EMPLOYEE };

      const team = { headId: 'u-th' };
      const project = { projectManagerId: 'u-pm' };

      expect(service.canManageTeamMembers(pm, team, project)).toBe(true);
      expect(service.canManageTeamMembers(teamHead, team, project)).toBe(true);
      expect(service.canManageTeamMembers(dev, team, project)).toBe(false);

      expect(service.canAssignTasks(pm, team, project)).toBe(true);
      expect(service.canAssignTasks(teamHead, team, project)).toBe(true);
      expect(service.canAssignTasks(dev, team, project)).toBe(false);
    });
  });

  describe('resolveTaskActorRoles', () => {
    it('throws NotFoundError when task does not exist', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue(null);

      await expect(
        service.resolveTaskActorRoles({ userId: 'u-1', role: UserRole.EMPLOYEE }, 'missing'),
      ).rejects.toThrow(NotFoundError);
    });

    it('resolves all contextual roles for a task actor', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        assigneeId: 'u-1',
        reporterId: 'u-2',
        reviewerId: 'u-1',
        participants: [
          { role: TaskParticipantRole.COLLABORATOR },
          { role: TaskParticipantRole.WATCHER },
        ],
        team: {
          headId: 'u-2',
          members: [{ id: 'tm-1' }],
        },
        project: {
          projectManagerId: 'u-3',
          sponsorId: 'u-4',
          owningDepartment: { headId: 'u-5' },
        },
      });

      const roles = await service.resolveTaskActorRoles(
        { userId: 'u-1', role: UserRole.EMPLOYEE },
        't-1',
      );

      expect(Array.from(roles).sort()).toEqual([
        'ASSIGNEE',
        'COLLABORATOR',
        'REVIEWER',
        'TEAM_MEMBER',
        'WATCHER',
      ]);
    });

    it('grants REVIEWER role to TEAM_SUB_LEADER when delegated team.approve_tasks', async () => {
      mockPrisma.projectTask.findUnique.mockResolvedValue({
        id: 't-1',
        assigneeId: 'u-emp',
        reporterId: 'u-th',
        reviewerId: 'u-th',
        participants: [],
        team: { id: 'team-1', headId: 'u-th', subLeaderId: 'u-sub', members: [] },
        project: {
          projectManagerId: 'u-pm',
          sponsorId: null,
          owningDepartment: { headId: 'u-dh' },
        },
      });
      mockPrisma.leadershipAssignment.findMany.mockResolvedValue([
        { role: 'TEAM_SUB_LEADER', delegatedPerms: ['team.approve_tasks'] },
      ]);

      const roles = await service.resolveTaskActorRoles(
        { userId: 'u-sub', role: UserRole.EMPLOYEE },
        't-1',
      );

      expect(roles.has('TEAM_SUB_LEADER')).toBe(true);
      expect(roles.has('REVIEWER')).toBe(true);
    });
  });

  describe('cycle detection helpers', () => {
    it('detects self-parent and ancestor cycles in hierarchy', async () => {
      const parentMap: Record<string, string | null> = {
        'd-1': null,
        'd-2': 'd-1',
        'd-3': 'd-2',
      };
      const fetchParent = async (id: string) => parentMap[id] ?? null;

      await expect(service.detectHierarchyCycle('d-1', 'd-1', fetchParent)).resolves.toBe(true);
      await expect(service.detectHierarchyCycle('d-1', 'd-3', fetchParent)).resolves.toBe(true);
      await expect(service.detectHierarchyCycle('d-4', 'd-3', fetchParent)).resolves.toBe(false);
    });

    it('detects direct and transitive cycles in task dependencies', async () => {
      const deps: Record<string, string[]> = {
        't-2': ['t-1'],
        't-3': ['t-2'],
        't-4': [],
      };
      const fetchDeps = async (id: string) => deps[id] ?? [];

      await expect(service.detectDependencyCycle('t-1', 't-1', fetchDeps)).resolves.toBe(true);
      await expect(service.detectDependencyCycle('t-1', 't-3', fetchDeps)).resolves.toBe(true);
      await expect(service.detectDependencyCycle('t-1', 't-4', fetchDeps)).resolves.toBe(false);
    });
  });
});
