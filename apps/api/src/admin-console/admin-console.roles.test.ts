import { jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PermissionScope, UserRole } from '@prisma/client';
import { PermissionCacheService } from '../auth/permission-cache.service';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminConsoleService } from './admin-console.service';

describe('AdminConsoleService — Custom Roles & RBAC', () => {
  let service: AdminConsoleService;
  let permissionCache: PermissionCacheService;

  const mockAudit = {
    log: jest.fn<(...args: any[]) => Promise<void>>().mockResolvedValue(undefined),
  };

  const mockPrisma = {
    role: {
      findUnique: jest.fn<(...args: any[]) => any>(),
      findMany: jest.fn<(...args: any[]) => any>(),
      create: jest.fn<(...args: any[]) => any>(),
      update: jest.fn<(...args: any[]) => any>(),
      delete: jest.fn<(...args: any[]) => any>(),
    },
    permission: {
      findMany: jest.fn<(...args: any[]) => any>(),
    },
    rolePermission: {
      createMany: jest.fn<(...args: any[]) => any>(),
      deleteMany: jest.fn<(...args: any[]) => any>(),
      create: jest.fn<(...args: any[]) => any>(),
    },
    userRoleAssignment: {
      findMany: jest.fn<(...args: any[]) => any>(),
      deleteMany: jest.fn<(...args: any[]) => any>(),
      createMany: jest.fn<(...args: any[]) => any>(),
    },
    user: {
      findUnique: jest.fn<(...args: any[]) => any>(),
      findMany: jest.fn<(...args: any[]) => any>(),
      count: jest.fn<(...args: any[]) => any>(),
    },
    $transaction: jest.fn<(...args: any[]) => any>(),
  };

  const adminActor = {
    userId: 'admin-1',
    email: 'admin@hrm.dev',
    role: UserRole.ADMIN,
  };
  const superAdminActor = {
    userId: 'sa-1',
    email: 'superadmin@hrm.dev',
    role: UserRole.SUPER_ADMIN,
  };
  const hrActor = {
    userId: 'hr-1',
    email: 'hr@hrm.dev',
    role: UserRole.HR_MANAGER,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    permissionCache = new PermissionCacheService();
    mockPrisma.$transaction.mockImplementation(async (arg: any) => {
      if (typeof arg === 'function') return arg(mockPrisma);
      return Promise.all(arg);
    });
    service = new AdminConsoleService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
      permissionCache,
    );
  });

  it('rejects non-Admin/SuperAdmin actors from creating custom roles', async () => {
    await expect(
      service.createCustomRole({ code: 'IT_AUDITOR', name: 'IT Auditor' }, hrActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents ADMIN from creating custom roles with reserved UserRole codes or level >= 90', async () => {
    await expect(
      service.createCustomRole({ code: 'HR_MANAGER', name: 'Fake HR' }, adminActor),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createCustomRole({ code: 'HIGH_ROLE', name: 'Too High', level: 95 }, adminActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents ADMIN from assigning system.* permissions when creating or updating custom roles', async () => {
    mockPrisma.role.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.createCustomRole(
        {
          code: 'SYS_WATCHER',
          name: 'Sys Watcher',
          permissions: [{ key: 'system.settings.write', scope: PermissionScope.ALL }],
        },
        adminActor,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates a custom role with scoped permissions for ADMIN', async () => {
    mockPrisma.role.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'role-custom-1',
        code: 'IT_AUDITOR',
        name: 'IT Auditor',
        isSystem: false,
        isActive: true,
        level: 30,
        permissions: [
          { scope: PermissionScope.ALL, permission: { key: 'admin.audit.read' } },
        ],
        users: [],
      });
    mockPrisma.permission.findMany.mockResolvedValue([
      { id: 'perm-1', key: 'admin.audit.read' },
    ]);
    mockPrisma.role.create.mockResolvedValue({
      id: 'role-custom-1',
      code: 'IT_AUDITOR',
      name: 'IT Auditor',
      isSystem: false,
      isActive: true,
      level: 30,
    });

    const created = await service.createCustomRole(
      {
        code: 'it auditor',
        name: 'IT Auditor',
        level: 30,
        permissions: [{ key: 'admin.audit.read', scope: PermissionScope.ALL }],
      },
      adminActor,
    );

    expect(created.code).toBe('IT_AUDITOR');
    expect(mockPrisma.rolePermission.createMany).toHaveBeenCalledWith({
      data: [
        {
          roleId: 'role-custom-1',
          permissionId: 'perm-1',
          scope: PermissionScope.ALL,
        },
      ],
    });
  });

  it('blocks ADMIN from editing, deactivating, or changing permissions of system roles, while allowing SUPER_ADMIN', async () => {
    const hrSystemRole = {
      id: 'sys-hr',
      code: 'HR_MANAGER',
      name: 'HR Manager',
      isSystem: true,
      isActive: true,
      level: 80,
      permissions: [],
    };
    mockPrisma.role.findUnique.mockResolvedValue(hrSystemRole);

    await expect(
      service.updateRole('sys-hr', { name: 'Changed' }, adminActor),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateRoleStatus('sys-hr', false, adminActor),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateRolePermissions('sys-hr', { permissionKeys: ['payroll.read'] }, adminActor),
    ).rejects.toThrow(ForbiddenException);

    // SUPER_ADMIN can update system role permissions
    mockPrisma.permission.findMany.mockResolvedValue([{ id: 'p-1', key: 'payroll.read' }]);
    mockPrisma.userRoleAssignment.findMany.mockResolvedValue([]);
    mockPrisma.user.findMany.mockResolvedValue([]);
    const res = await service.updateRolePermissions(
      'sys-hr',
      { permissions: [{ key: 'payroll.read', scope: PermissionScope.DEPARTMENT }] },
      superAdminActor,
    );
    expect(res.permissionAssignments).toEqual([
      { key: 'payroll.read', scope: PermissionScope.DEPARTMENT },
    ]);
  });

  it('deactivates a custom role and immediately invalidates affected user caches', async () => {
    permissionCache.set('emp-1', 'EMPLOYEE', new Map([['admin.audit.read', PermissionScope.ALL]]));
    mockPrisma.role.findUnique
      .mockResolvedValueOnce({
        id: 'role-1',
        code: 'IT_AUDITOR',
        isSystem: false,
        isActive: true,
      })
      .mockResolvedValueOnce({
        id: 'role-1',
        code: 'IT_AUDITOR',
        name: 'IT Auditor',
        isSystem: false,
        isActive: false,
        level: 30,
        permissions: [],
        users: [{ id: 'a1', userId: 'emp-1', expiresAt: null, reason: null, createdAt: new Date(), user: { id: 'emp-1', name: 'Emp', email: 'e@h.dev', role: 'EMPLOYEE', isActive: true, department: null } }],
      });
    mockPrisma.role.update.mockResolvedValue({
      id: 'role-1',
      code: 'IT_AUDITOR',
      isSystem: false,
      isActive: false,
    });
    mockPrisma.userRoleAssignment.findMany.mockResolvedValue([{ userId: 'emp-1' }]);

    const updated = await service.updateRoleStatus('role-1', false, adminActor);
    expect(updated.isActive).toBe(false);
    expect(permissionCache.get('emp-1', 'EMPLOYEE')).toBeNull();
  });

  it('requires force=true when deleting a custom role that still has assigned users', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-1',
      code: 'IT_AUDITOR',
      isSystem: false,
      users: [{ userId: 'emp-1' }],
    });

    await expect(service.deleteCustomRole('role-1', adminActor, false)).rejects.toThrow(
      ConflictException,
    );

    permissionCache.set('emp-1', 'EMPLOYEE', new Map([['admin.audit.read', PermissionScope.ALL]]));
    const res = await service.deleteCustomRole('role-1', adminActor, true);
    expect(res).toEqual({ deleted: true, unassignedCount: 1 });
    expect(permissionCache.get('emp-1', 'EMPLOYEE')).toBeNull();
  });

  it('assigns temporary custom roles with expiresAt and invalidates user cache', async () => {
    permissionCache.set('emp-1', 'EMPLOYEE', new Map());
    const future = new Date(Date.now() + 86_400_000).toISOString();

    mockPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'emp-1' })
      .mockResolvedValueOnce({ id: 'emp-1', name: 'Emp', email: 'e@h.dev', role: 'EMPLOYEE' });
    mockPrisma.role.findMany.mockResolvedValue([
      { id: 'role-1', code: 'IT_AUDITOR', isSystem: false, isActive: true },
    ]);
    mockPrisma.userRoleAssignment.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'assign-1',
          roleId: 'role-1',
          expiresAt: new Date(future),
          reason: 'Q4 Audit',
          assignedById: 'admin-1',
          createdAt: new Date(),
          role: {
            id: 'role-1',
            code: 'IT_AUDITOR',
            name: 'IT Auditor',
            description: null,
            color: null,
            level: 30,
            isActive: true,
            isSystem: false,
          },
        },
      ]);

    const res = await service.setUserCustomRoles(
      'emp-1',
      { assignments: [{ roleId: 'role-1', expiresAt: future, reason: 'Q4 Audit' }] },
      adminActor,
    );

    expect(res.assignments).toHaveLength(1);
    expect(res.assignments[0].reason).toBe('Q4 Audit');
    expect(permissionCache.get('emp-1', 'EMPLOYEE')).toBeNull();
  });
});
