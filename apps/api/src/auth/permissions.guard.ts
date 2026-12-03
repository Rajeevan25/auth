import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './auth.guard';

export const PERMISSIONS_KEY = 'permissions';

export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    const [primaryRolePerms, assignedRolePerms] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { code: user.role, isActive: true } },
        select: { permission: { select: { key: true } } },
      }),
      this.prisma.userRoleAssignment.findMany({
        where: { userId: user.userId, role: { isActive: true } },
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

    const missing = required.filter((p) => !granted.has(p));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permission(s): ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
