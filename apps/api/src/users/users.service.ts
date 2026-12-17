import crypto from 'crypto';
import { Injectable, Optional } from '@nestjs/common';
import {
  AssignmentType,
  LifecycleEventStatus,
  LifecycleEventType,
  UserRole,
} from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PermissionCacheService } from '../auth/permission-cache.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import { hashPassword } from '../utils/password.utils';
import {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateMyProfileDto,
  UpdateUserDto,
  UpdateUserOrgDto,
  UpdateUserStatusDto,
} from './dto/user.dto';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaService,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly numbering?: NumberingService,
    @Optional() private readonly permissionCache?: PermissionCacheService,
  ) {}

  private generateTempPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const all = upper + lower + digits;
    const pick = (chars: string) => chars[crypto.randomInt(chars.length)];
    const chars = [pick(upper), pick(lower), pick(digits)];
    for (let i = 0; i < 7; i++) chars.push(pick(all));
    // Shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }

  private assertCanManageRole(actorRole: string, targetRole: UserRole) {
    if (actorRole === UserRole.SUPER_ADMIN) {
      return;
    }
    if (actorRole === UserRole.ADMIN) {
      if (targetRole === UserRole.SUPER_ADMIN) {
        throw new ForbiddenError('Only a Super Admin can manage Super Admin accounts');
      }
      return;
    }
    if (actorRole === UserRole.HR_MANAGER) {
      if (targetRole === UserRole.SUPER_ADMIN || targetRole === UserRole.ADMIN) {
        throw new ForbiddenError('HR Manager cannot manage Admin or Super Admin accounts');
      }
      return;
    }
    throw new ForbiddenError('You do not have permission to manage this role');
  }

  private async validateOrgReferences(params: {
    userId?: string;
    departmentId?: string | null;
    designationId?: string | null;
    effectiveDepartmentId?: string | null;
    effectiveDesignationId?: string | null;
    managerId?: string | null;
  }) {
    if (params.departmentId) {
      const dept = await this.prisma.department.findUnique({
        where: { id: params.departmentId },
        select: { id: true, isActive: true },
      });
      if (!dept) throw new NotFoundError('Department not found');
      if (!dept.isActive) throw new BadRequestError('Cannot assign an inactive department');
    }

    const checkDesigId =
      params.effectiveDesignationId !== undefined
        ? params.effectiveDesignationId
        : params.designationId;
    const checkDeptId =
      params.effectiveDepartmentId !== undefined
        ? params.effectiveDepartmentId
        : params.departmentId;

    if (checkDesigId) {
      const desig = await this.prisma.designation.findUnique({
        where: { id: checkDesigId },
        select: { id: true, name: true, isActive: true, departmentId: true },
      });
      if (!desig) throw new NotFoundError('Designation not found');
      if (params.designationId && !desig.isActive) {
        throw new BadRequestError('Cannot assign an inactive designation');
      }
      if (desig.departmentId && desig.departmentId !== (checkDeptId ?? null)) {
        throw new BadRequestError(
          `Designation "${desig.name}" is linked to another department. Choose a company-wide designation or one matching the user's department.`,
        );
      }
    }

    if (params.managerId) {
      if (params.userId && params.managerId === params.userId) {
        throw new BadRequestError('A user cannot be their own manager');
      }

      const manager = await this.prisma.user.findUnique({
        where: { id: params.managerId },
        select: { id: true, isActive: true },
      });
      if (!manager) throw new NotFoundError('Manager user not found');
      if (!manager.isActive) throw new BadRequestError('Assigned manager must be active');

      // Prevent circular reporting chains
      if (params.userId) {
        let currentManagerId: string | null = params.managerId;
        const visited = new Set<string>([params.userId]);
        while (currentManagerId) {
          if (visited.has(currentManagerId)) {
            throw new BadRequestError('Circular manager hierarchy detected');
          }
          visited.add(currentManagerId);
          const ancestor: { managerId: string | null } | null =
            await this.prisma.user.findUnique({
              where: { id: currentManagerId },
              select: { managerId: true },
            });
          currentManagerId = ancestor?.managerId ?? null;
        }
      }
    }
  }

  async findAll(
    query: ListUsersQueryDto,
    actor?: { userId: string; role: string },
  ) {
    if (
      actor &&
      (actor.role === UserRole.MANAGER || actor.role === UserRole.TEAM_LEAD)
    ) {
      if (typeof this.usersRepository.getReportingSubtreeIds === 'function') {
        const subtreeIds = await this.usersRepository.getReportingSubtreeIds(actor.userId);
        return this.usersRepository.findAll({
          ...query,
          userIds: subtreeIds.length > 0 ? subtreeIds : [actor.userId],
        });
      }
      return this.usersRepository.findAll({
        ...query,
        managerId: actor.userId,
      });
    }
    return this.usersRepository.findAll(query);
  }

  private projectUserForActor<T extends Record<string, any>>(
    user: T,
    actor?: { userId: string; role: string },
  ) {
    if (!actor || actor.userId === user.id) {
      return user;
    }

    const role = actor.role;
    const isAdminHr =
      role === UserRole.SUPER_ADMIN ||
      role === UserRole.ADMIN ||
      role === UserRole.HR_MANAGER;

    if (isAdminHr) {
      return user;
    }

    const { failedAttempts: _fa, mustChangePassword: _mcp, ...withoutSecurity } = user;

    if (role === UserRole.HR_EXECUTIVE) {
      return withoutSecurity;
    }

    const profile = user.profile as Record<string, any> | null | undefined;
    if (!profile) {
      return withoutSecurity;
    }

    if (role === UserRole.MANAGER || role === UserRole.TEAM_LEAD) {
      return {
        ...withoutSecurity,
        profile: {
          employeeCode: profile.employeeCode ?? null,
          avatarUrl: profile.avatarUrl ?? null,
          phone: profile.phone ?? null,
          joiningDate: profile.joiningDate ?? null,
          employmentType: profile.employmentType ?? null,
          workLocation: profile.workLocation ?? null,
          emergencyContactName: profile.emergencyContactName ?? null,
          emergencyContactPhone: profile.emergencyContactPhone ?? null,
          emergencyContactRelation: profile.emergencyContactRelation ?? null,
        },
      };
    }

    return {
      ...withoutSecurity,
      profile: {
        employeeCode: profile.employeeCode ?? null,
        avatarUrl: profile.avatarUrl ?? null,
        joiningDate: profile.joiningDate ?? null,
        employmentType: profile.employmentType ?? null,
        workLocation: profile.workLocation ?? null,
      },
    };
  }

  async findById(id: string, actor?: { userId: string; role: string }) {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (
      actor &&
      (actor.role === UserRole.MANAGER || actor.role === UserRole.TEAM_LEAD) &&
      actor.userId !== id &&
      user.managerId !== actor.userId
    ) {
      const subtreeIds =
        typeof this.usersRepository.getReportingSubtreeIds === 'function'
          ? await this.usersRepository.getReportingSubtreeIds(actor.userId)
          : [];
      if (!subtreeIds.includes(id)) {
        throw new ForbiddenError('Managers can only view their own profile or reporting team');
      }
    }

    return this.projectUserForActor(user, actor);
  }

  async getActivitySummary(id: string, actor: { userId: string; role: string }) {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isSelf = actor.userId === id;
    const isHrAdmin =
      actor.role === UserRole.SUPER_ADMIN ||
      actor.role === UserRole.ADMIN ||
      actor.role === UserRole.HR_MANAGER ||
      actor.role === UserRole.HR_EXECUTIVE;
    const isManagerOrLead =
      actor.role === UserRole.MANAGER || actor.role === UserRole.TEAM_LEAD;

    if (!isSelf && !isHrAdmin && !isManagerOrLead) {
      throw new ForbiddenError('You do not have permission to view this user activity');
    }

    if (isManagerOrLead && !isSelf && user.managerId !== actor.userId) {
      throw new ForbiddenError('Managers can only view activity for their own direct reports');
    }

    const currentYear = new Date().getFullYear();

    const [leaveBalances, leaveRequests, attendanceRecords, timesheets] = await Promise.all([
      this.prisma.leaveBalance.findMany({
        where: { employeeId: id, year: currentYear },
        select: {
          id: true,
          year: true,
          entitled: true,
          carriedForward: true,
          accrued: true,
          adjusted: true,
          used: true,
          pending: true,
          leaveType: { select: { id: true, name: true, code: true } },
        },
        orderBy: { leaveType: { name: 'asc' } },
      }),
      this.prisma.leaveRequest.findMany({
        where: { employeeId: id },
        select: {
          id: true,
          requestNumber: true,
          startDate: true,
          endDate: true,
          totalDays: true,
          status: true,
          leaveType: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.attendanceRecord.findMany({
        where: { userId: id },
        select: {
          id: true,
          workDate: true,
          clockInAt: true,
          clockOutAt: true,
          status: true,
          totalWorkingMinutes: true,
          overtimeMinutes: true,
          lateMinutes: true,
        },
        orderBy: { workDate: 'desc' },
        take: 30,
      }),
      this.prisma.timesheet.findMany({
        where: { userId: id },
        select: {
          id: true,
          periodStart: true,
          periodEnd: true,
          status: true,
          totalMinutes: true,
          billableMinutes: true,
          submittedAt: true,
        },
        orderBy: { periodStart: 'desc' },
        take: 10,
      }),
    ]);

    return {
      leaveBalances,
      leaveRequests,
      attendanceRecords,
      timesheets,
    };
  }

  async create(actorRole: string, dto: CreateUserDto) {
    this.assertCanManageRole(actorRole, dto.role);

    const existingEmail = await this.usersRepository.findByEmail(dto.email);
    if (existingEmail) {
      throw new ConflictError('A user with this email already exists');
    }

    let resolvedEmployeeCode = dto.profile?.employeeCode?.trim() || undefined;
    if (resolvedEmployeeCode) {
      const existingCode = await this.usersRepository.findByEmployeeCode(resolvedEmployeeCode);
      if (existingCode) {
        throw new ConflictError('A user with this employee code already exists');
      }
    } else if (this.numbering) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = await this.numbering.next('EMPLOYEE');
        const collision = await this.usersRepository.findByEmployeeCode(candidate);
        if (!collision) {
          resolvedEmployeeCode = candidate;
          break;
        }
      }
    }

    await this.validateOrgReferences({
      departmentId: dto.departmentId,
      designationId: dto.designationId,
      managerId: dto.managerId,
    });

    let resolvedWorkLocation = dto.profile?.workLocation?.trim() || undefined;
    if (dto.branchId) {
      const branch = await this.prisma.branchLocation.findUnique({
        where: { id: dto.branchId },
        select: { id: true, name: true, isActive: true },
      });
      if (!branch) throw new NotFoundError('Branch location not found');
      if (!branch.isActive) throw new BadRequestError('Cannot assign an inactive branch location');
      if (!resolvedWorkLocation) resolvedWorkLocation = branch.name;
    }

    if (dto.shiftConfigId) {
      const shift = await this.prisma.shiftConfig.findUnique({
        where: { id: dto.shiftConfigId },
        select: { id: true },
      });
      if (!shift) throw new NotFoundError('Shift configuration not found');
    }

    const rawTempPassword = dto.password || this.generateTempPassword();
    const passwordHash = await hashPassword(rawTempPassword);

    const mergedProfile = {
      ...(dto.profile ?? {}),
      ...(resolvedEmployeeCode ? { employeeCode: resolvedEmployeeCode } : {}),
      ...(resolvedWorkLocation ? { workLocation: resolvedWorkLocation } : {}),
    };

    const created = await this.usersRepository.createWithProfile({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: dto.role,
      departmentId: dto.departmentId,
      designationId: dto.designationId,
      managerId: dto.managerId,
      branchId: dto.branchId,
      shiftConfigId: dto.shiftConfigId,
      profile: Object.keys(mergedProfile).length > 0 ? mergedProfile : dto.profile,
    });

    const recipientEmail = dto.profile?.personalEmail || created.email;
    const inviteSent = this.mailService
      ? await this.mailService.sendEmployeeInvite({
          to: recipientEmail,
          name: created.name,
          workEmail: created.email,
          tempPassword: rawTempPassword,
        })
      : false;

    return {
      ...created,
      inviteMeta: {
        inviteSent,
        sentTo: recipientEmail,
        tempPassword: rawTempPassword,
      },
    };
  }

  async update(actorRole: string, targetUserId: string, dto: UpdateUserDto) {
    const target = await this.findById(targetUserId);
    this.assertCanManageRole(actorRole, target.role);

    if (dto.email) {
      const existingEmail = await this.usersRepository.findByEmail(dto.email, targetUserId);
      if (existingEmail) {
        throw new ConflictError('A user with this email already exists');
      }
    }

    if (dto.profile?.employeeCode) {
      const existingCode = await this.usersRepository.findByEmployeeCode(
        dto.profile.employeeCode,
        targetUserId,
      );
      if (existingCode) {
        throw new ConflictError('A user with this employee code already exists');
      }
    }

    return this.usersRepository.updateWithProfile(targetUserId, {
      name: dto.name,
      email: dto.email,
      profile: dto.profile,
    });
  }

  async updateOrg(
    actorUserId: string,
    actorRole: string,
    targetUserId: string,
    dto: UpdateUserOrgDto,
  ) {
    const target = await this.findById(targetUserId);
    this.assertCanManageRole(actorRole, target.role);

    if (actorUserId === targetUserId && dto.role !== undefined && dto.role !== target.role) {
      throw new ForbiddenError('You cannot change your own role');
    }

    if (dto.role) {
      this.assertCanManageRole(actorRole, dto.role);
    }

    await this.validateOrgReferences({
      userId: targetUserId,
      departmentId: dto.departmentId,
      designationId: dto.designationId,
      effectiveDepartmentId:
        dto.departmentId !== undefined ? dto.departmentId : target.departmentId,
      effectiveDesignationId:
        dto.designationId !== undefined ? dto.designationId : target.designationId,
      managerId: dto.managerId,
    });

    const updated = await this.usersRepository.updateOrg(targetUserId, dto);
    if (dto.role !== undefined) {
      this.permissionCache?.invalidateUser(targetUserId);
    }

    if (this.prisma.lifecycleEvent && this.prisma.employmentRecord) {
      const openPrimary = await this.prisma.employmentRecord.findFirst({
        where: {
          employeeId: targetUserId,
          assignmentType: AssignmentType.PRIMARY,
          validTo: null,
          supersededAt: null,
        },
      });
      if (openPrimary) {
        const eventNumber = this.numbering
          ? await this.numbering.next('LIFECYCLE_EVENT')
          : `EVT-${Date.now()}`;
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        const ev = await this.prisma.lifecycleEvent.create({
          data: {
            eventNumber,
            employeeId: targetUserId,
            legalEntityId: openPrimary.legalEntityId,
            eventType: LifecycleEventType.CORRECTION,
            effectiveDate: today,
            status: LifecycleEventStatus.APPLIED,
            previousJson: {
              departmentId: target.departmentId,
              designationId: target.designationId,
              managerId: target.managerId,
            },
            proposedJson: {
              departmentId: dto.departmentId ?? target.departmentId,
              designationId: dto.designationId ?? target.designationId,
              managerId: dto.managerId ?? target.managerId,
            },
            reason: 'Direct org update via Employee Management',
            appliedAt: new Date(),
            appliedById: actorUserId,
            source: 'USERS_ORG_UPDATE',
            createdById: actorUserId,
          },
        });
        if (openPrimary.validFrom < today) {
          await this.prisma.employmentRecord.update({
            where: { id: openPrimary.id },
            data: { validTo: today },
          });
        } else {
          await this.prisma.employmentRecord.update({
            where: { id: openPrimary.id },
            data: { supersededAt: new Date(), supersededById: ev.id },
          });
        }
        await this.prisma.employmentRecord.create({
          data: {
            employeeId: targetUserId,
            legalEntityId: openPrimary.legalEntityId,
            departmentId: dto.departmentId !== undefined ? dto.departmentId : openPrimary.departmentId,
            designationId: dto.designationId !== undefined ? dto.designationId : openPrimary.designationId,
            gradeId: openPrimary.gradeId,
            managerId: dto.managerId !== undefined ? dto.managerId : openPrimary.managerId,
            branchId: openPrimary.branchId,
            employmentType: openPrimary.employmentType,
            employeeCategoryId: openPrimary.employeeCategoryId,
            employmentStatus: openPrimary.employmentStatus,
            assignmentType: AssignmentType.PRIMARY,
            validFrom: today,
            sourceEventId: ev.id,
          },
        });
      }
    }

    return updated;
  }

  async updateStatus(
    actorUserId: string,
    actorRole: string,
    targetUserId: string,
    dto: UpdateUserStatusDto,
  ) {
    const target = await this.findById(targetUserId);
    this.assertCanManageRole(actorRole, target.role);

    if (actorUserId === targetUserId && dto.isActive === false) {
      throw new BadRequestError('You cannot deactivate your own account');
    }

    if (dto.isActive === false) {
      const [activeReports, headedDepts] = await Promise.all([
        this.prisma.user.count({ where: { managerId: targetUserId, isActive: true } }),
        this.prisma.department.count({ where: { headId: targetUserId, isActive: true } }),
      ]);
      if (activeReports > 0) {
        throw new BadRequestError(
          `Cannot deactivate user with ${activeReports} active direct report(s). Reassign them first.`,
        );
      }
      if (headedDepts > 0) {
        throw new BadRequestError(
          `Cannot deactivate user who heads ${headedDepts} active department(s). Reassign department head first.`,
        );
      }
    }

    const updateData: {
      isActive?: boolean;
      failedAttempts?: number;
      lockedUntil?: Date | null;
    } = {};

    if (dto.isActive !== undefined) {
      updateData.isActive = dto.isActive;
    }
    if (dto.unlockAccount) {
      updateData.failedAttempts = 0;
      updateData.lockedUntil = null;
    }

    const updated = await this.usersRepository.updateStatus(targetUserId, updateData);
    this.permissionCache?.invalidateUser(targetUserId);

    // Revoke active sessions immediately when deactivating a user
    if (dto.isActive === false) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return updated;
  }

  async updateMyProfile(userId: string, dto: UpdateMyProfileDto) {
    await this.findById(userId);
    const { name, ...profileFields } = dto;

    return this.usersRepository.updateWithProfile(userId, {
      name,
      profile: profileFields,
    });
  }
}
