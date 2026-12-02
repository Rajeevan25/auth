import { Injectable } from '@nestjs/common';
import { Prisma, ProjectStatus, TaskParticipantRole, TaskStatus, TeamStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function toNumber(val: Prisma.Decimal | number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  return Number(val);
}

function toNullableNumber(val: Prisma.Decimal | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  return Number(val);
}

function getUtcDayBounds(): { todayStart: Date; todayEnd: Date; sevenDaysEnd: Date } {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);
  const sevenDaysEnd = new Date(todayStart.getTime() + 7 * 24 * 60 * 60 * 1000 + (24 * 60 * 60 * 1000 - 1));
  return { todayStart, todayEnd, sevenDaysEnd };
}

const USER_MINI_SELECT = {
  id: true,
  name: true,
  email: true,
} as const;

@Injectable()
export class WorkspaceService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(userId: string) {
    const { todayStart, todayEnd, sevenDaysEnd } = getUtcDayBounds();

    const [assignedTasks, teamMemberships, headedTeams] = await Promise.all([
      this.prisma.projectTask.findMany({
        where: {
          assigneeId: userId,
          isActive: true,
        },
        include: {
          project: { select: { id: true, code: true, name: true } },
          team: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
      }),
      this.prisma.projectTeamMember.findMany({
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
        include: {
          team: {
            include: {
              project: { select: { id: true, code: true, name: true, status: true } },
              head: { select: USER_MINI_SELECT },
              _count: { select: { members: { where: { isActive: true } } } },
            },
          },
        },
      }),
      this.prisma.projectTeam.findMany({
        where: {
          headId: userId,
          status: { in: [TeamStatus.ACTIVE, TeamStatus.PAUSED] },
        },
        include: {
          project: { select: { id: true, code: true, name: true, status: true } },
          head: { select: USER_MINI_SELECT },
          _count: { select: { members: { where: { isActive: true } } } },
        },
      }),
    ]);

    const openTasks = assignedTasks.filter(
      (t) => t.status !== TaskStatus.COMPLETED && t.status !== TaskStatus.CANCELLED,
    );
    const inProgressTasks = assignedTasks.filter(
      (t) => t.status === TaskStatus.IN_PROGRESS,
    ).length;
    const completedTasks = assignedTasks.filter(
      (t) => t.status === TaskStatus.COMPLETED,
    ).length;
    const overdueTasks = openTasks.filter(
      (t) => t.dueDate && t.dueDate.getTime() < todayStart.getTime(),
    ).length;
    const dueTodayTasks = openTasks.filter(
      (t) =>
        t.dueDate &&
        t.dueDate.getTime() >= todayStart.getTime() &&
        t.dueDate.getTime() <= todayEnd.getTime(),
    ).length;

    const upcomingDeadlines = openTasks
      .filter(
        (t) =>
          t.dueDate &&
          t.dueDate.getTime() >= todayStart.getTime() &&
          t.dueDate.getTime() <= sevenDaysEnd.getTime(),
      )
      .slice(0, 10)
      .map((t) => ({
        id: t.id,
        taskCode: t.taskCode,
        name: t.name,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        project: t.project,
        team: t.team,
      }));

    const allocations = teamMemberships.map((m) => ({
      projectId: m.team.project.id,
      projectCode: m.team.project.code,
      projectName: m.team.project.name,
      teamId: m.team.id,
      teamCode: m.team.code,
      teamName: m.team.name,
      roleInTeam: m.roleInTeam,
      allocationPercent: m.allocationPercent,
    }));

    const totalAllocationPercent = allocations.reduce(
      (sum, a) => sum + a.allocationPercent,
      0,
    );

    const teamMap = new Map<
      string,
      {
        id: string;
        code: string;
        name: string;
        status: TeamStatus;
        isHead: boolean;
        roleInTeam: string;
        allocationPercent: number | null;
        memberCount: number;
        head: { id: string; name: string; email: string } | null;
        project: { id: string; code: string; name: string; status: ProjectStatus };
      }
    >();

    for (const m of teamMemberships) {
      teamMap.set(m.team.id, {
        id: m.team.id,
        code: m.team.code,
        name: m.team.name,
        status: m.team.status,
        isHead: m.team.headId === userId,
        roleInTeam: m.roleInTeam,
        allocationPercent: m.allocationPercent,
        memberCount: m.team._count.members,
        head: m.team.head,
        project: m.team.project,
      });
    }
    for (const ht of headedTeams) {
      if (!teamMap.has(ht.id)) {
        teamMap.set(ht.id, {
          id: ht.id,
          code: ht.code,
          name: ht.name,
          status: ht.status,
          isHead: true,
          roleInTeam: 'TEAM_HEAD',
          allocationPercent: null,
          memberCount: ht._count.members,
          head: ht.head,
          project: ht.project,
        });
      }
    }

    return {
      metrics: {
        totalAssignedTasks: assignedTasks.length,
        inProgressTasks,
        completedTasks,
        overdueTasks,
        dueTodayTasks,
        totalAllocationPercent,
        isOverAllocated: totalAllocationPercent > 100,
      },
      upcomingDeadlines,
      projectAllocation: {
        totalAllocationPercent,
        isOverAllocated: totalAllocationPercent > 100,
        allocations,
      },
      teams: Array.from(teamMap.values()),
    };
  }

  async getMyTasks(
    userId: string,
    scope: 'assigned' | 'collaborating' | 'watching' | 'reviewing' = 'assigned',
    status?: TaskStatus,
  ) {
    const { todayStart } = getUtcDayBounds();
    const where: Prisma.ProjectTaskWhereInput = {
      isActive: true,
      ...(status ? { status } : {}),
    };

    if (scope === 'assigned') {
      where.assigneeId = userId;
    } else if (scope === 'collaborating') {
      where.participants = {
        some: { userId, role: TaskParticipantRole.COLLABORATOR },
      };
    } else if (scope === 'watching') {
      where.participants = {
        some: { userId, role: TaskParticipantRole.WATCHER },
      };
    } else if (scope === 'reviewing') {
      where.reviewerId = userId;
    }

    const tasks = await this.prisma.projectTask.findMany({
      where,
      include: {
        project: { select: { id: true, code: true, name: true } },
        team: { select: { id: true, code: true, name: true } },
        assignee: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
        reporter: { select: USER_MINI_SELECT },
        parentTask: { select: { id: true, taskCode: true, name: true } },
        labels: { include: { label: true } },
        _count: {
          select: { subtasks: true, comments: true, attachments: true, dependencies: true },
        },
      },
      orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
    });

    return tasks.map((t) => ({
      ...t,
      estimatedHours: toNullableNumber(t.estimatedHours),
      actualHours: toNumber(t.actualHours, 0),
      labels: t.labels.map((l) => l.label),
      isOverdue:
        Boolean(t.dueDate) &&
        t.dueDate!.getTime() < todayStart.getTime() &&
        t.status !== TaskStatus.COMPLETED &&
        t.status !== TaskStatus.CANCELLED,
    }));
  }

  async getMySubtasks(userId: string) {
    const { todayStart } = getUtcDayBounds();
    const subtasks = await this.prisma.projectTask.findMany({
      where: {
        isActive: true,
        parentTaskId: { not: null },
        OR: [
          { assigneeId: userId },
          {
            participants: {
              some: { userId, role: TaskParticipantRole.COLLABORATOR },
            },
          },
        ],
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        team: { select: { id: true, code: true, name: true } },
        parentTask: { select: { id: true, taskCode: true, name: true, status: true } },
        assignee: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
      },
      orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
    });

    return subtasks.map((s) => ({
      ...s,
      estimatedHours: toNullableNumber(s.estimatedHours),
      actualHours: toNumber(s.actualHours, 0),
      isOverdue:
        Boolean(s.dueDate) &&
        s.dueDate!.getTime() < todayStart.getTime() &&
        s.status !== TaskStatus.COMPLETED &&
        s.status !== TaskStatus.CANCELLED,
    }));
  }

  async getMyProjects(userId: string) {
    const projects = await this.prisma.project.findMany({
      where: {
        OR: [
          { projectManagerId: userId },
          { sponsorId: userId },
          { members: { some: { userId } } },
          {
            teams: {
              some: {
                OR: [
                  { headId: userId },
                  { members: { some: { userId, isActive: true } } },
                ],
              },
            },
          },
        ],
      },
      include: {
        owningDepartment: { select: { id: true, code: true, name: true } },
        projectManager: { select: USER_MINI_SELECT },
        tasks: {
          where: { isActive: true, assigneeId: userId },
          select: { id: true, status: true },
        },
        _count: { select: { teams: true, milestones: true } },
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });

    return projects.map((p) => {
      const myRole =
        p.projectManagerId === userId
          ? 'Project Manager'
          : p.sponsorId === userId
            ? 'Sponsor'
            : 'Member';
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
        priority: p.priority,
        targetDate: p.targetDate,
        owningDepartment: p.owningDepartment,
        projectManager: p.projectManager,
        myRole,
        myAssignedTasks: p.tasks.length,
        myCompletedTasks: p.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length,
        teamCount: p._count.teams,
        milestoneCount: p._count.milestones,
      };
    });
  }

  async getMyTeams(userId: string) {
    const teams = await this.prisma.projectTeam.findMany({
      where: {
        OR: [
          { headId: userId },
          { members: { some: { userId, isActive: true } } },
        ],
      },
      include: {
        project: { select: { id: true, code: true, name: true, status: true } },
        head: { select: USER_MINI_SELECT },
        members: {
          where: { userId, isActive: true },
          select: { roleInTeam: true, allocationPercent: true },
        },
        _count: {
          select: {
            members: { where: { isActive: true } },
            tasks: { where: { isActive: true } },
          },
        },
      },
      orderBy: [{ project: { name: 'asc' } }, { name: 'asc' }],
    });

    return teams.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      status: t.status,
      project: t.project,
      head: t.head,
      isHead: t.headId === userId,
      myRoleInTeam: t.headId === userId ? 'TEAM_HEAD' : t.members[0]?.roleInTeam ?? 'MEMBER',
      myAllocationPercent: t.members[0]?.allocationPercent ?? null,
      memberCount: t._count.members,
      activeTaskCount: t._count.tasks,
      weeklyCapacityHours: toNumber(t.weeklyCapacityHours, 40),
    }));
  }
}
