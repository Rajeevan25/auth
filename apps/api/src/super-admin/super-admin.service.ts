import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
}
