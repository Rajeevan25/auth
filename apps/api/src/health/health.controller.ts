import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
        key: { in: ['system.maintenance_mode', 'system.announcement'] },
      },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));
    return {
      success: true,
      maintenance: map.get('system.maintenance_mode') ?? { enabled: false },
      announcement: map.get('system.announcement') ?? { enabled: false },
    };
  }
}
