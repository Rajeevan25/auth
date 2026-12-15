import { jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { DepartmentsRepository } from './departments.repository';
import { DepartmentsService } from './departments.service';

describe('DepartmentsService', () => {
  let service: DepartmentsService;

  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockRepository = {
    findAll: fn(),
    findAllForTree: fn(),
    findById: fn(),
    findParentId: fn(),
    findConflict: fn(),
    create: fn(),
    update: fn(),
    countActiveUsers: fn(),
    countActiveSubDepartments: fn(),
    countActiveOwnedProjects: fn(),
  };

  const mockPrisma = {
    user: {
      findUnique: fn(),
    },
    department: {
      findUnique: fn(),
    },
  };

  const mockWorkAccess = {
    detectHierarchyCycle: fn(),
    isDepartmentHead: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockWorkAccess.isDepartmentHead.mockResolvedValue(false);
    service = new DepartmentsService(
      mockRepository as unknown as DepartmentsRepository,
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
    );
  });

  describe('findById', () => {
    const sampleUsers = [
      {
        id: 'u-1',
        name: 'Alice Report',
        email: 'alice@co.com',
        role: 'EMPLOYEE',
        isActive: true,
        managerId: 'mgr-1',
        department: { id: 'dept-1', code: 'ENG', name: 'Engineering' },
        designation: { id: 'desig-1', code: 'SWE', name: 'Software Engineer' },
        manager: { id: 'mgr-1', name: 'Bob Manager', email: 'bob@co.com' },
        profile: {
          avatarUrl: 'https://img/alice.png',
          employeeCode: 'EMP001',
          employmentType: 'FULL_TIME',
          workLocation: 'Remote',
          joiningDate: '2024-01-10T00:00:00.000Z',
          phone: '+1-555-0101',
          personalEmail: 'alice@gmail.com',
          city: 'Austin',
          country: 'USA',
          emergencyContactName: 'Jane',
          emergencyContactPhone: '+1-555-0199',
          emergencyContactRelation: 'Spouse',
        },
      },
      {
        id: 'u-2',
        name: 'Charlie Peer',
        email: 'charlie@co.com',
        role: 'TEAM_LEAD',
        isActive: false,
        managerId: 'mgr-other',
        department: { id: 'dept-1', code: 'ENG', name: 'Engineering' },
        designation: { id: 'desig-2', code: 'TL', name: 'Team Lead' },
        manager: { id: 'mgr-other', name: 'Other Mgr', email: 'other@co.com' },
        profile: {
          avatarUrl: null,
          employeeCode: 'EMP002',
          employmentType: 'CONTRACT',
          workLocation: 'NYC',
          joiningDate: '2023-05-01T00:00:00.000Z',
          phone: '+1-555-0202',
          personalEmail: 'charlie@gmail.com',
          city: 'New York',
          country: 'USA',
          emergencyContactName: 'Sam',
          emergencyContactPhone: '+1-555-0299',
          emergencyContactRelation: 'Sibling',
        },
      },
    ];

    it('returns department when found', async () => {
      const dept = { id: 'dept-1', name: 'Engineering', code: 'ENG', budget: 5000000 };
      mockRepository.findById.mockResolvedValue(dept);

      await expect(service.findById('dept-1')).resolves.toEqual(dept);
    });

    it('throws NotFoundError when department does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(NotFoundError);
    });

    it('returns full member details including inactive users for HR_MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
        users: sampleUsers,
      });

      const result = await service.findById('dept-1', { userId: 'hr-1', role: 'HR_MANAGER' });
      expect((result as any).users).toHaveLength(2);
      expect((result as any).users[0].profile.phone).toBe('+1-555-0101');
      expect((result as any).users[0].profile.personalEmail).toBe('alice@gmail.com');
      expect((result as any).users[0].profile.emergencyContactName).toBe('Jane');
      expect((result as any).users[1].isActive).toBe(false);
    });

    it('returns full details for direct reports and work-only details for other members for MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
        users: sampleUsers,
      });

      const result = await service.findById('dept-1', { userId: 'mgr-1', role: 'MANAGER' });
      const users = (result as any).users;
      expect(users).toHaveLength(2);
      expect(users[0].profile.phone).toBe('+1-555-0101');
      expect(users[0].profile.emergencyContactPhone).toBe('+1-555-0199');
      expect(users[1].profile.employeeCode).toBe('EMP002');
      expect(users[1].profile.workLocation).toBe('NYC');
      expect(users[1].profile.phone).toBeUndefined();
      expect(users[1].profile.personalEmail).toBeUndefined();
      expect(users[1].profile.emergencyContactName).toBeUndefined();
    });

    it('returns work-only details for FINANCE_MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
        users: sampleUsers,
      });

      const result = await service.findById('dept-1', { userId: 'fin-1', role: 'FINANCE_MANAGER' });
      const users = (result as any).users;
      expect(users).toHaveLength(2);
      expect(users[0].role).toBe('EMPLOYEE');
      expect(users[0].isActive).toBe(true);
      expect(users[0].profile.employeeCode).toBe('EMP001');
      expect(users[0].profile.workLocation).toBe('Remote');
      expect(users[0].profile.joiningDate).toBe('2024-01-10T00:00:00.000Z');
      expect(users[0].profile.phone).toBeUndefined();
      expect(users[0].profile.personalEmail).toBeUndefined();
    });

    it('returns only active users with basic directory fields for EMPLOYEE', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
        users: sampleUsers,
      });

      const result = await service.findById('dept-1', { userId: 'emp-1', role: 'EMPLOYEE' });
      const users = (result as any).users;
      expect(users).toHaveLength(1);
      expect(users[0]).toEqual({
        id: 'u-1',
        name: 'Alice Report',
        email: 'alice@co.com',
        department: { id: 'dept-1', code: 'ENG', name: 'Engineering' },
        designation: { id: 'desig-1', code: 'SWE', name: 'Software Engineer' },
        manager: { id: 'mgr-1', name: 'Bob Manager', email: 'bob@co.com' },
        profile: { avatarUrl: 'https://img/alice.png', phone: '+1-555-0101' },
      });
      expect(users[0].role).toBeUndefined();
      expect(users[0].isActive).toBeUndefined();
    });
  });

  describe('create', () => {
    it('creates department with extended metadata when name and code are unique', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      mockPrisma.department.findUnique.mockResolvedValue({ id: 'parent-1', isActive: true });
      const created = {
        id: 'dept-1',
        name: 'Engineering',
        code: 'ENG',
        budget: 5000000,
        costCenter: 'CC-ENG-050',
        branchLocation: 'HQ - Floor 4',
      };
      mockRepository.create.mockResolvedValue(created);

      const result = await service.create({
        name: 'Engineering',
        code: 'ENG',
        description: 'Software Engineering',
        parentDepartmentId: 'parent-1',
        budget: 5000000,
        budgetCurrency: 'LKR',
        branchLocation: 'HQ - Floor 4',
        costCenter: 'CC-ENG-050',
      });

      expect(result).toEqual(created);
      expect(mockRepository.create).toHaveBeenCalledWith({
        name: 'Engineering',
        code: 'ENG',
        description: 'Software Engineering',
        headId: null,
        parentDepartmentId: 'parent-1',
        budget: 5000000,
        budgetCurrency: 'LKR',
        branchLocation: 'HQ - Floor 4',
        costCenter: 'CC-ENG-050',
      });
    });

    it('throws ConflictError when name or code already exists', async () => {
      mockRepository.findConflict.mockResolvedValue({ id: 'dept-1', name: 'Engineering', code: 'ENG' });

      await expect(
        service.create({ name: 'Engineering', code: 'ENG' }),
      ).rejects.toThrow(ConflictError);
    });

    it('throws NotFoundError when headId user does not exist', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ name: 'Engineering', code: 'ENG', headId: 'user-missing' }),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws BadRequestError when headId user is inactive', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'user-1', isActive: false });

      await expect(
        service.create({ name: 'Engineering', code: 'ENG', headId: 'user-1' }),
      ).rejects.toThrow(BadRequestError);
    });

    it('throws NotFoundError when parentDepartmentId does not exist', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      mockPrisma.department.findUnique.mockResolvedValue(null);

      await expect(
        service.create({ name: 'Engineering', code: 'ENG', parentDepartmentId: 'missing-parent' }),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws BadRequestError when parentDepartmentId is inactive', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      mockPrisma.department.findUnique.mockResolvedValue({ id: 'parent-1', isActive: false });

      await expect(
        service.create({ name: 'Engineering', code: 'ENG', parentDepartmentId: 'parent-1' }),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('update', () => {
    it('rejects circular parentDepartmentId hierarchy', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'dept-1', name: 'ENG', code: 'ENG' });
      mockPrisma.department.findUnique.mockResolvedValue({ id: 'dept-2', isActive: true });
      mockWorkAccess.detectHierarchyCycle.mockResolvedValue(true);

      await expect(
        service.update('dept-1', { parentDepartmentId: 'dept-2' }),
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('deactivate', () => {
    it('blocks deactivation when active users belong to the department', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'dept-1', name: 'Engineering', code: 'ENG' });
      mockRepository.countActiveUsers.mockResolvedValue(3);
      mockRepository.countActiveSubDepartments.mockResolvedValue(0);
      mockRepository.countActiveOwnedProjects.mockResolvedValue(0);

      await expect(service.deactivate('dept-1')).rejects.toThrow(BadRequestError);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('blocks deactivation when active sub-departments exist', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'dept-1', name: 'Platform', code: 'PLAT' });
      mockRepository.countActiveUsers.mockResolvedValue(0);
      mockRepository.countActiveSubDepartments.mockResolvedValue(2);
      mockRepository.countActiveOwnedProjects.mockResolvedValue(0);

      await expect(service.deactivate('dept-1')).rejects.toThrow(BadRequestError);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('blocks deactivation when active owned projects exist', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'dept-1', name: 'Engineering', code: 'ENG' });
      mockRepository.countActiveUsers.mockResolvedValue(0);
      mockRepository.countActiveSubDepartments.mockResolvedValue(0);
      mockRepository.countActiveOwnedProjects.mockResolvedValue(1);

      await expect(service.deactivate('dept-1')).rejects.toThrow(BadRequestError);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('deactivates department when no active users, sub-departments, or owned projects exist', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'dept-1', name: 'Engineering', code: 'ENG' });
      mockRepository.countActiveUsers.mockResolvedValue(0);
      mockRepository.countActiveSubDepartments.mockResolvedValue(0);
      mockRepository.countActiveOwnedProjects.mockResolvedValue(0);
      mockRepository.update.mockResolvedValue({ id: 'dept-1', isActive: false });

      const result = await service.deactivate('dept-1');
      expect(result).toEqual({ id: 'dept-1', isActive: false, budget: null });
      expect(mockRepository.update).toHaveBeenCalledWith('dept-1', { isActive: false });
    });
  });
});
