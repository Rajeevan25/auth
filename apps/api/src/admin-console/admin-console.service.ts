import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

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
    data: { email: string; name?: string; roleCode?: UserRole; departmentId?: string },
    actor: ActorContext,
  ) {
    const email = data.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictException(`User with email "${email}" already exists`);
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await this.prisma.userInvite.create({
      data: {
        email,
        name: data.name ?? null,
        roleCode: data.roleCode ?? UserRole.EMPLOYEE,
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
      { email: invite.email, roleCode: invite.roleCode, expiresAt: invite.expiresAt },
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
  async listRolesAndPermissions() {
    const [roles, permissions, userCounts] = await Promise.all([
      this.prisma.role.findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: [{ level: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { key: 'asc' }] }),
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);

    const countMap = new Map(userCounts.map((c) => [c.role as string, c._count._all]));

    return {
      roles: roles.map((r) => ({
        ...r,
        userCount: countMap.get(r.code) ?? 0,
        permissionKeys: r.permissions.map((rp) => rp.permission.key),
      })),
      permissions,
    };
  }

  async createCustomRole(
    data: { code: string; name: string; description?: string; level?: number },
    actor: ActorContext,
  ) {
    const normalizedCode = data.code.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await this.prisma.role.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      throw new ConflictException(`Role code "${normalizedCode}" already exists`);
    }
    const role = await this.prisma.role.create({
      data: {
        code: normalizedCode,
        name: data.name.trim(),
        description: data.description ?? null,
        level: data.level ?? 20,
        isSystem: false,
      },
    });
    await this.auditMutation(actor, 'ROLE_CREATED', 'Role', role.id, undefined, role);
    return role;
  }

  async updateRolePermissions(
    roleId: string,
    permissionKeys: string[],
    actor: ActorContext,
  ) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    if (role.code === UserRole.SUPER_ADMIN) {
      throw new BadRequestException('SUPER_ADMIN permissions cannot be modified');
    }

    const perms = await this.prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
    });

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId } }),
      ...perms.map((p) =>
        this.prisma.rolePermission.create({
          data: { roleId, permissionId: p.id },
        }),
      ),
    ]);

    await this.auditMutation(
      actor,
      'ROLE_PERMISSIONS_UPDATED',
      'Role',
      roleId,
      { permissionKeys: role.permissions.map((p) => p.permission.key) },
      { permissionKeys: perms.map((p) => p.key) },
    );

    return { roleId, permissionKeys: perms.map((p) => p.key) };
  }

  async deleteCustomRole(roleId: string, actor: ActorContext) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystem) {
      throw new BadRequestException('System roles cannot be deleted');
    }
    await this.prisma.role.delete({ where: { id: roleId } });
    await this.auditMutation(actor, 'ROLE_DELETED', 'Role', roleId, role, undefined);
    return { deleted: true };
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
