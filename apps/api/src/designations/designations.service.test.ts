import { jest } from '@jest/globals';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { DesignationsRepository } from './designations.repository';
import { DesignationsService } from './designations.service';

describe('DesignationsService', () => {
  let service: DesignationsService;

  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockRepository = {
    findAll: fn(),
    findById: fn(),
    findConflict: fn(),
    create: fn(),
    update: fn(),
    countActiveUsers: fn(),
  };

  beforeEach(() => {
    service = new DesignationsService(
      mockRepository as unknown as DesignationsRepository,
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
        designation: { id: 'desig-1', code: 'SENIOR', name: 'Senior' },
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
        name: 'Charlie Inactive',
        email: 'charlie@co.com',
        role: 'TEAM_LEAD',
        isActive: false,
        managerId: 'mgr-other',
        department: { id: 'dept-1', code: 'ENG', name: 'Engineering' },
        designation: { id: 'desig-1', code: 'SENIOR', name: 'Senior' },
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

    it('throws NotFoundError when designation does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);
      await expect(service.findById('missing')).rejects.toThrow(NotFoundError);
    });

    it('returns full member details including inactive users for HR_MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'desig-1',
        name: 'Senior',
        code: 'SENIOR',
        users: sampleUsers,
      });

      const result = await service.findById('desig-1', { userId: 'hr-1', role: 'HR_MANAGER' });
      expect((result as any).users).toHaveLength(2);
      expect((result as any).users[0].profile.phone).toBe('+1-555-0101');
      expect((result as any).users[0].profile.personalEmail).toBe('alice@gmail.com');
      expect((result as any).users[1].isActive).toBe(false);
    });

    it('returns full details for direct reports and work-only details for others for MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'desig-1',
        name: 'Senior',
        code: 'SENIOR',
        users: sampleUsers,
      });

      const result = await service.findById('desig-1', { userId: 'mgr-1', role: 'MANAGER' });
      const users = (result as any).users;
      expect(users).toHaveLength(2);
      expect(users[0].profile.phone).toBe('+1-555-0101');
      expect(users[1].profile.employeeCode).toBe('EMP002');
      expect(users[1].profile.phone).toBeUndefined();
      expect(users[1].profile.personalEmail).toBeUndefined();
    });

    it('returns work-only details for FINANCE_MANAGER', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'desig-1',
        name: 'Senior',
        code: 'SENIOR',
        users: sampleUsers,
      });

      const result = await service.findById('desig-1', { userId: 'fin-1', role: 'FINANCE_MANAGER' });
      const users = (result as any).users;
      expect(users).toHaveLength(2);
      expect(users[0].role).toBe('EMPLOYEE');
      expect(users[0].profile.employeeCode).toBe('EMP001');
      expect(users[0].profile.joiningDate).toBe('2024-01-10T00:00:00.000Z');
      expect(users[0].profile.phone).toBeUndefined();
    });

    it('returns only active users with basic directory fields for EMPLOYEE', async () => {
      mockRepository.findById.mockResolvedValue({
        id: 'desig-1',
        name: 'Senior',
        code: 'SENIOR',
        users: sampleUsers,
      });

      const result = await service.findById('desig-1', { userId: 'emp-1', role: 'EMPLOYEE' });
      const users = (result as any).users;
      expect(users).toHaveLength(1);
      expect(users[0]).toEqual({
        id: 'u-1',
        name: 'Alice Report',
        email: 'alice@co.com',
        department: { id: 'dept-1', code: 'ENG', name: 'Engineering' },
        designation: { id: 'desig-1', code: 'SENIOR', name: 'Senior' },
        manager: { id: 'mgr-1', name: 'Bob Manager', email: 'bob@co.com' },
        profile: { avatarUrl: 'https://img/alice.png', phone: '+1-555-0101' },
      });
      expect(users[0].role).toBeUndefined();
      expect(users[0].isActive).toBeUndefined();
    });
  });

  describe('create', () => {
    it('creates designation when name and code are unique', async () => {
      mockRepository.findConflict.mockResolvedValue(null);
      const created = { id: 'desig-1', name: 'Senior', code: 'SENIOR', level: 4, leaveQuota: 24 };
      mockRepository.create.mockResolvedValue(created);

      const result = await service.create({
        name: 'Senior',
        code: 'SENIOR',
        level: 4,
        leaveQuota: 24,
      });

      expect(result).toEqual(created);
    });

    it('throws ConflictError on duplicate name or code', async () => {
      mockRepository.findConflict.mockResolvedValue({ id: 'desig-1', name: 'Senior', code: 'SENIOR' });

      await expect(
        service.create({ name: 'Senior', code: 'SENIOR', level: 4, leaveQuota: 24 }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('deactivate', () => {
    it('blocks deactivation when active users hold the designation', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'desig-1', name: 'Senior', code: 'SENIOR' });
      mockRepository.countActiveUsers.mockResolvedValue(2);

      await expect(service.deactivate('desig-1')).rejects.toThrow(BadRequestError);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('deactivates designation when zero active users hold it', async () => {
      mockRepository.findById.mockResolvedValue({ id: 'desig-1', name: 'Senior', code: 'SENIOR' });
      mockRepository.countActiveUsers.mockResolvedValue(0);
      mockRepository.update.mockResolvedValue({ id: 'desig-1', isActive: false });

      const result = await service.deactivate('desig-1');
      expect(result).toEqual({ id: 'desig-1', isActive: false });
    });
  });
});
