import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as os from 'os';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ActorContext } from '../admin-console/admin-console.service';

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
    ]);

    const settingsMap = new Map(settings.map((s) => [s.key, s.value]));
    const maintenance = (settingsMap.get('system.maintenance_mode') as {
      enabled?: boolean;
      message?: string;
    }) ?? { enabled: false };
    const featureFlags =
      (settingsMap.get('system.feature_flags') as Record<string, boolean>) ?? {};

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
      maintenance,
      recentSystemLogs,
    };
  }

  async listSettings() {
    const items = await this.prisma.systemSetting.findMany({
      where: { scope: 'SYSTEM' },
      orderBy: { key: 'asc' },
    });
    return items;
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
}
