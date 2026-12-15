import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ACCESS_COOKIE_NAME } from '../../auth/token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { verifyAccessToken } from '../../utils/token.utils';

export const DEFAULT_FEATURE_FLAGS: Record<string, boolean> = {
  recruitment: true,
  payroll: true,
  performance: true,
  lms: true,
  expenses: true,
  travel: true,
  intranet: true,
  assets: true,
  benefits: true,
  loans: true,
  engagement: true,
  grievances: true,
};

const ROUTE_FLAG_MAP: Array<{ prefix: string; flag: string }> = [
  { prefix: '/api/recruitment', flag: 'recruitment' },
  { prefix: '/api/payroll', flag: 'payroll' },
  { prefix: '/api/performance', flag: 'performance' },
  { prefix: '/api/lms', flag: 'lms' },
  { prefix: '/api/expenses', flag: 'expenses' },
  { prefix: '/api/travel', flag: 'travel' },
  { prefix: '/api/intranet', flag: 'intranet' },
  { prefix: '/api/assets', flag: 'assets' },
  { prefix: '/api/benefits', flag: 'benefits' },
  { prefix: '/api/loans', flag: 'loans' },
  { prefix: '/api/engagement', flag: 'engagement' },
  { prefix: '/api/grievances', flag: 'grievances' },
];

interface FlagCacheState {
  loadedAt: number;
  flags: Record<string, boolean>;
}

const CACHE_TTL_MS = 15_000;

@Injectable()
export class FeatureFlagGuard implements CanActivate {
  private static cache: FlagCacheState | null = null;

  constructor(private readonly prisma: PrismaService) {}

  static invalidateCache(): void {
    FeatureFlagGuard.cache = null;
  }

  private async getFlags(): Promise<Record<string, boolean>> {
    const now = Date.now();
    if (FeatureFlagGuard.cache && now - FeatureFlagGuard.cache.loadedAt < CACHE_TTL_MS) {
      return FeatureFlagGuard.cache.flags;
    }

    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'system.feature_flags' },
    });
    const stored = (setting?.value as Record<string, boolean> | null) ?? {};
    const merged: Record<string, boolean> = {
      ...DEFAULT_FEATURE_FLAGS,
      ...stored,
    };

    FeatureFlagGuard.cache = { loadedAt: now, flags: merged };
    return merged;
  }

  private isSuperAdmin(req: FastifyRequest): boolean {
    let token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) return false;
    try {
      const payload = verifyAccessToken(token);
      return payload.role === 'SUPER_ADMIN';
    } catch {
      return false;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const url = req.url ?? '';

    const matched = ROUTE_FLAG_MAP.find((entry) => url.startsWith(entry.prefix));
    if (!matched) {
      return true;
    }

    const flags = await this.getFlags();
    if (flags[matched.flag] !== false) {
      return true;
    }

    if (this.isSuperAdmin(req)) {
      return true;
    }

    throw new ForbiddenException(
      `The "${matched.flag}" module is currently disabled by the system administrator.`,
    );
  }
}
