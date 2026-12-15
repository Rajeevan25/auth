import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from './auth.guard';
import { PERMISSIONS_KEY } from './permissions.guard';

export const ROLES_KEY = 'roles';
export const STRICT_ROLES_KEY = 'strictRoles';

/**
 * Decorator to restrict a route to specific roles.
 * When combined with @RequirePermissions() (without @StrictRoles),
 * PermissionsGuard evaluates granular/custom role permissions instead.
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Strict system-role guard that cannot be satisfied by custom role permissions.
 * Used for Super Admin / Admin-only governance routes (e.g. managing custom roles).
 */
export const StrictRoles = (...roles: string[]) =>
  SetMetadata(STRICT_ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const strictRoles = this.reflector.getAllAndOverride<string[]>(
      STRICT_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userRole = req.user?.role;

    if (strictRoles && strictRoles.length > 0) {
      if (!userRole || !strictRoles.includes(userRole)) {
        throw new ForbiddenException(
          `Access denied. Required role(s): ${strictRoles.join(', ')}`,
        );
      }
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      // Permission-gated routes are enforced by PermissionsGuard so custom roles work
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No @Roles() decorator → allow all authenticated users
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    if (!userRole || !requiredRoles.includes(userRole)) {
      throw new ForbiddenException(
        `Access denied. Required role(s): ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
