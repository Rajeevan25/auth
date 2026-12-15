import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { PrismaService } from '../../prisma/prisma.service';

interface RateLimitConfig {
  loadedAt: number;
  globalRpm: number;
  authLoginRpm: number;
  apiBurstLimit: number;
  enforceStrictIpThrottling: boolean;
}

const CACHE_TTL_MS = 15_000;
const MINUTE_MS = 60_000;
const BURST_WINDOW_MS = 10_000;

@Injectable()
export class DynamicRateLimitGuard implements CanActivate {
  private static configCache: RateLimitConfig | null = null;
  private static hits = new Map<string, number[]>();

  constructor(private readonly prisma: PrismaService) {}

  static invalidateCache(): void {
    DynamicRateLimitGuard.configCache = null;
  }

  static resetBuckets(): void {
    DynamicRateLimitGuard.hits.clear();
  }

  private async getConfig(): Promise<RateLimitConfig> {
    const now = Date.now();
    if (
      DynamicRateLimitGuard.configCache &&
      now - DynamicRateLimitGuard.configCache.loadedAt < CACHE_TTL_MS
    ) {
      return DynamicRateLimitGuard.configCache;
    }

    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'system.rate_limits' },
    });
    const val = (setting?.value as Record<string, unknown> | null) ?? {};

    DynamicRateLimitGuard.configCache = {
      loadedAt: now,
      globalRpm:
        typeof val.globalRpm === 'number' && val.globalRpm >= 10 ? val.globalRpm : 120,
      authLoginRpm:
        typeof val.authLoginRpm === 'number' && val.authLoginRpm >= 3
          ? val.authLoginRpm
          : 10,
      apiBurstLimit:
        typeof val.apiBurstLimit === 'number' && val.apiBurstLimit >= 5
          ? val.apiBurstLimit
          : 30,
      enforceStrictIpThrottling: Boolean(val.enforceStrictIpThrottling),
    };
    return DynamicRateLimitGuard.configCache;
  }

  private recordAndCheck(key: string, limit: number, windowMs: number, now: number): boolean {
    const cutoff = now - windowMs;
    const prev = DynamicRateLimitGuard.hits.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);
    if (recent.length >= limit) {
      DynamicRateLimitGuard.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    DynamicRateLimitGuard.hits.set(key, recent);
    return true;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const url = req.url ?? '';

    if (url.startsWith('/api/health')) {
      return true;
    }

    const config = await this.getConfig();
    const ip = req.ip || 'unknown';
    const now = Date.now();

    const isLogin = url.startsWith('/api/auth/login');
    if (isLogin) {
      const ok = this.recordAndCheck(`login:${ip}`, config.authLoginRpm, MINUTE_MS, now);
      if (!ok) {
        const reply = context.switchToHttp().getResponse<FastifyReply>();
        reply.header('Retry-After', '60');
        throw new HttpException(
          'Too many login attempts. Please wait a minute and try again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      return true;
    }

    if (config.enforceStrictIpThrottling) {
      const burstOk = this.recordAndCheck(
        `burst:${ip}`,
        config.apiBurstLimit,
        BURST_WINDOW_MS,
        now,
      );
      if (!burstOk) {
        const reply = context.switchToHttp().getResponse<FastifyReply>();
        reply.header('Retry-After', '10');
        throw new HttpException(
          'Request burst limit exceeded. Please slow down.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const globalOk = this.recordAndCheck(`global:${ip}`, config.globalRpm, MINUTE_MS, now);
    if (!globalOk) {
      const reply = context.switchToHttp().getResponse<FastifyReply>();
      reply.header('Retry-After', '60');
      throw new HttpException(
        'API rate limit exceeded. Please retry shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
