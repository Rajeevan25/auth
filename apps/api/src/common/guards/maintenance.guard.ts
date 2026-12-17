import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ACCESS_COOKIE_NAME } from '../../auth/token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { verifyAccessToken } from '../../utils/token.utils';

interface MaintenanceState {
  loadedAt: number;
  enabled: boolean;
  message: string;
  retryAfterSeconds: number;
}

const CACHE_TTL_MS = 15_000;
const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'ADMIN']);

@Injectable()
export class MaintenanceGuard implements CanActivate {
  private static sharedCache: MaintenanceState | null = null;

  constructor(private readonly prisma: PrismaService) {}

  static invalidateCache(): void {
    MaintenanceGuard.sharedCache = null;
  }

  invalidateCache(): void {
    MaintenanceGuard.sharedCache = null;
  }

  private async getState(): Promise<MaintenanceState> {
    const now = Date.now();
    if (MaintenanceGuard.sharedCache && now - MaintenanceGuard.sharedCache.loadedAt < CACHE_TTL_MS) {
      return MaintenanceGuard.sharedCache;
    }

    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'system.maintenance_mode' },
    });
    const val = (setting?.value as Record<string, unknown> | null) ?? {};

    MaintenanceGuard.sharedCache = {
      loadedAt: now,
      enabled: Boolean(val.enabled),
      message:
        typeof val.message === 'string' && val.message.trim()
          ? val.message
          : 'System is currently undergoing scheduled maintenance. Please try again shortly.',
      retryAfterSeconds:
        typeof val.retryAfterSeconds === 'number' && val.retryAfterSeconds > 0
          ? val.retryAfterSeconds
          : 300,
    };
    return MaintenanceGuard.sharedCache;
  }

  private isAdminRequest(req: FastifyRequest): boolean {
    let token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) return false;
    try {
      const payload = verifyAccessToken(token);
      return ADMIN_ROLES.has(payload.role);
    } catch {
      return false;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const url = req.url ?? '';

    // Always allow health checks and auth endpoints so admins can log in and disable maintenance
    if (
      url.startsWith('/api/health') ||
      url.startsWith('/api/auth/login') ||
      url.startsWith('/api/auth/refresh') ||
      url.startsWith('/api/auth/logout') ||
      url.startsWith('/api/auth/me')
    ) {
      return true;
    }

    const state = await this.getState();
    if (!state.enabled) {
      return true;
    }

    if (this.isAdminRequest(req)) {
      return true;
    }

    const reply = context.switchToHttp().getResponse<FastifyReply>();
    reply.header('Retry-After', String(state.retryAfterSeconds));
    throw new ServiceUnavailableException(state.message);
  }
}
