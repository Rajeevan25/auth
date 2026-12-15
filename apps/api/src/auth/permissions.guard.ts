import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { verifyAccessToken } from '../utils/token.utils';
import { AuthenticatedRequest } from './auth.guard';
import { PermissionCacheService } from './permission-cache.service';
import { ACCESS_COOKIE_NAME } from './token.service';

export const PERMISSIONS_KEY = 'permissions';
export const PERMISSION_MODE_KEY = 'permissionMode';
export const IS_PUBLIC_KEY = 'isPublic';

export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const RequirePermissions = Permissions;
export const RequireAnyPermission = (...permissions: string[]) => {
  return (target: object, propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => {
    if (descriptor && propertyKey !== undefined) {
      SetMetadata(PERMISSIONS_KEY, permissions)(target, propertyKey, descriptor);
      SetMetadata(PERMISSION_MODE_KEY, 'any')(target, propertyKey, descriptor);
    } else {
      SetMetadata(PERMISSIONS_KEY, permissions)(target as (...args: unknown[]) => unknown);
      SetMetadata(PERMISSION_MODE_KEY, 'any')(target as (...args: unknown[]) => unknown);
    }
  };
};
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

interface CachedPerms {
  loadedAt: number;
  perms: Set<string>;
}

const PERM_CACHE_TTL_MS = 30_000;

@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly fallbackCache = new Map<string, CachedPerms>();

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Optional() private readonly permissionCache?: PermissionCacheService,
  ) {}

  invalidateUserCache(userId: string): void {
    this.permissionCache?.invalidateUser(userId);
    for (const key of this.fallbackCache.keys()) {
      if (key.startsWith(`${userId}:`)) {
        this.fallbackCache.delete(key);
      }
    }
  }

  private async getUserPermissions(userId: string, role: string): Promise<Set<string>> {
    if (this.permissionCache) {
      const cachedMap = this.permissionCache.get(userId, role);
      if (cachedMap) {
        return new Set(cachedMap.keys());
      }
    } else {
      const cacheKey = `${userId}:${role}`;
      const cached = this.fallbackCache.get(cacheKey);
      const now = Date.now();
      if (cached && now - cached.loadedAt < PERM_CACHE_TTL_MS) {
        return cached.perms;
      }
    }

    const now = new Date();
    const [primaryRolePerms, assignedRolePerms] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { code: role, isActive: true } },
        select: { scope: true, permission: { select: { key: true } } },
      }),
      this.prisma.userRoleAssignment.findMany({
        where: {
          userId,
          role: { isActive: true },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: {
          role: {
            select: {
              permissions: {
                select: { scope: true, permission: { select: { key: true } } },
              },
            },
          },
        },
      }),
    ]);

    const scopeMap = new Map<string, PermissionScope>();
    const granted = new Set<string>();
    const addPerm = (key: string, scope?: PermissionScope) => {
      granted.add(key);
      if (scope) {
        scopeMap.set(key, scope);
      } else if (!scopeMap.has(key)) {
        scopeMap.set(key, PermissionScope.ALL);
      }
    };

    for (const rp of primaryRolePerms) addPerm(rp.permission.key, rp.scope);
    for (const ura of assignedRolePerms) {
      for (const rp of ura.role.permissions) addPerm(rp.permission.key, rp.scope);
    }

    if (this.permissionCache) {
      this.permissionCache.set(userId, role, scopeMap);
    } else {
      this.fallbackCache.set(`${userId}:${role}`, { loadedAt: Date.now(), perms: granted });
    }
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
      throw new UnauthorizedException('Authentication token missing or invalid');
    }

    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    const granted = await this.getUserPermissions(user.userId, user.role);
    const mode =
      this.reflector.getAllAndOverride<'any' | 'all'>(PERMISSION_MODE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'all';

    if (mode === 'any') {
      const hasAny = required.some((p) => granted.has(p));
      if (!hasAny) {
        throw new ForbiddenException(
          `Missing any required permission: ${required.join(', ')}`,
        );
      }
      return true;
    }

    const missing = required.filter((p) => !granted.has(p));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permission(s): ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
