import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { verifyAccessToken } from '../utils/token.utils';
import { AuthenticatedRequest } from './auth.guard';
import { ACCESS_COOKIE_NAME } from './token.service';

export const PERMISSIONS_KEY = 'permissions';
export const IS_PUBLIC_KEY = 'isPublic';

export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const RequirePermissions = Permissions;
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

interface CachedPerms {
  loadedAt: number;
  perms: Set<string>;
}

const PERM_CACHE_TTL_MS = 30_000;

@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly cache = new Map<string, CachedPerms>();

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  invalidateUserCache(userId: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${userId}:`)) {
        this.cache.delete(key);
      }
    }
  }

  private async getUserPermissions(userId: string, role: string): Promise<Set<string>> {
    const cacheKey = `${userId}:${role}`;
    const cached = this.cache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.loadedAt < PERM_CACHE_TTL_MS) {
      return cached.perms;
    }

    const [primaryRolePerms, assignedRolePerms] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { code: role, isActive: true } },
        select: { permission: { select: { key: true } } },
      }),
      this.prisma.userRoleAssignment.findMany({
        where: { userId, role: { isActive: true } },
        select: {
          role: {
            select: {
              permissions: { select: { permission: { select: { key: true } } } },
            },
          },
        },
      }),
    ]);

    const granted = new Set<string>();
    for (const rp of primaryRolePerms) granted.add(rp.permission.key);
    for (const ura of assignedRolePerms) {
      for (const rp of ura.role.permissions) granted.add(rp.permission.key);
    }

    this.cache.set(cacheKey, { loadedAt: now, perms: granted });
    return granted;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    let user = req.user;
    if (!user) {
      let token = req.cookies?.[ACCESS_COOKIE_NAME];
      if (!token && req.headers.authorization?.startsWith('Bearer ')) {
        token = req.headers.authorization.split(' ')[1];
      }
      if (token) {
        try {
          user = verifyAccessToken(token);
          req.user = user;
        } catch {
          // handled below
        }
      }
    }
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    const granted = await this.getUserPermissions(user.userId, user.role);

    const missing = required.filter((p) => !granted.has(p));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permission(s): ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
