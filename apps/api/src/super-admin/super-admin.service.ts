import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProjectStatus, TaskStatus, TeamStatus, UserRole } from '@prisma/client';
import * as os from 'os';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ActorContext } from '../admin-console/admin-console.service';
import { MaintenanceGuard } from '../common/guards/maintenance.guard';
import { DynamicRateLimitGuard } from '../common/guards/dynamic-rate-limit.guard';
import {
  DEFAULT_FEATURE_FLAGS,
  FeatureFlagGuard,
} from '../common/guards/feature-flag.guard';

@Injectable()
export class SuperAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getDashboard() {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    const now = new Date();
    const [
      totalUsers,
      activeUsers,
      activeSessions,
      lockedUsers,
      settings,
      recentSystemLogs,
      pendingLeaveRequests,
      pendingTimesheets,
      pendingExpenseClaims,
      openTickets,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.refreshToken.count({
        where: { revokedAt: null, expiresAt: { gt: now } },
      }),
      this.prisma.user.count({ where: { lockedUntil: { gt: now } } }),
      this.prisma.systemSetting.findMany({ where: { scope: 'SYSTEM' } }),
      this.prisma.auditLog.findMany({
        where: { scope: 'SYSTEM' },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.leaveRequest.count({
        where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } },
      }),
      this.prisma.timesheet.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.expenseClaim.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.supportTicket.count({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
    ]);

    const settingsMap = new Map(settings.map((s) => [s.key, s.value]));
    const maintenance = (settingsMap.get('system.maintenance_mode') as {
      enabled?: boolean;
      message?: string;
    }) ?? { enabled: false };
    const featureFlags = {
      ...DEFAULT_FEATURE_FLAGS,
      ...((settingsMap.get('system.feature_flags') as Record<string, boolean>) ?? {}),
    };

    const mem = process.memoryUsage();
    const enabledFlagsCount = Object.values(featureFlags).filter(Boolean).length;

    return {
      kpis: {
        totalUsers,
        activeUsers,
        activeSessions,
        enabledFeatureFlags: enabledFlagsCount,
        totalFeatureFlags: Object.keys(featureFlags).length,
      },
      health: {
        status: dbLatencyMs < 500 ? 'HEALTHY' : 'DEGRADED',
        dbLatencyMs,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryMb: {
          rss: Math.round(mem.rss / 1024 / 1024),
          heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
        },
        nodeVersion: process.version,
        lockedUsers,
      },
      pendingQueue: {
        leaveRequests: pendingLeaveRequests,
        timesheets: pendingTimesheets,
        expenseClaims: pendingExpenseClaims,
        openTickets,
      },
      maintenance,
      recentSystemLogs,
    };
  }

  async listSettings() {
    const items = await this.prisma.systemSetting.findMany({
      where: { scope: 'SYSTEM' },
      orderBy: { key: 'asc' },
    });
    const hasFlags = items.some((i) => i.key === 'system.feature_flags');
    if (hasFlags) {
      return items.map((i) =>
        i.key === 'system.feature_flags'
          ? {
              ...i,
              value: {
                ...DEFAULT_FEATURE_FLAGS,
                ...((i.value as Record<string, boolean> | null) ?? {}),
              },
            }
          : i,
      );
    }
    return [
      ...items,
      {
        key: 'system.feature_flags',
        scope: 'SYSTEM',
        value: { ...DEFAULT_FEATURE_FLAGS },
        updatedById: null,
        updatedAt: new Date(),
      },
    ];
  }

  async updateSetting(
    key: string,
    value: Record<string, unknown>,
    actor: ActorContext,
  ) {
    const existing = await this.prisma.systemSetting.findUnique({ where: { key } });
    const updated = await this.prisma.systemSetting.upsert({
      where: { key },
      update: {
        value: value as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
      create: {
        key,
        scope: 'SYSTEM',
        value: value as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
    });

    if (key === 'system.maintenance_mode') {
      MaintenanceGuard.invalidateCache();
    } else if (key === 'system.rate_limits') {
      DynamicRateLimitGuard.invalidateCache();
    } else if (key === 'system.feature_flags') {
      FeatureFlagGuard.invalidateCache();
    }

    await this.audit.log({
      scope: 'SYSTEM',
      actorId: actor.userId,
      actorEmail: actor.email,
      action: 'SYSTEM_SETTING_UPDATED',
      entityType: 'SystemSetting',
      entityId: key,
      before: existing?.value,
      after: value,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });

    return updated;
  }

  // ── Phase 4: Infrastructure, Deployment & Support Tickets ────────────────
  async getInfrastructureStatus() {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    const [users, auditLogs, systemLogs, backgroundJobs, openTickets] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.auditLog.count(),
        this.prisma.systemLog.count(),
        this.prisma.backgroundJob.count(),
        this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      ]);

    const mem = process.memoryUsage();
    return {
      database: { status: dbLatencyMs < 500 ? 'CONNECTED' : 'SLOW', latencyMs: dbLatencyMs },
      server: {
        hostname: os.hostname(),
        platform: `${os.type()} ${os.release()}`,
        arch: os.arch(),
        cpuCount: os.cpus().length,
        loadAvg: os.loadavg(),
        totalMemoryMb: Math.round(os.totalmem() / 1024 / 1024),
        freeMemoryMb: Math.round(os.freemem() / 1024 / 1024),
        processRssMb: Math.round(mem.rss / 1024 / 1024),
        processHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        uptimeSeconds: Math.floor(process.uptime()),
      },
      counts: { users, auditLogs, systemLogs, backgroundJobs, openTickets },
    };
  }

  getDeploymentInfo() {
    return {
      appName: 'Enterprise ERP & HR Suite',
      environment: process.env.NODE_ENV ?? 'development',
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptimeSeconds: Math.floor(process.uptime()),
      pid: process.pid,
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
    };
  }

  listTickets() {
    return this.prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createTicket(
    data: { subject: string; description: string; category?: string; priority?: string },
    actor: ActorContext,
  ) {
    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;
    const ticket = await this.prisma.supportTicket.create({
      data: {
        ticketNumber,
        subject: data.subject.trim(),
        description: data.description.trim(),
        category: data.category ?? 'CONFIG',
        priority: data.priority ?? 'MEDIUM',
        status: 'OPEN',
        createdById: actor.userId,
        createdByEmail: actor.email,
      },
    });
    await this.audit.log({
      scope: 'SYSTEM',
      actorId: actor.userId,
      actorEmail: actor.email,
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'SupportTicket',
      entityId: ticket.id,
      after: ticket,
    });
    return ticket;
  }

  async updateTicketStatus(
    id: string,
    status: string,
    actor: ActorContext,
  ) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support ticket not found');
    const updated = await this.prisma.supportTicket.update({
      where: { id },
      data: { status },
    });
    await this.audit.log({
      scope: 'SYSTEM',
      actorId: actor.userId,
      actorEmail: actor.email,
      action: 'SUPPORT_TICKET_UPDATED',
      entityType: 'SupportTicket',
      entityId: id,
      before: { status: existing.status },
      after: { status },
    });
    return updated;
  }

  // ── Phase 2: Workforce & User Pulse + Quick-Inspect ──────────────────────
  async getUsersPulse(params: {
    search?: string;
    departmentId?: string;
    role?: string;
    status?: string;
    workFilter?: string;
    page?: number;
    limit?: number;
  }) {
    const now = new Date();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

    const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.isFinite(params.limit) ? Number(params.limit) : 25),
    );

    const where: Prisma.UserWhereInput = {};
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { profile: { employeeCode: { contains: q, mode: 'insensitive' } } },
      ];
    }
    if (params.departmentId) {
      where.departmentId = params.departmentId;
    }
    if (params.role && Object.values(UserRole).includes(params.role as UserRole)) {
      where.role = params.role as UserRole;
    }
    if (params.status === 'active') {
      where.isActive = true;
    } else if (params.status === 'inactive') {
      where.isActive = false;
    } else if (params.status === 'locked') {
      where.lockedUntil = { gt: now };
    }

    const [
      allUsers,
      todayAttendance,
      todayLeaves,
      activeTasks,
      teamMemberships,
      activeTokens,
      pendingLeaveApprovals,
      pendingExpenseApprovals,
      totalUsersCount,
      activeUsersCount,
      lockedUsersCount,
    ] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          mustChangePassword: true,
          failedAttempts: true,
          lockedUntil: true,
          createdAt: true,
          profile: { select: { employeeCode: true } },
          department: { select: { id: true, name: true, code: true } },
          designation: { select: { id: true, name: true } },
          manager: { select: { id: true, name: true } },
        },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: { workDate: { gte: todayStart, lte: todayEnd } },
        select: {
          userId: true,
          clockInAt: true,
          clockOutAt: true,
          status: true,
          breaks: { where: { endAt: null }, select: { id: true } },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          status: 'APPROVED',
          startDate: { lte: todayEnd },
          endDate: { gte: todayStart },
        },
        select: { employeeId: true, leaveType: { select: { name: true } } },
      }),
      this.prisma.projectTask.findMany({
        where: { isActive: true, assigneeId: { not: null } },
        select: { assigneeId: true, status: true, dueDate: true },
      }),
      this.prisma.projectTeamMember.findMany({
        where: {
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
        select: {
          userId: true,
          allocationPercent: true,
          team: { select: { projectId: true } },
        },
      }),
      this.prisma.refreshToken.findMany({
        where: { revokedAt: null, expiresAt: { gt: now } },
        select: { userId: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.leaveRequest.count({
        where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } },
      }),
      this.prisma.expenseClaim.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.user.count({ where: { lockedUntil: { gt: now } } }),
    ]);

    const attendanceByUser = new Map(todayAttendance.map((a) => [a.userId, a]));
    const leaveByUser = new Map(todayLeaves.map((l) => [l.employeeId, l.leaveType.name]));

    const tasksByUser = new Map<
      string,
      { assigned: number; inProgress: number; overdue: number; completed: number }
    >();
    let totalOverdueTasks = 0;

    for (const t of activeTasks) {
      if (!t.assigneeId) continue;
      const cur = tasksByUser.get(t.assigneeId) ?? {
        assigned: 0,
        inProgress: 0,
        overdue: 0,
        completed: 0,
      };
      cur.assigned += 1;
      if (t.status === TaskStatus.IN_PROGRESS) cur.inProgress += 1;
      if (t.status === TaskStatus.APPROVED) cur.completed += 1;
      const isOpen =
        t.status !== TaskStatus.APPROVED && t.status !== TaskStatus.CANCELLED;
      if (isOpen && t.dueDate && t.dueDate.getTime() < todayStart.getTime()) {
        cur.overdue += 1;
        totalOverdueTasks += 1;
      }
      tasksByUser.set(t.assigneeId, cur);
    }

    const projectsByUser = new Map<
      string,
      { projectIds: Set<string>; allocationPercent: number }
    >();
    for (const m of teamMemberships) {
      const cur = projectsByUser.get(m.userId) ?? {
        projectIds: new Set<string>(),
        allocationPercent: 0,
      };
      cur.projectIds.add(m.team.projectId);
      cur.allocationPercent += m.allocationPercent;
      projectsByUser.set(m.userId, cur);
    }

    const sessionsByUser = new Map<string, { count: number; lastAt: Date | null }>();
    for (const tok of activeTokens) {
      const cur = sessionsByUser.get(tok.userId) ?? { count: 0, lastAt: null };
      cur.count += 1;
      if (!cur.lastAt || tok.createdAt > cur.lastAt) {
        cur.lastAt = tok.createdAt;
      }
      sessionsByUser.set(tok.userId, cur);
    }

    const enriched = allUsers.map((u) => {
      const att = attendanceByUser.get(u.id);
      const leaveName = leaveByUser.get(u.id) ?? null;
      let todayStatus:
        | 'CLOCKED_IN'
        | 'ON_BREAK'
        | 'CLOCKED_OUT'
        | 'ON_LEAVE'
        | 'NOT_CHECKED_IN' = 'NOT_CHECKED_IN';
      if (att?.clockInAt && !att.clockOutAt) {
        todayStatus = att.breaks.length > 0 ? 'ON_BREAK' : 'CLOCKED_IN';
      } else if (att?.clockOutAt) {
        todayStatus = 'CLOCKED_OUT';
      } else if (leaveName) {
        todayStatus = 'ON_LEAVE';
      }

      const taskStats = tasksByUser.get(u.id) ?? {
        assigned: 0,
        inProgress: 0,
        overdue: 0,
        completed: 0,
      };
      const projStats = projectsByUser.get(u.id);
      const sessStats = sessionsByUser.get(u.id);

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        employeeCode: u.profile?.employeeCode ?? null,
        role: u.role,
        isActive: u.isActive,
        mustChangePassword: u.mustChangePassword,
        failedAttempts: u.failedAttempts,
        lockedUntil: u.lockedUntil,
        isLocked: Boolean(u.lockedUntil && u.lockedUntil > now),
        department: u.department,
        designation: u.designation,
        manager: u.manager,
        todayStatus,
        todayClockInAt: att?.clockInAt ?? null,
        todayLeaveType: leaveName,
        tasks: taskStats,
        projectsCount: projStats ? projStats.projectIds.size : 0,
        allocationPercent: projStats ? projStats.allocationPercent : 0,
        activeSessions: sessStats?.count ?? 0,
        lastSessionAt: sessStats?.lastAt ?? null,
      };
    });

    const filtered = enriched.filter((row) => {
      if (params.workFilter === 'clocked_in') {
        return row.todayStatus === 'CLOCKED_IN' || row.todayStatus === 'ON_BREAK';
      }
      if (params.workFilter === 'on_leave') {
        return row.todayStatus === 'ON_LEAVE';
      }
      if (params.workFilter === 'overdue_tasks') {
        return row.tasks.overdue > 0;
      }
      if (params.workFilter === 'online') {
        return row.activeSessions > 0;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    const clockedInToday = todayAttendance.filter(
      (a) => a.clockInAt && !a.clockOutAt,
    ).length;

    return {
      summary: {
        totalUsers: totalUsersCount,
        activeUsers: activeUsersCount,
        inactiveUsers: totalUsersCount - activeUsersCount,
        lockedUsers: lockedUsersCount,
        clockedInToday,
        onLeaveToday: leaveByUser.size,
        onlineUsers: sessionsByUser.size,
        totalOverdueTasks,
        pendingApprovals: pendingLeaveApprovals + pendingExpenseApprovals,
      },
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    };
  }

  async getUserQuickInspect(userId: string) {
    const now = new Date();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        failedAttempts: true,
        lockedUntil: true,
        createdAt: true,
        profile: { select: { employeeCode: true, phone: true, workLocation: true } },
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true, email: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [
      todayAttendance,
      activeLeaveToday,
      assignedTasks,
      teamMemberships,
      headedTeams,
      sessions,
      recentAuditLogs,
    ] = await Promise.all([
      this.prisma.attendanceRecord.findFirst({
        where: { userId, workDate: { gte: todayStart, lte: todayEnd } },
        include: { breaks: { orderBy: { startAt: 'desc' }, take: 5 } },
      }),
      this.prisma.leaveRequest.findFirst({
        where: {
          employeeId: userId,
          status: 'APPROVED',
          startDate: { lte: todayEnd },
          endDate: { gte: todayStart },
        },
        include: { leaveType: { select: { name: true } } },
      }),
      this.prisma.projectTask.findMany({
        where: { assigneeId: userId, isActive: true },
        include: {
          project: { select: { id: true, code: true, name: true } },
          team: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
        take: 30,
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
        },
      }),
      this.prisma.refreshToken.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: now } },
        select: { id: true, createdAt: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.findMany({
        where: { OR: [{ actorId: userId }, { entityId: userId }] },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    const tasksWithOverdue = assignedTasks.map((t) => {
      const isOpen =
        t.status !== TaskStatus.APPROVED && t.status !== TaskStatus.CANCELLED;
      return {
        id: t.id,
        taskCode: t.taskCode,
        name: t.name,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        isOverdue: Boolean(isOpen && t.dueDate && t.dueDate.getTime() < todayStart.getTime()),
        project: t.project,
        team: t.team,
      };
    });

    const taskMetrics = {
      assigned: tasksWithOverdue.length,
      inProgress: tasksWithOverdue.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
      overdue: tasksWithOverdue.filter((t) => t.isOverdue).length,
      completed: tasksWithOverdue.filter((t) => t.status === TaskStatus.APPROVED).length,
    };

    const projectsMap = new Map<
      string,
      {
        teamId: string;
        teamCode: string;
        teamName: string;
        roleInTeam: string;
        allocationPercent: number | null;
        isHead: boolean;
        project: { id: string; code: string; name: string; status: ProjectStatus };
      }
    >();
    for (const m of teamMemberships) {
      projectsMap.set(m.team.id, {
        teamId: m.team.id,
        teamCode: m.team.code,
        teamName: m.team.name,
        roleInTeam: m.roleInTeam,
        allocationPercent: m.allocationPercent,
        isHead: m.team.headId === userId,
        project: m.team.project,
      });
    }
    for (const ht of headedTeams) {
      if (!projectsMap.has(ht.id)) {
        projectsMap.set(ht.id, {
          teamId: ht.id,
          teamCode: ht.code,
          teamName: ht.name,
          roleInTeam: 'TEAM_HEAD',
          allocationPercent: null,
          isHead: true,
          project: ht.project,
        });
      }
    }

    const totalAllocationPercent = teamMemberships.reduce(
      (sum, m) => sum + m.allocationPercent,
      0,
    );

    return {
      user: {
        ...user,
        employeeCode: user.profile?.employeeCode ?? null,
        phone: user.profile?.phone ?? null,
        workLocation: user.profile?.workLocation ?? null,
        isLocked: Boolean(user.lockedUntil && user.lockedUntil > now),
      },
      todayAttendance,
      activeLeaveToday: activeLeaveToday
        ? {
            id: activeLeaveToday.id,
            leaveTypeName: activeLeaveToday.leaveType.name,
            startDate: activeLeaveToday.startDate,
            endDate: activeLeaveToday.endDate,
          }
        : null,
      taskMetrics,
      tasks: tasksWithOverdue,
      totalAllocationPercent,
      projects: Array.from(projectsMap.values()),
      sessions,
      recentAuditLogs,
    };
  }

  async revokeUserSessions(userId: string, actor: ActorContext) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const now = new Date();
    const res = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    await this.audit.log({
      scope: 'SYSTEM',
      actorId: actor.userId,
      actorEmail: actor.email,
      action: 'USER_SESSIONS_REVOKED',
      entityType: 'User',
      entityId: userId,
      after: { revokedCount: res.count, targetEmail: user.email },
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });
    return { revokedCount: res.count };
  }
}
