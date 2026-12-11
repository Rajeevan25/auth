import { jest } from '@jest/globals';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';
import { WorkAccessService } from './work-access.service';
import { WorkScopeService } from './work-scope.service';

describe('WorkScopeService', () => {
  let service: WorkScopeService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockPrisma = {
    department: { findUnique: fn() },
    user: { findUnique: fn() },
    project: { count: fn() },
    projectTeam: { count: fn() },
    projectTask: { count: fn() },
  };

  const mockWorkAccess = {
    isAdmin: fn(),
    isDepartmentHead: fn(),
    getHeadedDepartmentIds: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockWorkAccess.getHeadedDepartmentIds.mockResolvedValue([]);
    service = new WorkScopeService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
    );
  });

  describe('assertCanViewDepartment', () => {
    it('allows an employee in the same department', async () => {
      mockPrisma.department.findUnique.mockResolvedValue({ id: 'dept-1' });
      mockPrisma.user.findUnique.mockResolvedValue({ departmentId: 'dept-1' });
      mockWorkAccess.isDepartmentHead.mockResolvedValue(false);

      await expect(
        service.assertCanViewDepartment('dept-1', {
          userId: 'u-1',
          role: UserRole.EMPLOYEE,
        }),
      ).resolves.toBeUndefined();
    });

    it('throws NotFoundError (404) when employee requests another department', async () => {
      mockPrisma.department.findUnique.mockResolvedValue({ id: 'dept-2' });
      mockPrisma.user.findUnique.mockResolvedValue({ departmentId: 'dept-1' });
      mockWorkAccess.isDepartmentHead.mockResolvedValue(false);

      await expect(
        service.assertCanViewDepartment('dept-2', {
          userId: 'u-1',
          role: UserRole.EMPLOYEE,
        }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('assertCanViewProject / Team / Task', () => {
    it('throws NotFoundError (404) when user has no visibility on a project', async () => {
      mockPrisma.project.count.mockResolvedValue(0);

      await expect(
        service.assertCanViewProject('proj-secret', {
          userId: 'u-1',
          role: UserRole.EMPLOYEE,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError (404) when user has no visibility on a team', async () => {
      mockPrisma.projectTeam.count.mockResolvedValue(0);

      await expect(
        service.assertCanViewTeam('team-secret', {
          userId: 'u-1',
          role: UserRole.EMPLOYEE,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError (404) when user has no visibility on a task', async () => {
      mockPrisma.projectTask.count.mockResolvedValue(0);

      await expect(
        service.assertCanViewTask('task-secret', {
          userId: 'u-1',
          role: UserRole.EMPLOYEE,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('includes team membership in task visibility so members see the whole team board', async () => {
      const where = await service.buildTaskVisibilityWhere({
        userId: 'u-emp',
        role: UserRole.EMPLOYEE,
      });

      expect(JSON.stringify(where)).toContain('members');
      expect(JSON.stringify(where)).toContain('u-emp');
    });
  });
});
