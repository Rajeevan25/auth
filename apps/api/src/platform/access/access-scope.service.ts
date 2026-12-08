import { Controller, Get, Injectable, Req, UseGuards } from '@nestjs/common';
import { PermissionScope, UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { PrismaService } from '../../prisma/prisma.service';

export interface ResolvedScope {
  scope: PermissionScope;
  entityIds: string[] | null; // null = unrestricted
  departmentId: string | null;
}

const SCOPE_RANK: Record<PermissionScope, number> = {
  OWN: 1,
  TEAM: 2,
  DEPARTMENT: 3,
  ENTITY: 4,
  ALL: 5,
};

@Injectable()
export class AccessScopeService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserPermissions(userId: string, roleCode: string): Promise<Record<string, PermissionScope>> {
    if (roleCode === UserRole.SUPER_ADMIN) {
      const all = await this.prisma.permission.findMany({ select: { key: true } });
      const map: Record<string, PermissionScope> = {};
      for (const p of all) map[p.key] = PermissionScope.ALL;
      return map;
    }

    const [primaryPerms, assignedPerms] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { code: roleCode, isActive: true } },
        select: { scope: true, permission: { select: { key: true } } },
      }),
      this.prisma.userRoleAssignment.findMany({
        where: { userId, role: { isActive: true } },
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

    const result: Record<string, PermissionScope> = {};
    const merge = (key: string, scope: PermissionScope) => {
      const prev = result[key];
      if (!prev || SCOPE_RANK[scope] > SCOPE_RANK[prev]) {
        result[key] = scope;
      }
    };

    for (const rp of primaryPerms) merge(rp.permission.key, rp.scope);
    for (const ura of assignedPerms) {
      for (const rp of ura.role.permissions) merge(rp.permission.key, rp.scope);
    }

    return result;
  }

  async resolve(
    actor: { userId: string; role: string },
    permissionKey: string,
  ): Promise<ResolvedScope> {
    if (actor.role === UserRole.SUPER_ADMIN) {
      return { scope: PermissionScope.ALL, entityIds: null, departmentId: null };
    }

    const perms = await this.getUserPermissions(actor.userId, actor.role);
    const scope = perms[permissionKey] ?? PermissionScope.OWN;

    const entityAccess = await this.prisma.userEntityAccess.findMany({
      where: { userId: actor.userId },
      select: { legalEntityId: true },
    });
    const entityIds = entityAccess.length > 0 ? entityAccess.map((e) => e.legalEntityId) : null;

    const user = await this.prisma.user.findUnique({
      where: { id: actor.userId },
      select: { departmentId: true },
    });

    return {
      scope,
      entityIds,
      departmentId: user?.departmentId ?? null,
    };
  }
}

@Controller('access')
@UseGuards(AuthGuard)
export class AccessController {
  constructor(private readonly accessScope: AccessScopeService) {}

  @Get('my-permissions')
  async myPermissions(@Req() req: AuthenticatedRequest) {
    const permissions = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    return { success: true, data: { permissions } };
  }
}
