import { Injectable } from '@nestjs/common';
import {
  LeadershipRole,
  LeadershipScope,
  Prisma,
  ProjectStatus,
  TaskStatus,
  TeamStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkUserContext } from '../work-access/work-access.types';
import {
  AddTeamMemberDto,
  AssignTeamHeadDto,
  AssignTeamLeadershipDto,
  CreateTeamDto,
  CreateTeamProgressReportDto,
  ListTeamsQueryDto,
  UpdateTeamDto,
  UpdateTeamMemberDto,
  UpsertTeamBoardColumnsDto,
} from './dto/team.dto';

function toNumber(val: Prisma.Decimal | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  return Number(val);
}

function toNullableNumber(val: Prisma.Decimal | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  return Number(val);
}

function getUtcStartOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function getMondayOfWeekUtc(dateStr?: string): { start: Date; end: Date; startStr: string; endStr: string } {
  const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : getUtcStartOfToday();
  const day = base.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const start = new Date(base.getTime());
  start.setUTCDate(start.getUTCDate() + diffToMon);
  const end = new Date(start.getTime());
  end.setUTCDate(end.getUTCDate() + 6);
  return {
    start,
    end,
    startStr: start.toISOString().slice(0, 10),
    endStr: end.toISOString().slice(0, 10),
  };
}

function isTaskOverdue(dueDate: Date | null, status: TaskStatus, todayStart: Date): boolean {
  if (!dueDate) return false;
  if (status === TaskStatus.APPROVED || status === TaskStatus.CANCELLED) return false;
  return dueDate.getTime() < todayStart.getTime();
}

function isTaskCompletedOnTime(dueDate: Date | null, completedAt: Date | null): boolean | null {
  if (!dueDate || !completedAt) return null;
  const endOfDue = new Date(
    Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate(), 23, 59, 59, 999),
  );
  return completedAt.getTime() <= endOfDue.getTime();
}

const USER_MINI_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

@Injectable()
export class TeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
    private readonly workScope: WorkScopeService,
  ) {}

  private async ensureTeamWithProject(teamId: string) {
    const team = await this.prisma.projectTeam.findUnique({
      where: { id: teamId },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            owningDepartmentId: true,
            projectManagerId: true,
            sponsorId: true,
            participatingDepartments: { select: { departmentId: true } },
          },
        },
        head: { select: USER_MINI_SELECT },
      },
    });
    if (!team) {
      throw new NotFoundError('Project team not found');
    }
    return team;
  }

  private async validateActiveUser(userId: string, label = 'User') {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true, isActive: true, departmentId: true },
    });
    if (!user) {
      throw new NotFoundError(`${label} not found`);
    }
    if (!user.isActive) {
      throw new BadRequestError(`${label} must be an active user`);
    }
    return user;
  }

  private assertNotEmployeeRoleForTeamLead(role: string | undefined) {
    if (role === 'EMPLOYEE') {
      throw new BadRequestError(
        'Users with the EMPLOYEE role cannot be assigned as Team Head / Team Leader',
      );
    }
  }

  private async assertCanViewTeamOperations(teamId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTeam(teamId, actor);
    const team = await this.ensureTeamWithProject(teamId);
    const isAdminOrHr =
      this.workAccess.isAdmin(actor.role) ||
      actor.role === 'HR_MANAGER' ||
      actor.role === 'FINANCE_MANAGER';
    const isDeptHead = team.project.owningDepartmentId
      ? await this.workAccess.isDepartmentHead(
          actor.userId,
          team.project.owningDepartmentId,
        )
      : false;
    const isTeamOrProjectLeader =
      team.headId === actor.userId ||
      team.subLeaderId === actor.userId ||
      team.project.projectManagerId === actor.userId ||
      team.project.sponsorId === actor.userId;

    if (!isAdminOrHr && !isDeptHead && !isTeamOrProjectLeader) {
      throw new ForbiddenError(
        'Only team leaders, project managers, or department heads can view team operations, reports, and timesheets',
      );
    }
    return team;
  }

  private assertCrossDepartmentAllowed(
    userDepartmentId: string | null | undefined,
    project: {
      owningDepartmentId: string | null;
      participatingDepartments?: Array<{ departmentId: string }>;
    },
  ) {
    if (!project.owningDepartmentId || !userDepartmentId) {
      return;
    }
    if (userDepartmentId === project.owningDepartmentId) {
      return;
    }
    const isParticipating = (project.participatingDepartments ?? []).some(
      (pd) => pd.departmentId === userDepartmentId,
    );
    if (!isParticipating) {
      throw new BadRequestError(
        'Employee belongs to another department that is not participating in this project. Add the department as a participating department first.',
      );
    }
  }

  private async getActiveAllocationTotal(userId: string): Promise<number> {
    const rows = await this.prisma.projectTeamMember.findMany({
      where: {
        userId,
        isActive: true,
        team: {
          status: { in: [TeamStatus.ACTIVE, TeamStatus.PAUSED] },
          project: {
            status: {
              notIn: [
                ProjectStatus.CANCELLED,
                ProjectStatus.REJECTED,
                ProjectStatus.ARCHIVED,
              ],
            },
          },
        },
      },
      select: { allocationPercent: true },
    });
    return rows.reduce((sum, r) => sum + r.allocationPercent, 0);
  }

  async listTeams(query: ListTeamsQueryDto, actor: WorkUserContext) {
    const where: Prisma.ProjectTeamWhereInput = {};

    if (query.projectId) {
      where.projectId = query.projectId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { project: { name: { contains: query.search, mode: 'insensitive' } } },
        { project: { code: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    if (query.scope === 'headed') {
      where.headId = actor.userId;
    } else if (query.scope === 'mine') {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { headId: actor.userId },
            { members: { some: { userId: actor.userId, isActive: true } } },
          ],
        },
      ];
    }

    const visibilityWhere = await this.workScope.buildTeamVisibilityWhere(actor);
    const isDefaultAllScope = query.scope !== 'headed' && query.scope !== 'mine';
    const isGlobalViewer =
      this.workAccess.isAdmin(actor.role) || actor.role === 'HR_MANAGER';

    if (isDefaultAllScope && !isGlobalViewer) {
      const actorDeptId = (
        await this.prisma.user?.findUnique?.({
          where: { id: actor.userId },
          select: { departmentId: true },
        })
      )?.departmentId;

      if (actorDeptId) {
        const deptSummaryWhere: Prisma.ProjectTeamWhereInput = {
          AND: [
            { status: TeamStatus.ACTIVE },
            {
              project: {
                AND: [
                  {
                    OR: [
                      { owningDepartmentId: actorDeptId },
                      {
                        participatingDepartments: {
                          some: { departmentId: actorDeptId },
                        },
                      },
                    ],
                  },
                  {
                    status: {
                      in: [
                        ProjectStatus.ACTIVE,
                        ProjectStatus.IN_PROGRESS,
                        ProjectStatus.ON_HOLD,
                        ProjectStatus.TESTING_REVIEW,
                        ProjectStatus.COMPLETED,
                      ],
                    },
                  },
                  { visibility: { not: 'RESTRICTED' } },
                ],
              },
            },
          ],
        };

        where.AND = [
          ...(Array.isArray(where.AND) ? where.AND : []),
          { OR: [visibilityWhere, deptSummaryWhere] },
        ];
      } else if (Object.keys(visibilityWhere).length > 0) {
        where.AND = [
          ...(Array.isArray(where.AND) ? where.AND : []),
          visibilityWhere,
        ];
      }
    } else if (Object.keys(visibilityWhere).length > 0) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        visibilityWhere,
      ];
    }

    const headedDeptIds = isGlobalViewer
      ? []
      : await this.workAccess.getHeadedDepartmentIds(actor.userId);

    const teams = await this.prisma.projectTeam.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            owningDepartmentId: true,
            projectManagerId: true,
            sponsorId: true,
            owningDepartment: { select: { id: true, name: true, code: true } },
          },
        },
        head: { select: USER_MINI_SELECT },
        members: {
          where: { userId: actor.userId, isActive: true },
          select: { id: true },
        },
        _count: {
          select: {
            members: { where: { isActive: true } },
            tasks: { where: { isActive: true } },
          },
        },
        tasks: {
          where: { isActive: true },
          select: { status: true },
        },
      },
      orderBy: [{ project: { name: 'asc' } }, { name: 'asc' }],
    });

    return teams.map((t) => {
      const isMember =
        isGlobalViewer ||
        t.headId === actor.userId ||
        t.subLeaderId === actor.userId ||
        t.project.projectManagerId === actor.userId ||
        t.project.sponsorId === actor.userId ||
        (t.project.owningDepartmentId
          ? headedDeptIds.includes(t.project.owningDepartmentId)
          : false) ||
        (t.members?.length ?? 0) > 0;

      if (!isMember) {
        return {
          id: t.id,
          projectId: t.projectId,
          name: t.name,
          code: t.code,
          description: null,
          headId: t.headId,
          head: t.head,
          status: t.status,
          objectives: null,
          weeklyCapacityHours: 0,
          project: t.project,
          memberCount: t._count.members,
          totalTasks: 0,
          completedTasks: 0,
          completionRate: 0,
          isMember: false,
          isSummaryOnly: true,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        };
      }

      const totalTasks = t.tasks.length;
      const completedTasks = t.tasks.filter((task) => task.status === TaskStatus.APPROVED).length;
      return {
        id: t.id,
        projectId: t.projectId,
        name: t.name,
        code: t.code,
        description: t.description,
        headId: t.headId,
        head: t.head,
        status: t.status,
        objectives: t.objectives,
        weeklyCapacityHours: toNumber(t.weeklyCapacityHours, 40),
        project: t.project,
        memberCount: t._count.members,
        totalTasks,
        completedTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        isMember: true,
        isSummaryOnly: false,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      };
    });
  }

  async getTeamById(teamId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTeam(teamId, actor);
    const team = await this.prisma.projectTeam.findUnique({
      where: { id: teamId },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            owningDepartmentId: true,
            projectManagerId: true,
            sponsorId: true,
            owningDepartment: { select: { id: true, name: true, code: true } },
            projectManager: { select: USER_MINI_SELECT },
          },
        },
        head: { select: USER_MINI_SELECT },
        members: {
          where: { isActive: true },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                designation: { select: { id: true, name: true, code: true } },
                department: { select: { id: true, name: true, code: true } },
              },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!team) {
      throw new NotFoundError('Project team not found');
    }

    const canManageProject = await this.workAccess.canManageProject(actor, team.project);
    const canManageMembers = this.workAccess.canManageTeamMembers(actor, team, team.project);
    const canAssignHead = await this.workAccess.canAssignTeamHead(actor, team.project);
    const isTeamHead =
      this.workAccess.isAdmin(actor.role) || team.headId === actor.userId;

    return {
      ...team,
      weeklyCapacityHours: toNumber(team.weeklyCapacityHours, 40),
      members: team.members.map((m) => ({
        ...m,
        weeklyCapacityHours: toNullableNumber(m.weeklyCapacityHours),
      })),
      permissions: {
        canManageProject,
        canManageMembers,
        canAssignHead,
        isTeamHead,
      },
    };
  }

  async createTeam(dto: CreateTeamDto, actor: WorkUserContext) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: {
        id: true,
        owningDepartmentId: true,
        projectManagerId: true,
      },
    });
    if (!project) {
      throw new NotFoundError('Associated project not found');
    }

    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can create project teams',
      );
    }

    const conflict = await this.prisma.projectTeam.findUnique({
      where: { projectId_code: { projectId: dto.projectId, code: dto.code } },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictError(`Team code "${dto.code}" already exists in this project`);
    }

    if (dto.headId) {
      const headUser = await this.validateActiveUser(dto.headId, 'Team head');
      this.assertNotEmployeeRoleForTeamLead(headUser.role);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const team = await tx.projectTeam.create({
        data: {
          projectId: dto.projectId,
          name: dto.name,
          code: dto.code,
          description: dto.description ?? null,
          headId: dto.headId ?? null,
          status: dto.status,
          objectives: dto.objectives ?? null,
          weeklyCapacityHours: dto.weeklyCapacityHours,
        },
        include: {
          head: { select: USER_MINI_SELECT },
          project: { select: { id: true, code: true, name: true } },
        },
      });

      if (dto.headId) {
        await tx.projectTeamMember.upsert({
          where: { teamId_userId: { teamId: team.id, userId: dto.headId } },
          update: { isActive: true, roleInTeam: 'TEAM_HEAD', leftAt: null },
          create: {
            teamId: team.id,
            userId: dto.headId,
            roleInTeam: 'TEAM_HEAD',
            allocationPercent: 100,
            weeklyCapacityHours: 40,
            isActive: true,
          },
        });
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: dto.projectId, userId: dto.headId } },
          update: { role: 'TEAM_HEAD' },
          create: { projectId: dto.projectId, userId: dto.headId, role: 'TEAM_HEAD' },
        });
      }

      await tx.teamActivityLog.create({
        data: {
          teamId: team.id,
          actorId: actor.userId,
          action: 'TEAM_CREATED',
          detailsJson: { code: team.code, name: team.name, headId: dto.headId ?? null },
        },
      });

      return team;
    });

    return {
      ...created,
      weeklyCapacityHours: toNumber(created.weeklyCapacityHours, 40),
    };
  }

  async updateTeam(teamId: string, dto: UpdateTeamDto, actor: WorkUserContext) {
    const team = await this.ensureTeamWithProject(teamId);
    const canManage =
      (await this.workAccess.canManageProject(actor, team.project)) ||
      team.headId === actor.userId;
    if (!canManage) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can update this team');
    }

    if (dto.code && dto.code !== team.code) {
      const conflict = await this.prisma.projectTeam.findUnique({
        where: { projectId_code: { projectId: team.projectId, code: dto.code } },
        select: { id: true },
      });
      if (conflict) {
        throw new ConflictError(`Team code "${dto.code}" already exists in this project`);
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTeam.update({
        where: { id: teamId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.objectives !== undefined ? { objectives: dto.objectives } : {}),
          ...(dto.weeklyCapacityHours !== undefined
            ? { weeklyCapacityHours: dto.weeklyCapacityHours }
            : {}),
          ...(dto.allowMemberSubtaskDelegation !== undefined
            ? { allowMemberSubtaskDelegation: dto.allowMemberSubtaskDelegation }
            : {}),
        },
        include: { head: { select: USER_MINI_SELECT } },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'TEAM_UPDATED',
          detailsJson: { updatedFields: Object.keys(dto) },
        },
      });

      return saved;
    });

    return {
      ...updated,
      weeklyCapacityHours: toNumber(updated.weeklyCapacityHours, 40),
    };
  }

  async assignTeamHead(teamId: string, dto: AssignTeamHeadDto, actor: WorkUserContext) {
    const team = await this.ensureTeamWithProject(teamId);
    const allowed = await this.workAccess.canAssignTeamHead(actor, team.project);
    if (!allowed) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can assign the Team Head',
      );
    }

    let headName: string | null = null;
    if (dto.headId) {
      const user = await this.validateActiveUser(dto.headId, 'Team head');
      this.assertNotEmployeeRoleForTeamLead(user.role);
      headName = user.name;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTeam.update({
        where: { id: teamId },
        data: { headId: dto.headId },
        include: { head: { select: USER_MINI_SELECT } },
      });

      if (dto.headId) {
        await tx.projectTeamMember.upsert({
          where: { teamId_userId: { teamId, userId: dto.headId } },
          update: { isActive: true, roleInTeam: 'TEAM_HEAD', leftAt: null },
          create: {
            teamId,
            userId: dto.headId,
            roleInTeam: 'TEAM_HEAD',
            allocationPercent: 100,
            weeklyCapacityHours: 40,
            isActive: true,
          },
        });
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: team.projectId, userId: dto.headId } },
          update: { role: 'TEAM_HEAD' },
          create: { projectId: team.projectId, userId: dto.headId, role: 'TEAM_HEAD' },
        });
      }

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'TEAM_HEAD_ASSIGNED',
          detailsJson: {
            previousHeadId: team.headId,
            newHeadId: dto.headId,
            newHeadName: headName,
          },
        },
      });

      return saved;
    });

    return {
      ...updated,
      weeklyCapacityHours: toNumber(updated.weeklyCapacityHours, 40),
    };
  }

  async addTeamMember(teamId: string, dto: AddTeamMemberDto, actor: WorkUserContext) {
    const team = await this.ensureTeamWithProject(teamId);
    if (!this.workAccess.canManageTeamMembers(actor, team, team.project)) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can manage team members');
    }

    const user = await this.validateActiveUser(dto.userId, 'Team member');
    this.assertCrossDepartmentAllowed(user.departmentId, team.project);

    const member = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTeamMember.upsert({
        where: { teamId_userId: { teamId, userId: dto.userId } },
        update: {
          roleInTeam: dto.roleInTeam,
          allocationPercent: dto.allocationPercent,
          weeklyCapacityHours: dto.weeklyCapacityHours ?? null,
          isActive: true,
          leftAt: null,
        },
        create: {
          teamId,
          userId: dto.userId,
          roleInTeam: dto.roleInTeam,
          allocationPercent: dto.allocationPercent,
          weeklyCapacityHours: dto.weeklyCapacityHours ?? null,
          isActive: true,
        },
        include: {
          user: { select: USER_MINI_SELECT },
        },
      });

      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: team.projectId, userId: dto.userId } },
        update: { role: dto.roleInTeam },
        create: {
          projectId: team.projectId,
          userId: dto.userId,
          role: dto.roleInTeam,
        },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'MEMBER_ADDED',
          detailsJson: {
            userId: dto.userId,
            userName: user.name,
            roleInTeam: dto.roleInTeam,
            allocationPercent: dto.allocationPercent,
          },
        },
      });

      return saved;
    });

    const totalAllocationPercent = await this.getActiveAllocationTotal(dto.userId);

    return {
      member: {
        ...member,
        weeklyCapacityHours: toNullableNumber(member.weeklyCapacityHours),
      },
      allocationWarning:
        totalAllocationPercent > 100
          ? {
              overAllocated: true,
              totalAllocationPercent,
              message: `${user.name} is now allocated at ${totalAllocationPercent}% across active projects`,
            }
          : null,
    };
  }

  async updateTeamMember(
    teamId: string,
    userId: string,
    dto: UpdateTeamMemberDto,
    actor: WorkUserContext,
  ) {
    const team = await this.ensureTeamWithProject(teamId);
    if (!this.workAccess.canManageTeamMembers(actor, team, team.project)) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can update team members');
    }

    const existing = await this.prisma.projectTeamMember.findUnique({
      where: { teamId_userId: { teamId, userId } },
      include: { user: { select: USER_MINI_SELECT } },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundError('Active team member not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.projectTeamMember.update({
        where: { teamId_userId: { teamId, userId } },
        data: {
          ...(dto.roleInTeam !== undefined ? { roleInTeam: dto.roleInTeam } : {}),
          ...(dto.allocationPercent !== undefined
            ? { allocationPercent: dto.allocationPercent }
            : {}),
          ...(dto.weeklyCapacityHours !== undefined
            ? { weeklyCapacityHours: dto.weeklyCapacityHours }
            : {}),
        },
        include: { user: { select: USER_MINI_SELECT } },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'MEMBER_UPDATED',
          detailsJson: { userId, changes: dto },
        },
      });

      return saved;
    });

    const totalAllocationPercent = await this.getActiveAllocationTotal(userId);

    return {
      member: {
        ...updated,
        weeklyCapacityHours: toNullableNumber(updated.weeklyCapacityHours),
      },
      allocationWarning:
        totalAllocationPercent > 100
          ? {
              overAllocated: true,
              totalAllocationPercent,
              message: `${existing.user.name} is allocated at ${totalAllocationPercent}% across active projects`,
            }
          : null,
    };
  }

  async removeTeamMember(teamId: string, userId: string, actor: WorkUserContext) {
    const team = await this.ensureTeamWithProject(teamId);
    if (!this.workAccess.canManageTeamMembers(actor, team, team.project)) {
      throw new ForbiddenError('Only the Team Head, Project Manager, or Admin can remove team members');
    }

    const existing = await this.prisma.projectTeamMember.findUnique({
      where: { teamId_userId: { teamId, userId } },
      include: { user: { select: { name: true } } },
    });
    if (!existing || !existing.isActive) {
      throw new NotFoundError('Active team member not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.projectTeamMember.update({
        where: { teamId_userId: { teamId, userId } },
        data: { isActive: false, leftAt: new Date() },
      });

      const otherTeamsInProject = await tx.projectTeamMember.count({
        where: {
          userId,
          isActive: true,
          team: { projectId: team.projectId, id: { not: teamId } },
        },
      });
      if (otherTeamsInProject === 0 && team.project.projectManagerId !== userId) {
        await tx.projectMember.deleteMany({
          where: { projectId: team.projectId, userId },
        });
      }

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'MEMBER_REMOVED',
          detailsJson: { userId, userName: existing.user.name },
        },
      });
    });

    return { removed: true, userId };
  }

  // ─── Team Workload & Performance ───────────────────────────────────────────

  async getTeamWorkload(teamId: string, actor: WorkUserContext) {
    const team = await this.assertCanViewTeamOperations(teamId, actor);
    const todayStart = getUtcStartOfToday();

    const members = await this.prisma.projectTeamMember.findMany({
      where: { teamId, isActive: true },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            designation: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    const teamTasks = await this.prisma.projectTask.findMany({
      where: { teamId, isActive: true },
      select: {
        id: true,
        assigneeId: true,
        status: true,
        dueDate: true,
        estimatedHours: true,
        actualHours: true,
      },
    });

    const memberBreakdown = await Promise.all(
      members.map(async (m) => {
        const memberTasks = teamTasks.filter((t) => t.assigneeId === m.userId);
        const openTasks = memberTasks.filter(
          (t) => t.status !== TaskStatus.APPROVED && t.status !== TaskStatus.CANCELLED,
        );
        const inProgressCount = openTasks.filter(
          (t) => t.status === TaskStatus.IN_PROGRESS,
        ).length;
        const blockedCount = openTasks.filter((t) => t.status === TaskStatus.BLOCKED).length;
        const overdueCount = openTasks.filter((t) =>
          isTaskOverdue(t.dueDate, t.status, todayStart),
        ).length;
        const assignedEstimatedHours = openTasks.reduce(
          (s, t) => s + toNumber(t.estimatedHours, 0),
          0,
        );
        const weeklyCapacityHours =
          toNullableNumber(m.weeklyCapacityHours) ??
          Math.round((40 * m.allocationPercent) / 100);
        const totalOrgAllocationPercent = await this.getActiveAllocationTotal(m.userId);

        return {
          userId: m.userId,
          name: m.user.name,
          email: m.user.email,
          designation: m.user.designation,
          roleInTeam: m.roleInTeam,
          allocationPercent: m.allocationPercent,
          totalOrgAllocationPercent,
          isOverAllocated: totalOrgAllocationPercent > 100,
          weeklyCapacityHours,
          assignedEstimatedHours,
          utilizationPercent:
            weeklyCapacityHours > 0
              ? Math.round((assignedEstimatedHours / weeklyCapacityHours) * 100)
              : 0,
          openTaskCount: openTasks.length,
          inProgressCount,
          blockedCount,
          overdueCount,
        };
      }),
    );

    const unassignedOpenTasks = teamTasks.filter(
      (t) =>
        !t.assigneeId &&
        t.status !== TaskStatus.APPROVED &&
        t.status !== TaskStatus.CANCELLED,
    ).length;

    return {
      summary: {
        teamCapacityHours: toNumber(team.weeklyCapacityHours, 40),
        allocatedMemberHours: memberBreakdown.reduce((s, m) => s + m.weeklyCapacityHours, 0),
        openEstimatedHours: memberBreakdown.reduce((s, m) => s + m.assignedEstimatedHours, 0),
        totalOpenTasks: memberBreakdown.reduce((s, m) => s + m.openTaskCount, 0) + unassignedOpenTasks,
        unassignedOpenTasks,
        overdueTasks: memberBreakdown.reduce((s, m) => s + m.overdueCount, 0),
        overAllocatedMembers: memberBreakdown.filter((m) => m.isOverAllocated).length,
      },
      members: memberBreakdown,
    };
  }

  async getTeamPerformance(teamId: string, actor: WorkUserContext) {
    await this.assertCanViewTeamOperations(teamId, actor);
    const todayStart = getUtcStartOfToday();

    const [tasks, latestReport] = await Promise.all([
      this.prisma.projectTask.findMany({
        where: { teamId, isActive: true },
        select: {
          id: true,
          status: true,
          dueDate: true,
          completedAt: true,
          estimatedHours: true,
          actualHours: true,
        },
      }),
      this.prisma.teamProgressReport.findFirst({
        where: { teamId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, ragStatus: true, createdAt: true },
      }),
    ]);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
    const inProgressTasks = tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length;
    const inReviewTasks = tasks.filter((t) => t.status === TaskStatus.IN_REVIEW).length;
    const blockedTasks = tasks.filter((t) => t.status === TaskStatus.BLOCKED).length;
    const reworkTasks = tasks.filter((t) => t.status === TaskStatus.CHANGES_REQUESTED).length;
    const overdueTasks = tasks.filter((t) =>
      isTaskOverdue(t.dueDate, t.status, todayStart),
    ).length;

    let onTimeEligible = 0;
    let onTimeHit = 0;
    for (const t of tasks) {
      if (t.status === TaskStatus.APPROVED) {
        const onTime = isTaskCompletedOnTime(t.dueDate, t.completedAt);
        if (onTime !== null) {
          onTimeEligible += 1;
          if (onTime) onTimeHit += 1;
        }
      }
    }

    const estimatedHours = tasks.reduce((s, t) => s + toNumber(t.estimatedHours, 0), 0);
    const actualHours = tasks.reduce((s, t) => s + toNumber(t.actualHours, 0), 0);

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      inReviewTasks,
      blockedTasks,
      reworkTasks,
      overdueTasks,
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      onTimeCompletionRate:
        onTimeEligible > 0 ? Math.round((onTimeHit / onTimeEligible) * 100) : null,
      estimatedHours,
      actualHours,
      hoursVariance: Number((actualHours - estimatedHours).toFixed(2)),
      latestRagStatus: latestReport?.ragStatus ?? null,
    };
  }

  // ─── Team Timesheets Bridge ────────────────────────────────────────────────

  async getTeamTimesheets(
    teamId: string,
    actor: WorkUserContext,
    weekStartInput?: string,
  ) {
    const team = await this.assertCanViewTeamOperations(teamId, actor);
    const { start, end, startStr, endStr } = getMondayOfWeekUtc(weekStartInput);

    const members = await this.prisma.projectTeamMember.findMany({
      where: { teamId, isActive: true },
      include: { user: { select: USER_MINI_SELECT } },
      orderBy: { joinedAt: 'asc' },
    });
    const memberIds = members.map((m) => m.userId);

    const [timesheets, projectEntries] = await Promise.all([
      this.prisma.timesheet.findMany({
        where: {
          userId: { in: memberIds },
          periodStart: { lte: end },
          periodEnd: { gte: start },
        },
        select: {
          id: true,
          userId: true,
          status: true,
          totalMinutes: true,
          billableMinutes: true,
          submittedAt: true,
        },
      }),
      this.prisma.timeEntry.findMany({
        where: {
          userId: { in: memberIds },
          projectId: team.projectId,
          workDate: { gte: start, lte: end },
        },
        include: {
          task: { select: { id: true, name: true, taskCode: true } },
        },
      }),
    ]);

    const timesheetByUser = new Map(timesheets.map((ts) => [ts.userId, ts]));

    const rows = members.map((m) => {
      const ts = timesheetByUser.get(m.userId);
      const memberEntries = projectEntries.filter((e) => e.userId === m.userId);
      const projectMinutes = memberEntries.reduce((s, e) => s + e.totalMinutes, 0);
      const projectBillableMinutes = memberEntries
        .filter((e) => e.isBillable)
        .reduce((s, e) => s + e.totalMinutes, 0);

      return {
        userId: m.userId,
        name: m.user.name,
        email: m.user.email,
        roleInTeam: m.roleInTeam,
        timesheetStatus: ts?.status ?? 'NONE',
        totalWeeklyHours: Number(((ts?.totalMinutes ?? 0) / 60).toFixed(2)),
        projectHours: Number((projectMinutes / 60).toFixed(2)),
        projectBillableHours: Number((projectBillableMinutes / 60).toFixed(2)),
        entryCount: memberEntries.length,
      };
    });

    return {
      weekStart: startStr,
      weekEnd: endStr,
      project: { id: team.project.id, code: team.project.code, name: team.project.name },
      totalProjectHours: Number(
        rows.reduce((s, r) => s + r.projectHours, 0).toFixed(2),
      ),
      members: rows,
    };
  }

  // ─── Progress Reports to PM & Activity History ─────────────────────────────

  async listProgressReports(teamId: string, actor: WorkUserContext) {
    await this.assertCanViewTeamOperations(teamId, actor);
    return this.prisma.teamProgressReport.findMany({
      where: { teamId },
      include: {
        submittedBy: { select: USER_MINI_SELECT },
        acknowledgedBy: { select: USER_MINI_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createProgressReport(
    teamId: string,
    dto: CreateTeamProgressReportDto,
    actor: WorkUserContext,
  ) {
    const team = await this.ensureTeamWithProject(teamId);
    const canSubmit =
      this.workAccess.isAdmin(actor.role) ||
      team.headId === actor.userId ||
      team.project.projectManagerId === actor.userId;
    if (!canSubmit) {
      throw new ForbiddenError(
        'Only the Team Head, Project Manager, or Admin can submit team progress reports',
      );
    }

    const perf = await this.getTeamPerformance(teamId, actor);

    return this.prisma.$transaction(async (tx) => {
      const report = await tx.teamProgressReport.create({
        data: {
          teamId,
          projectId: team.projectId,
          submittedById: actor.userId,
          periodStart: new Date(`${dto.periodStart}T00:00:00.000Z`),
          periodEnd: new Date(`${dto.periodEnd}T00:00:00.000Z`),
          ragStatus: dto.ragStatus,
          summary: dto.summary,
          accomplishments: dto.accomplishments ?? null,
          blockers: dto.blockers ?? null,
          nextSteps: dto.nextSteps ?? null,
          snapshotMetricsJson: {
            totalTasks: perf.totalTasks,
            completedTasks: perf.completedTasks,
            inProgressTasks: perf.inProgressTasks,
            blockedTasks: perf.blockedTasks,
            overdueTasks: perf.overdueTasks,
            completionRate: perf.completionRate,
          },
        },
        include: {
          submittedBy: { select: USER_MINI_SELECT },
          acknowledgedBy: { select: USER_MINI_SELECT },
        },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'PROGRESS_REPORT_SUBMITTED',
          detailsJson: {
            reportId: report.id,
            ragStatus: dto.ragStatus,
            periodStart: dto.periodStart,
            periodEnd: dto.periodEnd,
          },
        },
      });

      return report;
    });
  }

  async acknowledgeProgressReport(reportId: string, actor: WorkUserContext) {
    const report = await this.prisma.teamProgressReport.findUnique({
      where: { id: reportId },
      include: {
        project: {
          select: {
            id: true,
            owningDepartmentId: true,
            projectManagerId: true,
          },
        },
      },
    });
    if (!report) {
      throw new NotFoundError('Team progress report not found');
    }

    const canManage = await this.workAccess.canManageProject(actor, report.project);
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can acknowledge team progress reports',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.teamProgressReport.update({
        where: { id: reportId },
        data: {
          acknowledgedById: actor.userId,
          acknowledgedAt: new Date(),
        },
        include: {
          submittedBy: { select: USER_MINI_SELECT },
          acknowledgedBy: { select: USER_MINI_SELECT },
        },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId: report.teamId,
          actorId: actor.userId,
          action: 'PROGRESS_REPORT_ACKNOWLEDGED',
          detailsJson: { reportId },
        },
      });

      return updated;
    });
  }

  async listActivityLogs(teamId: string, actor: WorkUserContext) {
    await this.assertCanViewTeamOperations(teamId, actor);
    return this.prisma.teamActivityLog.findMany({
      where: { teamId },
      include: { actor: { select: USER_MINI_SELECT } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ─── Team Leadership (Leader & Sub-Leader with Delegated Perms) ────────────

  async listTeamLeadership(teamId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTeam(teamId, actor);
    await this.ensureTeamWithProject(teamId);

    const assignments = await this.prisma.leadershipAssignment.findMany({
      where: { scope: LeadershipScope.TEAM, scopeId: teamId },
      include: {
        user: { select: USER_MINI_SELECT },
        assignedBy: { select: USER_MINI_SELECT },
      },
      orderBy: [{ effectiveTo: 'asc' }, { effectiveFrom: 'desc' }],
    });

    const now = new Date();
    return {
      active: assignments.filter(
        (a) => a.effectiveFrom <= now && (!a.effectiveTo || a.effectiveTo > now),
      ),
      history: assignments,
    };
  }

  async assignTeamLeadership(
    teamId: string,
    dto: AssignTeamLeadershipDto,
    actor: WorkUserContext,
  ) {
    const team = await this.ensureTeamWithProject(teamId);
    const canAssignHead = await this.workAccess.canAssignTeamHead(actor, team.project);
    const canManageMembers = this.workAccess.canManageTeamMembers(actor, team, team.project);

    if (dto.role === 'TEAM_LEADER' && !canAssignHead) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can assign the Team Leader',
      );
    }
    if (dto.role === 'TEAM_SUB_LEADER' && !canAssignHead && !canManageMembers) {
      throw new ForbiddenError(
        'Only the Team Leader, Project Manager, or Admin can assign a Sub-Leader',
      );
    }

    const user = await this.validateActiveUser(dto.userId, 'Team leader');
    if (dto.role === 'TEAM_LEADER') {
      this.assertNotEmployeeRoleForTeamLead(user.role);
    }
    this.assertCrossDepartmentAllowed(user.departmentId, team.project);

    const role = dto.role as LeadershipRole;
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      await tx.leadershipAssignment.updateMany({
        where: {
          scope: LeadershipScope.TEAM,
          scopeId: teamId,
          role,
          effectiveTo: null,
        },
        data: { effectiveTo: now },
      });

      await tx.projectTeam.update({
        where: { id: teamId },
        data:
          role === LeadershipRole.TEAM_LEADER
            ? { headId: dto.userId }
            : { subLeaderId: dto.userId },
      });

      const roleInTeam = role === LeadershipRole.TEAM_LEADER ? 'LEADER' : 'SUB_LEADER';
      await tx.projectTeamMember.upsert({
        where: { teamId_userId: { teamId, userId: dto.userId } },
        update: { isActive: true, roleInTeam, leftAt: null },
        create: {
          teamId,
          userId: dto.userId,
          roleInTeam,
          allocationPercent: 100,
          weeklyCapacityHours: 40,
          isActive: true,
        },
      });

      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: team.projectId, userId: dto.userId } },
        update: { role: roleInTeam, isActive: true },
        create: {
          projectId: team.projectId,
          userId: dto.userId,
          role: roleInTeam,
          sourceDepartmentId: user.departmentId ?? null,
        },
      });

      const assignment = await tx.leadershipAssignment.create({
        data: {
          scope: LeadershipScope.TEAM,
          scopeId: teamId,
          userId: dto.userId,
          role,
          delegatedPerms: role === LeadershipRole.TEAM_SUB_LEADER ? dto.delegatedPerms : [],
          effectiveFrom: now,
          assignedById: actor.userId,
          reason: dto.reason ?? null,
        },
        include: {
          user: { select: USER_MINI_SELECT },
          assignedBy: { select: USER_MINI_SELECT },
        },
      });

      await tx.teamActivityLog.create({
        data: {
          teamId,
          actorId: actor.userId,
          action: 'TEAM_LEADERSHIP_ASSIGNED',
          detailsJson: {
            role,
            userId: dto.userId,
            userName: user.name,
            delegatedPerms: dto.delegatedPerms,
          },
        },
      });

      return assignment;
    });
  }

  // ─── Team Kanban Board & Columns ───────────────────────────────────────────

  async getTeamBoard(teamId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewTeam(teamId, actor);
    const team = await this.ensureTeamWithProject(teamId);

    const existing = await this.prisma.teamBoard.findFirst({
      where: { teamId, isDefault: true },
      include: { columns: { orderBy: { orderIndex: 'asc' } } },
    });

    if (existing) {
      return existing;
    }

    const defaultColumns: Array<{ name: string; mappedStatus: TaskStatus }> = [
      { name: 'Backlog', mappedStatus: TaskStatus.BACKLOG },
      { name: 'Ready', mappedStatus: TaskStatus.READY },
      { name: 'In Progress', mappedStatus: TaskStatus.IN_PROGRESS },
      { name: 'Blocked', mappedStatus: TaskStatus.BLOCKED },
      { name: 'In Review', mappedStatus: TaskStatus.IN_REVIEW },
      { name: 'Changes Requested', mappedStatus: TaskStatus.CHANGES_REQUESTED },
      { name: 'Approved', mappedStatus: TaskStatus.APPROVED },
    ];

    return this.prisma.teamBoard.create({
      data: {
        teamId,
        name: `${team.name} Board`,
        isDefault: true,
        columns: {
          create: defaultColumns.map((c, idx) => ({
            name: c.name,
            mappedStatus: c.mappedStatus,
            orderIndex: idx,
          })),
        },
      },
      include: { columns: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async upsertTeamBoardColumns(
    teamId: string,
    dto: UpsertTeamBoardColumnsDto,
    actor: WorkUserContext,
  ) {
    const team = await this.ensureTeamWithProject(teamId);
    const canManage =
      (await this.workAccess.canManageProject(actor, team.project)) ||
      team.headId === actor.userId;
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Team Leader, Project Manager, or Admin can configure team board columns',
      );
    }

    const board = await this.getTeamBoard(teamId, actor);

    return this.prisma.$transaction(async (tx) => {
      if (dto.name) {
        await tx.teamBoard.update({
          where: { id: board.id },
          data: { name: dto.name },
        });
      }

      await tx.teamBoardColumn.deleteMany({ where: { boardId: board.id } });
      await tx.teamBoardColumn.createMany({
        data: dto.columns.map((c, idx) => ({
          boardId: board.id,
          name: c.name,
          mappedStatus: c.mappedStatus as TaskStatus,
          orderIndex: idx,
          wipLimit: c.wipLimit ?? null,
        })),
      });

      return tx.teamBoard.findUnique({
        where: { id: board.id },
        include: { columns: { orderBy: { orderIndex: 'asc' } } },
      });
    });
  }
}
