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
      findMany: jest.fn<(...args: any[]) => any>(),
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

  it('blocks deactivation with active assignments unless force=true, then invalidates affected user caches', async () => {
    permissionCache.set('emp-1', 'EMPLOYEE', new Map([['admin.audit.read', PermissionScope.ALL]]));
    mockPrisma.role.findUnique.mockResolvedValueOnce({
      id: 'role-1',
      code: 'IT_AUDITOR',
      name: 'IT Auditor',
      isSystem: false,
      isCore: false,
      isActive: true,
    });
    mockPrisma.userRoleAssignment.findMany.mockResolvedValueOnce([{ userId: 'emp-1' }]);

    await expect(
      service.updateRoleStatus('role-1', false, adminActor, false),
    ).rejects.toThrow(ConflictException);

    mockPrisma.role.findUnique
      .mockResolvedValueOnce({
        id: 'role-1',
        code: 'IT_AUDITOR',
        name: 'IT Auditor',
        isSystem: false,
        isCore: false,
        isActive: true,
      })
      .mockResolvedValueOnce({
        id: 'role-1',
        code: 'IT_AUDITOR',
        name: 'IT Auditor',
        isSystem: false,
        isCore: false,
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
    mockPrisma.userRoleAssignment.findMany
      .mockResolvedValueOnce([{ userId: 'emp-1' }])
      .mockResolvedValueOnce([{ userId: 'emp-1' }]);

    const updated = await service.updateRoleStatus('role-1', false, adminActor, true);
    expect(updated.isActive).toBe(false);
    expect(permissionCache.get('emp-1', 'EMPLOYEE')).toBeNull();
  });

  it('requires force=true when deleting a custom role that still has assigned users', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-1',
      code: 'IT_AUDITOR',
      isSystem: false,
      isCore: false,
      isPreset: false,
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
      .mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE })
      .mockResolvedValueOnce({ id: 'emp-1', name: 'Emp', email: 'e@h.dev', role: 'EMPLOYEE' });
    mockPrisma.role.findMany.mockResolvedValue([
      {
        id: 'role-1',
        code: 'IT_AUDITOR',
        isSystem: false,
        isCore: false,
        isProtected: false,
        isActive: true,
        level: 30,
        permissions: [
          { scope: PermissionScope.ALL, permission: { key: 'admin.audit.read' } },
        ],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValue([
      { scope: PermissionScope.ALL, permission: { key: 'admin.audit.read' } },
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

  it('allows SUPER_ADMIN to create protected system roles with defaultRoute while blocking ADMIN', async () => {
    await expect(
      service.createCustomRole(
        { code: 'CLINIC_DIRECTOR', name: 'Clinic Director', isSystem: true },
        adminActor,
      ),
    ).rejects.toThrow(ForbiddenException);

    mockPrisma.role.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'sys-custom-1',
        code: 'CLINIC_DIRECTOR',
        name: 'Clinic Director',
        isSystem: true,
        isCore: false,
        isPreset: false,
        isProtected: true,
        category: 'OPERATIONS',
        defaultRoute: '/manager/team',
        isActive: true,
        level: 85,
        permissions: [],
        users: [],
      });
    mockPrisma.role.create.mockResolvedValue({
      id: 'sys-custom-1',
      code: 'CLINIC_DIRECTOR',
      name: 'Clinic Director',
      isSystem: true,
      isCore: false,
      isPreset: false,
      isProtected: true,
      category: 'OPERATIONS',
      defaultRoute: '/manager/team',
      isActive: true,
      level: 85,
    });

    const created = await service.createCustomRole(
      {
        code: 'CLINIC_DIRECTOR',
        name: 'Clinic Director',
        isSystem: true,
        isProtected: true,
        category: 'OPERATIONS',
        defaultRoute: '/manager/team',
        level: 85,
      },
      superAdminActor,
    );
    expect(created.isSystem).toBe(true);
    expect(created.isProtected).toBe(true);
    expect(created.defaultRoute).toBe('/manager/team');
  });

  it('blocks ADMIN from cloning system/preset roles', async () => {
    mockPrisma.role.findUnique.mockResolvedValueOnce({
      id: 'preset-1',
      code: 'SHIFT_SUPERVISOR',
      name: 'Shift Supervisor',
      isSystem: true,
      isPreset: true,
      level: 45,
      permissions: [],
    });

    await expect(
      service.cloneRole('preset-1', { code: 'SHIFT_COPY', name: 'Shift Copy' }, adminActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enforces all 6 assignment guardrails for ADMIN (inactive, protected, rank, system.*, scope escalation) and allows valid active preset', async () => {
    // 1. Inactive preset blocked
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-inactive',
        code: 'SHIFT_SUPERVISOR',
        isSystem: true,
        isCore: false,
        isProtected: false,
        isActive: false,
        level: 45,
        permissions: [],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([]);
    await expect(
      service.setUserCustomRoles('emp-1', { assignments: [{ roleId: 'p-inactive' }] }, adminActor),
    ).rejects.toThrow(BadRequestException);

    // 2. Protected preset (INTERNAL_AUDITOR) blocked for ADMIN
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-protected',
        code: 'INTERNAL_AUDITOR',
        isSystem: true,
        isCore: false,
        isProtected: true,
        isActive: true,
        level: 70,
        permissions: [],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([]);
    await expect(
      service.setUserCustomRoles('emp-1', { assignments: [{ roleId: 'p-protected' }] }, adminActor),
    ).rejects.toThrow(ForbiddenException);

    // 3. Rank >= 90 blocked for ADMIN
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-high',
        code: 'EXEC_DIRECTOR',
        isSystem: true,
        isCore: false,
        isProtected: false,
        isActive: true,
        level: 90,
        permissions: [],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([]);
    await expect(
      service.setUserCustomRoles('emp-1', { assignments: [{ roleId: 'p-high' }] }, adminActor),
    ).rejects.toThrow(ForbiddenException);

    // 4. system.* permission blocked for ADMIN
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-sys',
        code: 'SYS_VIEWER',
        isSystem: true,
        isCore: false,
        isProtected: false,
        isActive: true,
        level: 50,
        permissions: [
          { scope: PermissionScope.ALL, permission: { key: 'system.audit.read' } },
        ],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([]);
    await expect(
      service.setUserCustomRoles('emp-1', { assignments: [{ roleId: 'p-sys' }] }, adminActor),
    ).rejects.toThrow(ForbiddenException);

    // 5. Privilege escalation (wider scope than ADMIN holds) blocked
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-wider',
        code: 'PAYROLL_OFFICER',
        isSystem: true,
        isCore: false,
        isProtected: false,
        isActive: true,
        level: 65,
        permissions: [
          { scope: PermissionScope.ALL, permission: { key: 'payroll.manage' } },
        ],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([
      { scope: PermissionScope.DEPARTMENT, permission: { key: 'payroll.manage' } },
    ]);
    await expect(
      service.setUserCustomRoles('emp-1', { assignments: [{ roleId: 'p-wider' }] }, adminActor),
    ).rejects.toThrow(ForbiddenException);

    // 6. Active, lower-rank, subset-permission preset allowed for ADMIN + audit logged
    mockPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'emp-1', role: UserRole.EMPLOYEE })
      .mockResolvedValueOnce({ id: 'emp-1', name: 'Emp', email: 'e@h.dev', role: UserRole.EMPLOYEE });
    mockPrisma.role.findMany.mockResolvedValueOnce([
      {
        id: 'p-shift',
        code: 'SHIFT_SUPERVISOR',
        isSystem: true,
        isCore: false,
        isProtected: false,
        isActive: true,
        level: 45,
        permissions: [
          { scope: PermissionScope.TEAM, permission: { key: 'rostering.manage' } },
        ],
      },
    ]);
    mockPrisma.rolePermission.findMany.mockResolvedValueOnce([
      { scope: PermissionScope.ALL, permission: { key: 'rostering.manage' } },
    ]);
    mockPrisma.userRoleAssignment.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'assign-shift',
          roleId: 'p-shift',
          expiresAt: null,
          reason: 'Night shift lead',
          assignedById: 'admin-1',
          createdAt: new Date(),
          role: {
            id: 'p-shift',
            code: 'SHIFT_SUPERVISOR',
            name: 'Shift Supervisor',
            isActive: true,
            isSystem: true,
            isPreset: true,
          },
        },
      ]);

    const res = await service.setUserCustomRoles(
      'emp-1',
      { assignments: [{ roleId: 'p-shift', reason: 'Night shift lead' }] },
      adminActor,
    );
    expect(res.assignments).toHaveLength(1);
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'USER_CUSTOM_ROLES_UPDATED',
        actorId: 'admin-1',
        entityId: 'emp-1',
      }),
    );
  });

  it('allows SUPER_ADMIN to bulk-activate presets, reset a preset, and delete non-preset system roles', async () => {
    // Bulk activate
    mockPrisma.role.findMany.mockResolvedValueOnce([
      { id: 'r1', code: 'SHIFT_SUPERVISOR', name: 'Shift Supervisor', isCore: false },
      { id: 'r2', code: 'ASSET_MANAGER', name: 'Asset Manager', isCore: false },
    ]);
    mockPrisma.role.update.mockResolvedValue({});
    mockPrisma.userRoleAssignment.findMany.mockResolvedValue([]);

    const bulk = await service.bulkUpdatePresetStatus(
      { roleIds: ['r1', 'r2'], isActive: true },
      superAdminActor,
    );
    expect(bulk.updatedCount).toBe(2);

    // Reset preset
    mockPrisma.role.findUnique
      .mockResolvedValueOnce({
        id: 'r1',
        code: 'SHIFT_SUPERVISOR',
        name: 'Custom Name',
        isPreset: true,
        permissions: [],
      })
      .mockResolvedValueOnce({
        id: 'r1',
        code: 'SHIFT_SUPERVISOR',
        name: 'Shift Supervisor',
        isPreset: true,
        permissions: [{ scope: PermissionScope.TEAM, permission: { key: 'rostering.manage' } }],
        users: [],
      });
    mockPrisma.permission.findMany.mockResolvedValueOnce([
      { id: 'perm-rostering', key: 'rostering.manage' },
    ]);
    mockPrisma.userRoleAssignment.findMany.mockResolvedValue([]);

    const reset = await service.resetPresetRole('r1', superAdminActor);
    expect(reset.name).toBe('Shift Supervisor');

    // Built-in preset cannot be deleted
    mockPrisma.role.findUnique.mockResolvedValueOnce({
      id: 'r1',
      code: 'SHIFT_SUPERVISOR',
      isSystem: true,
      isCore: false,
      isPreset: true,
      users: [],
    });
    await expect(service.deleteCustomRole('r1', superAdminActor, true)).rejects.toThrow(
      BadRequestException,
    );

    // Non-preset Super Admin system role CAN be deleted by SUPER_ADMIN
    mockPrisma.role.findUnique.mockResolvedValueOnce({
      id: 'sys-custom-1',
      code: 'CLINIC_DIRECTOR',
      isSystem: true,
      isCore: false,
      isPreset: false,
      users: [],
    });
    const del = await service.deleteCustomRole('sys-custom-1', superAdminActor, false);
    expect(del).toEqual({ deleted: true, unassignedCount: 0 });
  });
});
