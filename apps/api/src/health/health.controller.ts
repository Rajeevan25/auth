import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_FEATURE_FLAGS } from '../common/guards/feature-flag.guard';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth() {
    let dbStatus = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'error';
    }

    return {
      status: dbStatus === 'ok' ? 'ok' : 'degraded',
      service: 'api',
      database: dbStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }

  @Get('system-status')
  async getSystemStatus() {
    const settings = await this.prisma.systemSetting.findMany({
      where: {
        key: {
          in: ['system.maintenance_mode', 'system.announcement', 'system.feature_flags'],
        },
      },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));
    const storedFlags = (map.get('system.feature_flags') as Record<string, boolean> | null) ?? {};
    return {
      success: true,
      maintenance: map.get('system.maintenance_mode') ?? { enabled: false },
      announcement: map.get('system.announcement') ?? { enabled: false },
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...storedFlags },
    };
  }
}
