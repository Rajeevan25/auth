import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PermissionScope, Prisma, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { PermissionCacheService } from '../auth/permission-cache.service';
import { AccessScopeService } from '../platform/access/access-scope.service';
import {
  INDUSTRY_ROLE_PACKS,
  ROLE_PRESET_BY_CODE,
  SUPER_ADMIN_ONLY_PERMISSION_KEYS,
} from '../platform/access/permission-catalogue';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  BulkPresetStatusDto,
  CloneRoleDto,
  CreateCustomRoleDto,
  SetRoleUsersDto,
  SetUserCustomRolesDto,
  UpdateRoleDto,
  UpdateRolePermissionsDto,
} from './dto/roles.dto';

const SCOPE_RANK: Record<PermissionScope, number> = {
  OWN: 1,
  TEAM: 2,
  DEPARTMENT: 3,
  ENTITY: 4,
  ALL: 5,
};

const CORE_ROLE_CODES: readonly string[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.EMPLOYEE,
];

export interface ActorContext {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AdminConsoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Optional() private readonly permissionCache?: PermissionCacheService,
    @Optional() private readonly accessScope?: AccessScopeService,
  ) {}

  private auditMutation(
    actor: ActorContext,
    action: string,
    entityType: string,
    entityId?: string,
    before?: unknown,
    after?: unknown,
  ) {
    return this.audit.log({
      scope: 'COMPANY',
      actorId: actor.userId,
      actorEmail: actor.email,
      action,
      entityType,
      entityId,
      before,
      after,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });
  }

  async getDashboard() {
    const now = new Date();
    const [
      totalUsers,
      activeUsers,
      lockedUsers,
      mustChangePasswordUsers,
      activeRoles,
      workflowTransitions,
      leaveThresholdRules,
      financeApprovalRules,
      pendingLeaveCount,
      pendingExpenseCount,
      pendingInvites,
      failedLoginUsers,
      recentActivities,
      activeSessionsCount,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.user.count({ where: { lockedUntil: { gt: now } } }),
      this.prisma.user.count({ where: { mustChangePassword: true, isActive: true } }),
      this.prisma.role.count({ where: { isActive: true } }),
      this.prisma.workflowTransitionRule.count({ where: { isActive: true } }),
      this.prisma.approvalThresholdRule.count({ where: { isActive: true } }),
      this.prisma.approvalMatrixRule.count({ where: { isActive: true } }),
      this.prisma.leaveRequest.count({ where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
      this.prisma.expenseClaim.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.userInvite.findMany({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.user.findMany({
        where: {
          OR: [{ failedAttempts: { gt: 0 } }, { lockedUntil: { gt: now } }],
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          failedAttempts: true,
          lockedUntil: true,
          isActive: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      }),
      this.prisma.auditLog.findMany({
        where: { scope: 'COMPANY' },
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
      this.prisma.refreshToken.count({
        where: { revokedAt: null, expiresAt: { gt: now } },
      }),
    ]);

    const activeWorkflows =
      workflowTransitions + leaveThresholdRules + financeApprovalRules;
    const systemAlerts = lockedUsers + failedLoginUsers.length;

    return {
      kpis: {
        totalUsers,
        activeRoles,
        activeWorkflows,
        systemAlerts,
      },
      userStatus: {
        active: activeUsers,
        inactive: Math.max(0, totalUsers - activeUsers),
        locked: lockedUsers,
        mustChangePassword: mustChangePasswordUsers,
        activeSessions: activeSessionsCount,
      },
      pendingApprovals: {
        leaveRequests: pendingLeaveCount,
        expenseClaims: pendingExpenseCount,
        total: pendingLeaveCount + pendingExpenseCount,
      },
      pendingInvites,
      failedLoginUsers,
      recentActivities,
    };
  }

  // ── Company Profile ──────────────────────────────────────────────────────
  async getCompanyProfile() {
    const profile = await this.prisma.companyProfile.findFirst();
    if (profile) return profile;
    return this.prisma.companyProfile.create({
      data: {
        legalName: 'Company Legal Name',
        displayName: 'Company Name',
      },
    });
  }

  async updateCompanyProfile(
    data: Partial<{
      legalName: string;
      displayName: string;
      registrationNo: string;
      taxId: string;
      industry: string;
      website: string;
      email: string;
      phone: string;
      logoUrl: string;
      address: string;
      city: string;
      country: string;
      timezone: string;
      currency: string;
      dateFormat: string;
      fiscalYearStartMonth: number;
    }>,
    actor: ActorContext,
  ) {
    const existing = await this.getCompanyProfile();
    const updated = await this.prisma.companyProfile.update({
      where: { id: existing.id },
      data,
    });
    await this.auditMutation(
      actor,
      'COMPANY_PROFILE_UPDATED',
      'CompanyProfile',
      updated.id,
      existing,
      updated,
    );
    return updated;
  }

  // ── Branches & Locations ─────────────────────────────────────────────────
  listBranches() {
    return this.prisma.branchLocation.findMany({
      orderBy: [{ isHeadquarters: 'desc' }, { name: 'asc' }],
    });
  }

  async createBranch(
    data: {
      name: string;
      code: string;
      address?: string;
      city?: string;
      country?: string;
      timezone?: string;
      phone?: string;
      isHeadquarters?: boolean;
    },
    actor: ActorContext,
  ) {
    const existing = await this.prisma.branchLocation.findUnique({
      where: { code: data.code },
    });
    if (existing) {
      throw new ConflictException(`Branch code "${data.code}" already exists`);
    }

    if (data.isHeadquarters) {
      await this.prisma.branchLocation.updateMany({
        where: { isHeadquarters: true },
        data: { isHeadquarters: false },
      });
    }

    const branch = await this.prisma.branchLocation.create({ data });
    await this.auditMutation(
      actor,
      'BRANCH_CREATED',
      'BranchLocation',
      branch.id,
      undefined,
      branch,
    );
    return branch;
  }

  async updateBranch(
    id: string,
    data: Partial<{
      name: string;
      code: string;
      address: string;
      city: string;
      country: string;
      timezone: string;
      phone: string;
      isHeadquarters: boolean;
      isActive: boolean;
    }>,
    actor: ActorContext,
  ) {
    const existing = await this.prisma.branchLocation.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Branch not found');

    if (data.isHeadquarters) {
      await this.prisma.branchLocation.updateMany({
        where: { isHeadquarters: true, id: { not: id } },
        data: { isHeadquarters: false },
      });
    }

    const updated = await this.prisma.branchLocation.update({
      where: { id },
      data,
    });
    await this.auditMutation(
      actor,
      'BRANCH_UPDATED',
      'BranchLocation',
      id,
      existing,
      updated,
    );
    return updated;
  }

  async deleteBranch(id: string, actor: ActorContext) {
    const existing = await this.prisma.branchLocation.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Branch not found');
    await this.prisma.branchLocation.delete({ where: { id } });
    await this.auditMutation(
      actor,
      'BRANCH_DELETED',
      'BranchLocation',
      id,
      existing,
      undefined,
    );
    return { deleted: true };
  }

  // ── Org Chart ────────────────────────────────────────────────────────────
  async getOrgChart() {
    const users = await this.prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        managerId: true,
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, name: true } },
      },
      orderBy: { name: 'asc' },
    });
    return { nodes: users };
  }

  // ── User Invites ─────────────────────────────────────────────────────────
  listInvites() {
    return this.prisma.userInvite.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createInvite(
    data: {
      email: string;
      name?: string;
      roleCode?: UserRole;
      departmentId?: string;
      customRoleIds?: string[];
    },
    actor: ActorContext,
  ) {
    const email = data.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictException(`User with email "${email}" already exists`);
    }

    const customRoleIds = Array.from(new Set(data.customRoleIds ?? []));
    const targetPrimaryRole = data.roleCode ?? UserRole.EMPLOYEE;
    if (customRoleIds.length > 0) {
      const assignedRoles = await this.prisma.role.findMany({
        where: { id: { in: customRoleIds } },
        include: { permissions: { include: { permission: { select: { key: true } } } } },
      });
      if (assignedRoles.length !== customRoleIds.length) {
        throw new BadRequestException(
          'One or more selected roles were not found',
        );
      }
      const actorPerms =
        actor.role !== UserRole.SUPER_ADMIN
          ? await this.getActorEffectivePermissions(actor)
          : undefined;
      for (const role of assignedRoles) {
        this.assertActorCanAssignRole(actor, role, targetPrimaryRole, actorPerms);
      }
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await this.prisma.userInvite.create({
      data: {
        email,
        name: data.name ?? null,
        roleCode: data.roleCode ?? UserRole.EMPLOYEE,
        customRoleIds,
        departmentId: data.departmentId ?? null,
        tokenHash,
        invitedById: actor.userId,
        expiresAt,
      },
    });

    await this.auditMutation(
      actor,
      'USER_INVITED',
      'UserInvite',
      invite.id,
      undefined,
      {
        email: invite.email,
        roleCode: invite.roleCode,
        customRoleIds: invite.customRoleIds,
        expiresAt: invite.expiresAt,
      },
    );

    return { invite, inviteToken: rawToken };
  }

  async revokeInvite(id: string, actor: ActorContext) {
    const invite = await this.prisma.userInvite.findUnique({ where: { id } });
    if (!invite) throw new NotFoundException('Invite not found');
    const updated = await this.prisma.userInvite.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    await this.auditMutation(
      actor,
      'USER_INVITE_REVOKED',
      'UserInvite',
      id,
      invite,
      updated,
    );
    return updated;
  }

  // ── Lockouts & Sessions ──────────────────────────────────────────────────
  listLockouts() {
    return this.prisma.user.findMany({
      where: {
        OR: [
          { failedAttempts: { gt: 0 } },
          { lockedUntil: { not: null } },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        failedAttempts: true,
        lockedUntil: true,
        isActive: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async unlockUser(userId: string, actor: ActorContext) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { failedAttempts: 0, lockedUntil: null },
      select: { id: true, email: true, failedAttempts: true, lockedUntil: true },
    });

    await this.auditMutation(
      actor,
      'USER_UNLOCKED',
      'User',
      userId,
      { failedAttempts: user.failedAttempts, lockedUntil: user.lockedUntil },
      updated,
    );
    return updated;
  }

  listSessions() {
    const now = new Date();
    return this.prisma.refreshToken.findMany({
      where: { revokedAt: null, expiresAt: { gt: now } },
      select: {
        id: true,
        userId: true,
        createdAt: true,
        expiresAt: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async revokeSession(tokenId: string, actor: ActorContext) {
    const session = await this.prisma.refreshToken.findUnique({
      where: { id: tokenId },
      include: { user: { select: { email: true } } },
    });
    if (!session) throw new NotFoundException('Session not found');
    const updated = await this.prisma.refreshToken.update({
      where: { id: tokenId },
      data: { revokedAt: new Date() },
    });
    await this.auditMutation(
      actor,
      'SESSION_REVOKED',
      'RefreshToken',
      tokenId,
      { userId: session.userId, email: session.user.email },
      { revokedAt: updated.revokedAt },
    );
    return { revoked: true };
  }

  // ── User Groups ──────────────────────────────────────────────────────────
  listGroups() {
    return this.prisma.userGroup.findMany({
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createGroup(
    data: { name: string; description?: string },
    actor: ActorContext,
  ) {
    const existing = await this.prisma.userGroup.findUnique({
      where: { name: data.name },
    });
    if (existing) throw new ConflictException(`Group "${data.name}" already exists`);
    const group = await this.prisma.userGroup.create({ data });
    await this.auditMutation(actor, 'GROUP_CREATED', 'UserGroup', group.id, undefined, group);
    return group;
  }

  async setGroupMembers(groupId: string, userIds: string[], actor: ActorContext) {
    const group = await this.prisma.userGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('User group not found');

    await this.prisma.$transaction([
      this.prisma.userGroupMember.deleteMany({ where: { groupId } }),
      ...userIds.map((userId) =>
        this.prisma.userGroupMember.create({ data: { groupId, userId } }),
      ),
    ]);

    await this.auditMutation(
      actor,
      'GROUP_MEMBERS_UPDATED',
      'UserGroup',
      groupId,
      undefined,
      { userIds },
    );
    return this.prisma.userGroup.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true, role: true } } },
        },
      },
    });
  }

  async deleteGroup(groupId: string, actor: ActorContext) {
    const group = await this.prisma.userGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('User group not found');
    await this.prisma.userGroup.delete({ where: { id: groupId } });
    await this.auditMutation(actor, 'GROUP_DELETED', 'UserGroup', groupId, group, undefined);
    return { deleted: true };
  }

  // ── Roles & Permissions Matrix ───────────────────────────────────────────
  private assertCanManageCustomRoles(actor: ActorContext): void {
    if (actor.role !== UserRole.SUPER_ADMIN && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only Admin or Super Admin can manage roles and permissions',
      );
    }
  }

  private assertCanModifyRole(
    actor: ActorContext,
    role: { code: string; isSystem: boolean },
  ): void {
    this.assertCanManageCustomRoles(actor);
    if (role.isSystem && actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only a Super Admin can modify system roles',
      );
    }
  }

  private assertLevelAllowed(actor: ActorContext, level?: number): void {
    if (level === undefined) return;
    if (actor.role !== UserRole.SUPER_ADMIN && level >= 90) {
      throw new ForbiddenException(
        'Admin cannot assign role level 90 or above',
      );
    }
  }

  private normalizeRoleCode(rawCode: string): string {
    const normalized = rawCode
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(normalized)) {
      throw new BadRequestException(
        'Role code must start with a letter and contain only A-Z, 0-9, or _ (2-50 chars)',
      );
    }
    if ((Object.values(UserRole) as string[]).includes(normalized)) {
      throw new BadRequestException(
        `"${normalized}" is a reserved system role code`,
      );
    }
    return normalized;
  }

  private normalizePermissionAssignments(
    input: {
      permissions?: Array<{ key: string; scope?: PermissionScope }>;
      permissionKeys?: string[];
    },
    actor: ActorContext,
  ): Array<{ key: string; scope: PermissionScope }> {
    const map = new Map<string, PermissionScope>();
    if (Array.isArray(input.permissions)) {
      for (const item of input.permissions) {
        map.set(item.key, item.scope ?? PermissionScope.ALL);
      }
    } else if (Array.isArray(input.permissionKeys)) {
      for (const key of input.permissionKeys) {
        map.set(key, PermissionScope.ALL);
      }
    }

    if (actor.role !== UserRole.SUPER_ADMIN) {
      for (const key of map.keys()) {
        if (SUPER_ADMIN_ONLY_PERMISSION_KEYS.has(key)) {
          throw new ForbiddenException(
            `Only Super Admin can assign system permission "${key}"`,
          );
        }
      }
    }

    return Array.from(map.entries()).map(([key, scope]) => ({ key, scope }));
  }

  private async getActorEffectivePermissions(
    actor: ActorContext,
  ): Promise<Record<string, PermissionScope>> {
    if (this.accessScope) {
      return this.accessScope.getUserPermissions(actor.userId, actor.role);
    }
    const primaryPerms = await this.prisma.rolePermission.findMany({
      where: { role: { code: actor.role, isActive: true } },
      select: { scope: true, permission: { select: { key: true } } },
    });
    const result: Record<string, PermissionScope> = {};
    for (const rp of primaryPerms) {
      const prev = result[rp.permission.key];
      if (!prev || SCOPE_RANK[rp.scope] > SCOPE_RANK[prev]) {
        result[rp.permission.key] = rp.scope;
      }
    }
    return result;
  }

  private assertActorCanAssignRole(
    actor: ActorContext,
    role: {
      id: string;
      code: string;
      name?: string;
      level: number;
      isActive: boolean;
      isSystem: boolean;
      isCore?: boolean;
      isProtected?: boolean;
      permissions?: Array<{
        scope: PermissionScope;
        permission: { key: string };
      }>;
    },
    targetPrimaryRole?: string,
    actorPermissions?: Record<string, PermissionScope>,
  ): void {
    // 1. Active-only guardrail (applies to everyone, including SUPER_ADMIN)
    if (!role.isActive) {
      throw new BadRequestException(
        `Role "${role.code}" is inactive and cannot be assigned. Activate it first.`,
      );
    }

    // 2. Core roles cannot be assigned as additive roles
    if (role.isCore || CORE_ROLE_CODES.includes(role.code)) {
      throw new BadRequestException(
        `Core role "${role.code}" is assigned as a primary role, not an additive assignment`,
      );
    }

    // 3. No self-duplicate with user's primary role
    if (targetPrimaryRole && role.code === targetPrimaryRole) {
      throw new BadRequestException(
        `User already holds "${role.code}" as their primary role`,
      );
    }

    if (actor.role === UserRole.SUPER_ADMIN) {
      return;
    }

    // 4. Protected roles are SUPER_ADMIN-only
    if (role.isProtected) {
      throw new ForbiddenException(
        `Role "${role.code}" is protected and can only be assigned by a Super Admin`,
      );
    }

    // 5. Rank check: ADMIN (level 90) can only assign roles ranked below their own
    if (role.level >= 90) {
      throw new ForbiddenException(
        `Admin cannot assign role "${role.code}" with rank ${role.level} (must be below 90)`,
      );
    }

    // 6. No system.* permissions & strict permission + scope subset check (no privilege escalation)
    const rolePerms = role.permissions ?? [];
    for (const rp of rolePerms) {
      const key = rp.permission.key;
      if (SUPER_ADMIN_ONLY_PERMISSION_KEYS.has(key)) {
        throw new ForbiddenException(
          `Role "${role.code}" contains Super Admin-only permission "${key}" and cannot be assigned by Admin`,
        );
      }
      if (actorPermissions) {
        const actorScope = actorPermissions[key];
        if (!actorScope || SCOPE_RANK[rp.scope] > SCOPE_RANK[actorScope]) {
          throw new ForbiddenException(
            `Privilege escalation blocked: you do not hold permission "${key}" at scope "${rp.scope}"`,
          );
        }
      }
    }
  }

  private async countActiveRoleUsers(
    roleId: string,
    roleCode: string,
  ): Promise<{ primaryUserCount: number; assignedUserCount: number; total: number }> {
    const now = new Date();
    const [assignedUsers, primaryUserCount] = await Promise.all([
      this.prisma.userRoleAssignment.findMany({
        where: {
          roleId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { userId: true },
      }),
      (Object.values(UserRole) as string[]).includes(roleCode)
        ? this.prisma.user.count({ where: { role: roleCode as UserRole, isActive: true } })
        : Promise.resolve(0),
    ]);
    const assignedUserCount = assignedUsers.length;
    return {
      primaryUserCount,
      assignedUserCount,
      total: primaryUserCount + assignedUserCount,
    };
  }

  private async invalidateUsersForRole(roleId: string, roleCode?: string): Promise<void> {
    if (!this.permissionCache) return;
    const [assignments, primaryUsers] = await Promise.all([
      this.prisma.userRoleAssignment.findMany({
        where: { roleId },
        select: { userId: true },
      }),
      roleCode && (Object.values(UserRole) as string[]).includes(roleCode)
        ? this.prisma.user.findMany({
            where: { role: roleCode as UserRole },
            select: { id: true },
          })
        : Promise.resolve([]),
    ]);
    const userIds = Array.from(
      new Set([
        ...assignments.map((a) => a.userId),
        ...primaryUsers.map((u) => u.id),
      ]),
    );
    this.permissionCache.invalidateUsers(userIds);
  }

  async listRolesAndPermissions() {
    await this.accessScope?.ensureCatalogueSynced();

    const now = new Date();
    const [roles, permissions, primaryCounts, assignmentCounts] = await Promise.all([
      this.prisma.role.findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: [{ isSystem: 'desc' }, { level: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { key: 'asc' }] }),
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.userRoleAssignment.groupBy({
        by: ['roleId'],
        where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        _count: { _all: true },
      }),
    ]);

    const primaryCountMap = new Map(
      primaryCounts.map((c) => [c.role as string, c._count._all]),
    );
    const assignedCountMap = new Map(
      assignmentCounts.map((c) => [c.roleId, c._count._all]),
    );

    return {
      roles: roles.map((r) => {
        const primaryUserCount = primaryCountMap.get(r.code) ?? 0;
        const assignedUserCount = assignedCountMap.get(r.id) ?? 0;
        return {
          ...r,
          primaryUserCount,
          assignedUserCount,
          userCount: primaryUserCount + assignedUserCount,
          permissionKeys: r.permissions.map((rp) => rp.permission.key),
          permissionAssignments: r.permissions.map((rp) => ({
            key: rp.permission.key,
            scope: rp.scope,
          })),
        };
      }),
      permissions: permissions.map((p) => ({
        ...p,
        superAdminOnly: SUPER_ADMIN_ONLY_PERMISSION_KEYS.has(p.key),
      })),
      industryPacks: INDUSTRY_ROLE_PACKS,
    };
  }

  async getRoleDetail(roleId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: { include: { permission: true } },
        users: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isActive: true,
                department: { select: { id: true, name: true, code: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!role) throw new NotFoundException('Role not found');
    const primaryUserCount = (Object.values(UserRole) as string[]).includes(role.code)
      ? await this.prisma.user.count({ where: { role: role.code as UserRole } })
      : 0;
    return {
      ...role,
      primaryUserCount,
      assignedUserCount: role.users.length,
      userCount: primaryUserCount + role.users.length,
      permissionKeys: role.permissions.map((rp) => rp.permission.key),
      permissionAssignments: role.permissions.map((rp) => ({
        key: rp.permission.key,
        scope: rp.scope,
      })),
      assignedUsers: role.users.map((u) => ({
        assignmentId: u.id,
        userId: u.userId,
        expiresAt: u.expiresAt,
        reason: u.reason,
        createdAt: u.createdAt,
        user: u.user,
      })),
    };
  }

  async createCustomRole(data: CreateCustomRoleDto, actor: ActorContext) {
    this.assertCanManageCustomRoles(actor);

    const isSuperAdmin = actor.role === UserRole.SUPER_ADMIN;
    if ((data.isSystem || data.isProtected) && !isSuperAdmin) {
      throw new ForbiddenException(
        'Only Super Admin can create system or protected roles',
      );
    }
    if (data.category === 'CORE' && !isSuperAdmin) {
      throw new ForbiddenException(
        'Only Super Admin can assign the CORE role category',
      );
    }

    const normalizedCode = this.normalizeRoleCode(data.code);
    const level = data.level ?? 20;
    this.assertLevelAllowed(actor, level);

    const existing = await this.prisma.role.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      throw new ConflictException(`Role code "${normalizedCode}" already exists`);
    }

    const permAssignments = this.normalizePermissionAssignments(data, actor);
    const perms =
      permAssignments.length > 0
        ? await this.prisma.permission.findMany({
            where: { key: { in: permAssignments.map((p) => p.key) } },
          })
        : [];
    const scopeByKey = new Map(permAssignments.map((p) => [p.key, p.scope]));

    const isSystem = isSuperAdmin ? Boolean(data.isSystem) : false;
    const isProtected = isSuperAdmin ? Boolean(data.isProtected) : false;
    const category = data.category ?? (isSystem ? 'OPERATIONS' : 'CUSTOM');
    const defaultRoute = data.defaultRoute ?? null;

    const role = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          code: normalizedCode,
          name: data.name.trim(),
          description: data.description ?? null,
          color: data.color ?? null,
          level,
          isActive: data.isActive ?? true,
          isSystem,
          isCore: false,
          isPreset: false,
          isProtected,
          category,
          defaultRoute,
          updatedById: actor.userId,
        },
      });
      if (perms.length > 0) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({
            roleId: created.id,
            permissionId: p.id,
            scope: scopeByKey.get(p.key) ?? PermissionScope.ALL,
          })),
        });
      }
      return created;
    });

    await this.auditMutation(actor, 'ROLE_CREATED', 'Role', role.id, undefined, {
      ...role,
      permissions: permAssignments,
    });
    return this.getRoleDetail(role.id);
  }

  async updateRole(roleId: string, data: UpdateRoleDto, actor: ActorContext) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');
    this.assertCanModifyRole(actor, role);
    this.assertLevelAllowed(actor, data.level);

    const isSuperAdmin = actor.role === UserRole.SUPER_ADMIN;
    if (data.isProtected !== undefined && !isSuperAdmin) {
      throw new ForbiddenException(
        'Only Super Admin can change role protection status',
      );
    }
    if (
      data.isProtected === false &&
      (role.code === UserRole.SUPER_ADMIN || role.code === UserRole.ADMIN)
    ) {
      throw new BadRequestException(
        `Core administrative role "${role.code}" must remain protected`,
      );
    }
    if (data.category === 'CORE' && !isSuperAdmin) {
      throw new ForbiddenException(
        'Only Super Admin can assign the CORE role category',
      );
    }
    if (role.isCore && data.category !== undefined && data.category !== 'CORE') {
      throw new BadRequestException('Core role category cannot be changed');
    }

    if (role.isSystem && data.level !== undefined && data.level !== role.level) {
      throw new BadRequestException('System role hierarchy level cannot be altered');
    }

    const updated = await this.prisma.role.update({
      where: { id: roleId },
      data: {
        name: data.name !== undefined ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description : undefined,
        color: data.color !== undefined ? data.color : undefined,
        level: !role.isSystem && data.level !== undefined ? data.level : undefined,
        isProtected: isSuperAdmin && data.isProtected !== undefined ? data.isProtected : undefined,
        category: data.category !== undefined ? data.category : undefined,
        defaultRoute: data.defaultRoute !== undefined ? data.defaultRoute : undefined,
        updatedById: actor.userId,
      },
    });

    await this.auditMutation(actor, 'ROLE_UPDATED', 'Role', roleId, role, updated);
    return this.getRoleDetail(roleId);
  }

  async updateRoleStatus(
    roleId: string,
    isActive: boolean,
    actor: ActorContext,
    force = false,
  ) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');
    this.assertCanModifyRole(actor, role);

    if (!isActive && (role.isCore || CORE_ROLE_CODES.includes(role.code))) {
      throw new BadRequestException(`Core role "${role.code}" cannot be deactivated`);
    }

    let affectedUserCount = 0;
    if (!isActive) {
      const counts = await this.countActiveRoleUsers(roleId, role.code);
      affectedUserCount = counts.total;
      if (affectedUserCount > 0 && !force) {
        throw new ConflictException({
          message: `Role "${role.name}" has ${affectedUserCount} active user assignment(s). Reassign users first or confirm forced deactivation.`,
          activeUserCount: affectedUserCount,
        });
      }
    }

    const updated = await this.prisma.role.update({
      where: { id: roleId },
      data: { isActive, updatedById: actor.userId },
    });

    await this.invalidateUsersForRole(roleId, role.code);
    await this.auditMutation(
      actor,
      isActive ? 'ROLE_REACTIVATED' : 'ROLE_DEACTIVATED',
      'Role',
      roleId,
      { isActive: role.isActive },
      { isActive: updated.isActive, forced: !isActive && force, affectedUserCount },
    );

    return this.getRoleDetail(roleId);
  }

  async bulkUpdatePresetStatus(dto: BulkPresetStatusDto, actor: ActorContext) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can bulk activate or deactivate preset roles',
      );
    }

    const uniqueIds = Array.from(new Set(dto.roleIds));
    const roles = await this.prisma.role.findMany({
      where: { id: { in: uniqueIds } },
    });
    if (roles.length !== uniqueIds.length) {
      throw new BadRequestException('One or more selected roles were not found');
    }

    if (!dto.isActive) {
      const coreHit = roles.find(
        (r) => r.isCore || CORE_ROLE_CODES.includes(r.code),
      );
      if (coreHit) {
        throw new BadRequestException(
          `Core role "${coreHit.code}" cannot be deactivated`,
        );
      }

      if (!dto.force) {
        for (const r of roles) {
          const counts = await this.countActiveRoleUsers(r.id, r.code);
          if (counts.total > 0) {
            throw new ConflictException({
              message: `Role "${r.name}" has ${counts.total} active user assignment(s). Reassign users first or confirm forced deactivation.`,
              roleId: r.id,
              roleCode: r.code,
              activeUserCount: counts.total,
            });
          }
        }
      }
    }

    await this.prisma.$transaction(
      roles.map((r) =>
        this.prisma.role.update({
          where: { id: r.id },
          data: { isActive: dto.isActive, updatedById: actor.userId },
        }),
      ),
    );

    for (const r of roles) {
      await this.invalidateUsersForRole(r.id, r.code);
    }

    await this.auditMutation(
      actor,
      'ROLE_PRESETS_BULK_UPDATED',
      'Role',
      undefined,
      { roleCodes: roles.map((r) => r.code) },
      { isActive: dto.isActive, forced: Boolean(dto.force), count: roles.length },
    );

    return {
      updatedCount: roles.length,
      roleIds: roles.map((r) => r.id),
      isActive: dto.isActive,
    };
  }

  async resetPresetRole(roleId: string, actor: ActorContext) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Admin can reset preset roles');
    }

    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');

    const preset = ROLE_PRESET_BY_CODE.get(role.code);
    if (!role.isPreset || !preset) {
      throw new BadRequestException(
        `Role "${role.code}" is not a built-in preset and cannot be reset`,
      );
    }

    const perms = await this.prisma.permission.findMany({
      where: { key: { in: preset.permissionKeys } },
    });
    const defaultScope = preset.defaultScope ?? PermissionScope.ALL;

    await this.prisma.$transaction([
      this.prisma.role.update({
        where: { id: roleId },
        data: {
          name: preset.name,
          description: preset.description,
          color: preset.color,
          level: preset.level,
          category: preset.category,
          defaultRoute: preset.defaultRoute,
          isProtected: preset.isProtected,
          updatedById: actor.userId,
        },
      }),
      this.prisma.rolePermission.deleteMany({ where: { roleId } }),
      ...perms.map((p) =>
        this.prisma.rolePermission.create({
          data: {
            roleId,
            permissionId: p.id,
            scope: defaultScope,
          },
        }),
      ),
    ]);

    await this.invalidateUsersForRole(roleId, role.code);
    await this.auditMutation(
      actor,
      'ROLE_PRESET_RESET',
      'Role',
      roleId,
      { name: role.name, permissionCount: role.permissions.length },
      { name: preset.name, permissionCount: perms.length },
    );

    return this.getRoleDetail(roleId);
  }

  async updateRolePermissions(
    roleId: string,
    input: UpdateRolePermissionsDto | string[],
    actor: ActorContext,
  ) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    this.assertCanModifyRole(actor, role);

    if (role.code === UserRole.SUPER_ADMIN) {
      throw new BadRequestException('SUPER_ADMIN permissions cannot be modified');
    }

    const dto: UpdateRolePermissionsDto = Array.isArray(input)
      ? { permissionKeys: input }
      : input;
    const assignments = this.normalizePermissionAssignments(dto, actor);

    const perms =
      assignments.length > 0
        ? await this.prisma.permission.findMany({
            where: { key: { in: assignments.map((a) => a.key) } },
          })
        : [];
    const scopeByKey = new Map(assignments.map((a) => [a.key, a.scope]));

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId } }),
      ...perms.map((p) =>
        this.prisma.rolePermission.create({
          data: {
            roleId,
            permissionId: p.id,
            scope: scopeByKey.get(p.key) ?? PermissionScope.ALL,
          },
        }),
      ),
    ]);

    await this.invalidateUsersForRole(roleId, role.code);
    await this.auditMutation(
      actor,
      'ROLE_PERMISSIONS_UPDATED',
      'Role',
      roleId,
      {
        permissions: role.permissions.map((p) => ({
          key: p.permission.key,
          scope: p.scope,
        })),
      },
      {
        permissions: perms.map((p) => ({
          key: p.key,
          scope: scopeByKey.get(p.key) ?? PermissionScope.ALL,
        })),
      },
    );

    return {
      roleId,
      permissionKeys: perms.map((p) => p.key),
      permissionAssignments: perms.map((p) => ({
        key: p.key,
        scope: scopeByKey.get(p.key) ?? PermissionScope.ALL,
      })),
    };
  }

  async cloneRole(sourceRoleId: string, data: CloneRoleDto, actor: ActorContext) {
    this.assertCanManageCustomRoles(actor);
    const source = await this.prisma.role.findUnique({
      where: { id: sourceRoleId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!source) throw new NotFoundException('Source role not found');
    if (source.isSystem && actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can clone system or preset roles',
      );
    }

    const normalizedCode = this.normalizeRoleCode(data.code);
    const existing = await this.prisma.role.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      throw new ConflictException(`Role code "${normalizedCode}" already exists`);
    }

    const level =
      data.level ??
      (actor.role === UserRole.SUPER_ADMIN
        ? Math.min(source.level, 99)
        : Math.min(source.level, 89));
    this.assertLevelAllowed(actor, level);

    const copiedPermissions = source.permissions
      .filter(
        (rp) =>
          actor.role === UserRole.SUPER_ADMIN ||
          !SUPER_ADMIN_ONLY_PERMISSION_KEYS.has(rp.permission.key),
      )
      .map((rp) => ({
        permissionId: rp.permissionId,
        scope: rp.scope,
      }));

    const cloned = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          code: normalizedCode,
          name: data.name.trim(),
          description: data.description ?? source.description,
          color: data.color ?? source.color,
          level,
          isActive: true,
          isSystem: false,
          isCore: false,
          isPreset: false,
          isProtected: false,
          category: 'CUSTOM',
          defaultRoute: source.defaultRoute ?? null,
          updatedById: actor.userId,
        },
      });
      if (copiedPermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: copiedPermissions.map((cp) => ({
            roleId: created.id,
            permissionId: cp.permissionId,
            scope: cp.scope,
          })),
        });
      }
      return created;
    });

    await this.auditMutation(actor, 'ROLE_CLONED', 'Role', cloned.id, {
      sourceRoleId,
      sourceCode: source.code,
    }, cloned);
    return this.getRoleDetail(cloned.id);
  }

  async deleteCustomRole(
    roleId: string,
    actor: ActorContext,
    force = false,
  ) {
    this.assertCanManageCustomRoles(actor);
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: { users: { select: { userId: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    if (
      role.isCore ||
      (Object.values(UserRole) as string[]).includes(role.code)
    ) {
      throw new BadRequestException(
        'Core and built-in enum roles cannot be deleted',
      );
    }
    if (role.isPreset) {
      throw new BadRequestException(
        'Built-in preset roles cannot be deleted; deactivate them instead',
      );
    }
    if (role.isSystem && actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can delete system roles',
      );
    }

    if (role.users.length > 0 && !force) {
      throw new ConflictException(
        `Role is currently assigned to ${role.users.length} user(s). Confirm force removal to unassign and delete.`,
      );
    }

    const affectedUserIds = role.users.map((u) => u.userId);
    await this.prisma.role.delete({ where: { id: roleId } });
    this.permissionCache?.invalidateUsers(affectedUserIds);

    await this.auditMutation(actor, 'ROLE_DELETED', 'Role', roleId, role, undefined);
    return { deleted: true, unassignedCount: affectedUserIds.length };
  }

  async setRoleUsers(roleId: string, dto: SetRoleUsersDto, actor: ActorContext) {
    this.assertCanManageCustomRoles(actor);
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        users: { select: { userId: true } },
        permissions: { include: { permission: { select: { key: true } } } },
      },
    });
    if (!role) throw new NotFoundException('Role not found');

    const deduped = new Map<string, (typeof dto.assignments)[number]>();
    for (const a of dto.assignments) {
      deduped.set(a.userId, a);
    }
    const items = Array.from(deduped.values());

    const previousUserIds = role.users.map((u) => u.userId);
    const previousSet = new Set(previousUserIds);
    const addedItems = items.filter((i) => !previousSet.has(i.userId));

    // Validate assignment guardrails whenever adding or keeping assignments on this role
    if (items.length > 0) {
      const existingUsers = await this.prisma.user.findMany({
        where: { id: { in: items.map((i) => i.userId) } },
        select: { id: true, role: true },
      });
      if (existingUsers.length !== items.length) {
        throw new BadRequestException('One or more target users were not found');
      }
      const userRoleById = new Map(existingUsers.map((u) => [u.id, u.role]));
      const actorPerms =
        actor.role !== UserRole.SUPER_ADMIN
          ? await this.getActorEffectivePermissions(actor)
          : undefined;

      for (const item of items) {
        this.assertActorCanAssignRole(
          actor,
          role,
          userRoleById.get(item.userId),
          actorPerms,
        );
      }
    } else if (role.isCore || CORE_ROLE_CODES.includes(role.code)) {
      throw new BadRequestException(
        `Core role "${role.code}" is assigned as a primary role, not an additive assignment`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userRoleAssignment.deleteMany({ where: { roleId } });
      if (items.length > 0) {
        await tx.userRoleAssignment.createMany({
          data: items.map((item) => ({
            roleId,
            userId: item.userId,
            assignedById: actor.userId,
            expiresAt: item.expiresAt ? new Date(item.expiresAt) : null,
            reason: item.reason ?? null,
          })),
        });
      }
    });

    const nextSet = new Set(items.map((i) => i.userId));
    const removedUserIds = previousUserIds.filter((uid) => !nextSet.has(uid));

    const allAffected = Array.from(
      new Set([...previousUserIds, ...items.map((i) => i.userId)]),
    );
    this.permissionCache?.invalidateUsers(allAffected);

    await this.auditMutation(
      actor,
      'ROLE_USERS_UPDATED',
      'Role',
      roleId,
      { roleCode: role.code, userIds: previousUserIds },
      {
        roleCode: role.code,
        added: addedItems,
        removedUserIds,
        assignments: items,
      },
    );

    return this.getRoleDetail(roleId);
  }

  async getUserCustomRoles(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { userId },
      include: {
        role: {
          select: {
            id: true,
            code: true,
            name: true,
            description: true,
            color: true,
            level: true,
            isActive: true,
            isSystem: true,
            isCore: true,
            isPreset: true,
            isProtected: true,
            category: true,
            defaultRoute: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      user,
      assignments: assignments.map((a) => ({
        id: a.id,
        roleId: a.roleId,
        expiresAt: a.expiresAt,
        reason: a.reason,
        assignedById: a.assignedById,
        createdAt: a.createdAt,
        role: a.role,
      })),
    };
  }

  async setUserCustomRoles(
    userId: string,
    dto: SetUserCustomRolesDto,
    actor: ActorContext,
  ) {
    this.assertCanManageCustomRoles(actor);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const deduped = new Map<string, (typeof dto.assignments)[number]>();
    for (const a of dto.assignments) {
      deduped.set(a.roleId, a);
    }
    const items = Array.from(deduped.values());

    let roleCodeById = new Map<string, string>();
    if (items.length > 0) {
      const roles = await this.prisma.role.findMany({
        where: { id: { in: items.map((i) => i.roleId) } },
        include: { permissions: { include: { permission: { select: { key: true } } } } },
      });
      if (roles.length !== items.length) {
        throw new BadRequestException('One or more selected roles were not found');
      }
      roleCodeById = new Map(roles.map((r) => [r.id, r.code]));
      const actorPerms =
        actor.role !== UserRole.SUPER_ADMIN
          ? await this.getActorEffectivePermissions(actor)
          : undefined;
      for (const role of roles) {
        this.assertActorCanAssignRole(actor, role, user.role, actorPerms);
      }
    }

    const before = await this.prisma.userRoleAssignment.findMany({
      where: { userId },
      select: { roleId: true, expiresAt: true, reason: true },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.userRoleAssignment.deleteMany({ where: { userId } });
      if (items.length > 0) {
        await tx.userRoleAssignment.createMany({
          data: items.map((item) => ({
            userId,
            roleId: item.roleId,
            assignedById: actor.userId,
            expiresAt: item.expiresAt ? new Date(item.expiresAt) : null,
            reason: item.reason ?? null,
          })),
        });
      }
    });

    this.permissionCache?.invalidateUser(userId);
    await this.auditMutation(
      actor,
      'USER_CUSTOM_ROLES_UPDATED',
      'User',
      userId,
      { assignments: before },
      {
        assignments: items.map((i) => ({
          ...i,
          roleCode: roleCodeById.get(i.roleId),
        })),
      },
    );

    return this.getUserCustomRoles(userId);
  }

  listDirectoryUsersForAssignment() {
    return this.prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: { select: { id: true, name: true, code: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  // ── Phase 2: Configuration Management ────────────────────────────────────
  listCompanySettings() {
    return this.prisma.systemSetting.findMany({
      where: { scope: 'COMPANY' },
      orderBy: { key: 'asc' },
    });
  }

  async updateCompanySetting(
    key: string,
    value: Record<string, unknown>,
    actor: ActorContext,
  ) {
    if (!key.startsWith('company.')) {
      throw new BadRequestException('Company settings must start with "company."');
    }
    const existing = await this.prisma.systemSetting.findUnique({ where: { key } });
    const updated = await this.prisma.systemSetting.upsert({
      where: { key },
      update: {
        value: value as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
      create: {
        key,
        scope: 'COMPANY',
        value: value as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
    });
    await this.auditMutation(
      actor,
      'COMPANY_SETTING_UPDATED',
      'SystemSetting',
      key,
      existing?.value,
      value,
    );
    return updated;
  }

  listSequences() {
    return this.prisma.numberingSequence.findMany({
      orderBy: { entityType: 'asc' },
    });
  }

  async upsertSequence(
    data: {
      entityType: string;
      prefix: string;
      suffix?: string;
      nextNumber?: number;
      padding?: number;
      isActive?: boolean;
    },
    actor: ActorContext,
  ) {
    const entityType = data.entityType.trim().toUpperCase();
    const existing = await this.prisma.numberingSequence.findUnique({
      where: { entityType },
    });
    const seq = await this.prisma.numberingSequence.upsert({
      where: { entityType },
      update: {
        prefix: data.prefix,
        suffix: data.suffix ?? null,
        nextNumber: data.nextNumber ?? 1,
        padding: data.padding ?? 4,
        isActive: data.isActive ?? true,
      },
      create: {
        entityType,
        prefix: data.prefix,
        suffix: data.suffix ?? null,
        nextNumber: data.nextNumber ?? 1,
        padding: data.padding ?? 4,
        isActive: data.isActive ?? true,
      },
    });
    await this.auditMutation(
      actor,
      'SEQUENCE_UPDATED',
      'NumberingSequence',
      seq.id,
      existing,
      seq,
    );
    return seq;
  }

  async deleteSequence(id: string, actor: ActorContext) {
    const existing = await this.prisma.numberingSequence.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Sequence not found');
    await this.prisma.numberingSequence.delete({ where: { id } });
    await this.auditMutation(actor, 'SEQUENCE_DELETED', 'NumberingSequence', id, existing);
    return { deleted: true };
  }

  listCustomFields() {
    return this.prisma.customFieldDefinition.findMany({
      orderBy: [{ entityType: 'asc' }, { label: 'asc' }],
    });
  }

  async createCustomField(
    data: {
      entityType: string;
      fieldKey: string;
      label: string;
      fieldType?: string;
      optionsJson?: unknown;
      isRequired?: boolean;
    },
    actor: ActorContext,
  ) {
    const entityType = data.entityType.trim().toUpperCase();
    const fieldKey = data.fieldKey.trim().toLowerCase().replace(/\s+/g, '_');
    const existing = await this.prisma.customFieldDefinition.findUnique({
      where: { entityType_fieldKey: { entityType, fieldKey } },
    });
    if (existing) {
      throw new ConflictException(`Field "${fieldKey}" already exists on ${entityType}`);
    }
    const field = await this.prisma.customFieldDefinition.create({
      data: {
        entityType,
        fieldKey,
        label: data.label.trim(),
        fieldType: data.fieldType ?? 'TEXT',
        optionsJson:
          data.optionsJson !== undefined
            ? (data.optionsJson as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        isRequired: data.isRequired ?? false,
      },
    });
    await this.auditMutation(
      actor,
      'CUSTOM_FIELD_CREATED',
      'CustomFieldDefinition',
      field.id,
      undefined,
      field,
    );
    return field;
  }

  async deleteCustomField(id: string, actor: ActorContext) {
    const existing = await this.prisma.customFieldDefinition.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Custom field not found');
    await this.prisma.customFieldDefinition.delete({ where: { id } });
    await this.auditMutation(
      actor,
      'CUSTOM_FIELD_DELETED',
      'CustomFieldDefinition',
      id,
      existing,
    );
    return { deleted: true };
  }

  async getWorkingDaysAndHolidays() {
    const [schedules, holidays] = await Promise.all([
      this.prisma.workSchedule.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.holiday.findMany({ orderBy: { date: 'asc' } }),
    ]);
    return { schedules, holidays };
  }

  async updateWorkSchedule(
    id: string,
    data: {
      workingDays?: number[];
      hoursPerDay?: number;
      holidayClockInPolicy?: 'BLOCK' | 'REQUIRE_APPROVAL' | 'ALLOW_AS_OVERTIME';
      weekendClockInPolicy?: 'BLOCK' | 'REQUIRE_APPROVAL' | 'ALLOW_AS_OVERTIME';
    },
    actor: ActorContext,
  ) {
    const existing = await this.prisma.workSchedule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Work schedule not found');
    const updated = await this.prisma.workSchedule.update({
      where: { id },
      data: {
        ...(data.workingDays !== undefined ? { workingDays: data.workingDays } : {}),
        ...(data.hoursPerDay !== undefined ? { hoursPerDay: data.hoursPerDay } : {}),
        ...(data.holidayClockInPolicy !== undefined
          ? { holidayClockInPolicy: data.holidayClockInPolicy }
          : {}),
        ...(data.weekendClockInPolicy !== undefined
          ? { weekendClockInPolicy: data.weekendClockInPolicy }
          : {}),
      },
    });
    await this.auditMutation(
      actor,
      'WORK_SCHEDULE_UPDATED',
      'WorkSchedule',
      id,
      existing,
      updated,
    );
    return updated;
  }

  async createHoliday(
    data: { name: string; date: string; isOptional?: boolean; description?: string },
    actor: ActorContext,
  ) {
    const parsed = new Date(data.date);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid holiday date');
    }
    const holiday = await this.prisma.holiday.create({
      data: {
        name: data.name.trim(),
        date: parsed,
        year: parsed.getUTCFullYear(),
        isOptional: data.isOptional ?? false,
        description: data.description ?? null,
      },
    });
    await this.auditMutation(
      actor,
      'HOLIDAY_CREATED',
      'Holiday',
      holiday.id,
      undefined,
      holiday,
    );
    return holiday;
  }

  async deleteHoliday(id: string, actor: ActorContext) {
    const existing = await this.prisma.holiday.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Holiday not found');
    await this.prisma.holiday.delete({ where: { id } });
    await this.auditMutation(actor, 'HOLIDAY_DELETED', 'Holiday', id, existing);
    return { deleted: true };
  }

  // ── Phase 2: Security Management ─────────────────────────────────────────
  listIpRules() {
    return this.prisma.ipRule.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createIpRule(
    data: { cidrOrIp: string; ruleType: 'ALLOW' | 'BLOCK'; description?: string },
    actor: ActorContext,
  ) {
    const cidrOrIp = data.cidrOrIp.trim();
    const existing = await this.prisma.ipRule.findUnique({ where: { cidrOrIp } });
    if (existing) throw new ConflictException(`IP rule for "${cidrOrIp}" already exists`);

    // Self-lockout guard: block adding an explicit BLOCK rule matching caller's own IP
    if (data.ruleType === 'BLOCK' && actor.ipAddress && cidrOrIp === actor.ipAddress) {
      throw new BadRequestException(
        `Blocked: "${cidrOrIp}" matches your current IP address and would lock you out.`,
      );
    }

    const rule = await this.prisma.ipRule.create({
      data: {
        cidrOrIp,
        ruleType: data.ruleType,
        description: data.description ?? null,
        createdById: actor.userId,
      },
    });
    await this.auditMutation(actor, 'IP_RULE_CREATED', 'IpRule', rule.id, undefined, rule);
    return rule;
  }

  async deleteIpRule(id: string, actor: ActorContext) {
    const existing = await this.prisma.ipRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('IP rule not found');
    await this.prisma.ipRule.delete({ where: { id } });
    await this.auditMutation(actor, 'IP_RULE_DELETED', 'IpRule', id, existing);
    return { deleted: true };
  }

  listSecurityEvents(params: { eventType?: string; limit?: number }) {
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    return this.prisma.securityEvent.findMany({
      where: params.eventType ? { eventType: params.eventType } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  // ── Phase 3: Workflows & Delegations ─────────────────────────────────────
  listWorkflows() {
    return this.prisma.approvalWorkflow.findMany({
      include: { levels: { orderBy: { levelOrder: 'asc' } } },
      orderBy: [{ module: 'asc' }, { name: 'asc' }],
    });
  }

  async createWorkflow(
    data: {
      module: string;
      name: string;
      description?: string;
      levels: Array<{
        levelOrder: number;
        approverType: 'MANAGER' | 'ROLE' | 'USER';
        approverRoleCode?: string;
        approverUserId?: string;
        minAmount?: number;
        maxAmount?: number;
      }>;
    },
    actor: ActorContext,
  ) {
    const workflow = await this.prisma.approvalWorkflow.create({
      data: {
        module: data.module.trim().toUpperCase(),
        name: data.name.trim(),
        description: data.description ?? null,
        levels: {
          create: (data.levels ?? []).map((lvl, idx) => ({
            levelOrder: lvl.levelOrder ?? idx + 1,
            approverType: lvl.approverType,
            approverRoleCode: lvl.approverRoleCode ?? null,
            approverUserId: lvl.approverUserId ?? null,
            minAmount: lvl.minAmount ?? null,
            maxAmount: lvl.maxAmount ?? null,
          })),
        },
      },
      include: { levels: { orderBy: { levelOrder: 'asc' } } },
    });
    await this.auditMutation(
      actor,
      'WORKFLOW_CREATED',
      'ApprovalWorkflow',
      workflow.id,
      undefined,
      workflow,
    );
    return workflow;
  }

  async deleteWorkflow(id: string, actor: ActorContext) {
    const existing = await this.prisma.approvalWorkflow.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Workflow not found');
    await this.prisma.approvalWorkflow.delete({ where: { id } });
    await this.auditMutation(actor, 'WORKFLOW_DELETED', 'ApprovalWorkflow', id, existing);
    return { deleted: true };
  }

  async simulateWorkflow(
    id: string,
    input: { amount?: number; employeeId?: string },
  ) {
    const workflow = await this.prisma.approvalWorkflow.findUnique({
      where: { id },
      include: { levels: { orderBy: { levelOrder: 'asc' } } },
    });
    if (!workflow) throw new NotFoundException('Workflow not found');

    const employee = input.employeeId
      ? await this.prisma.user.findUnique({
          where: { id: input.employeeId },
          select: {
            id: true,
            name: true,
            manager: { select: { id: true, name: true, email: true } },
          },
        })
      : null;

    const amount = input.amount ?? 0;
    const matchedLevels = workflow.levels.filter((lvl) => {
      const minOk = lvl.minAmount === null || amount >= Number(lvl.minAmount);
      const maxOk = lvl.maxAmount === null || amount <= Number(lvl.maxAmount);
      return minOk && maxOk;
    });

    const steps = matchedLevels.map((lvl) => ({
      levelOrder: lvl.levelOrder,
      approverType: lvl.approverType,
      resolvedTarget:
        lvl.approverType === 'MANAGER'
          ? employee?.manager
            ? `${employee.manager.name} (${employee.manager.email})`
            : 'Direct Reporting Manager'
          : lvl.approverType === 'ROLE'
            ? `Role: ${lvl.approverRoleCode ?? 'UNSET'}`
            : `User ID: ${lvl.approverUserId ?? 'UNSET'}`,
    }));

    return { workflowName: workflow.name, module: workflow.module, amount, steps };
  }

  listDelegations() {
    return this.prisma.approvalDelegation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createDelegation(
    data: {
      delegatorId: string;
      delegateId: string;
      module?: string;
      startDate: string;
      endDate: string;
      reason?: string;
    },
    actor: ActorContext,
  ) {
    if (data.delegatorId === data.delegateId) {
      throw new BadRequestException('Delegator and delegate cannot be the same user');
    }
    const delegation = await this.prisma.approvalDelegation.create({
      data: {
        delegatorId: data.delegatorId,
        delegateId: data.delegateId,
        module: (data.module ?? 'ALL').toUpperCase(),
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        reason: data.reason ?? null,
      },
    });
    await this.auditMutation(
      actor,
      'DELEGATION_CREATED',
      'ApprovalDelegation',
      delegation.id,
      undefined,
      delegation,
    );
    return delegation;
  }

  async deleteDelegation(id: string, actor: ActorContext) {
    const existing = await this.prisma.approvalDelegation.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Delegation not found');
    await this.prisma.approvalDelegation.delete({ where: { id } });
    await this.auditMutation(
      actor,
      'DELEGATION_DELETED',
      'ApprovalDelegation',
      id,
      existing,
    );
    return { deleted: true };
  }

  // ── Phase 3: Integrations (API Keys & Webhooks) ──────────────────────────
  listApiKeys() {
    return this.prisma.apiCredential.findMany({
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createApiKey(
    data: { name: string; scopes?: string[] },
    actor: ActorContext,
  ) {
    const rawKey = `ak_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const keyPrefix = rawKey.slice(0, 14);

    const credential = await this.prisma.apiCredential.create({
      data: {
        name: data.name.trim(),
        keyPrefix,
        keyHash,
        scopes: data.scopes?.length ? data.scopes : ['read:org', 'read:users'],
        createdById: actor.userId,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditMutation(
      actor,
      'API_KEY_CREATED',
      'ApiCredential',
      credential.id,
      undefined,
      { name: credential.name, keyPrefix: credential.keyPrefix },
    );

    return { credential, plaintextKey: rawKey };
  }

  async revokeApiKey(id: string, actor: ActorContext) {
    const existing = await this.prisma.apiCredential.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('API credential not found');
    await this.prisma.apiCredential.delete({ where: { id } });
    await this.auditMutation(actor, 'API_KEY_REVOKED', 'ApiCredential', id, {
      name: existing.name,
      keyPrefix: existing.keyPrefix,
    });
    return { deleted: true };
  }

  listWebhooks() {
    return this.prisma.webhookEndpoint.findMany({
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWebhook(
    data: { name: string; url: string; events?: string[] },
    actor: ActorContext,
  ) {
    const secret = crypto.randomBytes(20).toString('hex');
    const secretHash = crypto.createHash('sha256').update(secret).digest('hex');
    const webhook = await this.prisma.webhookEndpoint.create({
      data: {
        name: data.name.trim(),
        url: data.url.trim(),
        secretHash,
        events: data.events?.length ? data.events : ['user.invited', 'leave.approved'],
        createdById: actor.userId,
      },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });
    await this.auditMutation(
      actor,
      'WEBHOOK_CREATED',
      'WebhookEndpoint',
      webhook.id,
      undefined,
      webhook,
    );
    return { webhook, signingSecret: secret };
  }

  async deleteWebhook(id: string, actor: ActorContext) {
    const existing = await this.prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Webhook not found');
    await this.prisma.webhookEndpoint.delete({ where: { id } });
    await this.auditMutation(actor, 'WEBHOOK_DELETED', 'WebhookEndpoint', id, {
      name: existing.name,
      url: existing.url,
    });
    return { deleted: true };
  }

  async testWebhook(id: string, actor: ActorContext) {
    const webhook = await this.prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!webhook) throw new NotFoundException('Webhook not found');

    const payload = {
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      triggeredBy: actor.email,
    };

    const log = await this.prisma.webhookDeliveryLog.create({
      data: {
        webhookId: webhook.id,
        event: 'webhook.test',
        statusCode: 200,
        success: true,
        payloadJson: payload as Prisma.InputJsonValue,
        responseText: 'Simulated test delivery recorded',
      },
    });
    return log;
  }

  listWebhookLogs() {
    return this.prisma.webhookDeliveryLog.findMany({
      include: { webhook: { select: { name: true, url: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  // ── Phase 3: Data Management ─────────────────────────────────────────────
  listDataJobs() {
    return this.prisma.dataJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async exportData(entityType: string, actor: ActorContext) {
    const normalized = entityType.trim().toUpperCase();
    let rows: unknown[] = [];

    if (normalized === 'USERS') {
      rows = await this.prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
        orderBy: { name: 'asc' },
      });
    } else if (normalized === 'DEPARTMENTS') {
      rows = await this.prisma.department.findMany({
        select: { id: true, code: true, name: true, description: true, isActive: true },
        orderBy: { name: 'asc' },
      });
    } else if (normalized === 'HOLIDAYS') {
      rows = await this.prisma.holiday.findMany({ orderBy: { date: 'asc' } });
    } else {
      throw new BadRequestException(`Unsupported export entity: ${entityType}`);
    }

    const job = await this.prisma.dataJob.create({
      data: {
        jobType: 'EXPORT',
        entityType: normalized,
        status: 'COMPLETED',
        fileName: `${normalized.toLowerCase()}-export-${Date.now()}.json`,
        totalRows: rows.length,
        processedRows: rows.length,
        createdById: actor.userId,
      },
    });

    await this.auditMutation(actor, 'DATA_EXPORTED', 'DataJob', job.id, undefined, {
      entityType: normalized,
      rowCount: rows.length,
    });

    return { job, rows };
  }

  async importHolidays(
    rows: Array<{ name: string; date: string; isOptional?: boolean }>,
    actor: ActorContext,
  ) {
    let processed = 0;
    for (const r of rows) {
      if (!r.name || !r.date) continue;
      const parsed = new Date(r.date);
      if (Number.isNaN(parsed.getTime())) continue;
      await this.prisma.holiday.upsert({
        where: { date_name: { date: parsed, name: r.name.trim() } },
        update: { isOptional: !!r.isOptional },
        create: {
          name: r.name.trim(),
          date: parsed,
          year: parsed.getUTCFullYear(),
          isOptional: !!r.isOptional,
        },
      });
      processed += 1;
    }

    const job = await this.prisma.dataJob.create({
      data: {
        jobType: 'IMPORT',
        entityType: 'HOLIDAYS',
        status: 'COMPLETED',
        fileName: 'manual-holidays-import.json',
        totalRows: rows.length,
        processedRows: processed,
        createdById: actor.userId,
      },
    });

    await this.auditMutation(actor, 'DATA_IMPORTED', 'DataJob', job.id, undefined, {
      entityType: 'HOLIDAYS',
      processedRows: processed,
    });

    return job;
  }

  // ── Phase 4: System Monitoring ───────────────────────────────────────────
  listSystemLogs(params: { level?: string; source?: string; limit?: number }) {
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    return this.prisma.systemLog.findMany({
      where: {
        ...(params.level ? { level: params.level } : {}),
        ...(params.source ? { source: params.source } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  listBackgroundJobs() {
    return this.prisma.backgroundJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async retryBackgroundJob(id: string, actor: ActorContext) {
    const job = await this.prisma.backgroundJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Background job not found');

    const updated = await this.prisma.backgroundJob.update({
      where: { id },
      data: {
        status: 'QUEUED',
        attempts: { increment: 1 },
        lastError: null,
        runAt: new Date(),
      },
    });
    await this.auditMutation(
      actor,
      'BACKGROUND_JOB_RETRIED',
      'BackgroundJob',
      id,
      job,
      updated,
    );
    return updated;
  }
}
