import { Controller, Get, Injectable, Optional, Req, UseGuards } from '@nestjs/common';
import { PermissionScope, UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { PermissionCacheService } from '../../auth/permission-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PERMISSION_CATALOGUE, SYSTEM_ROLE_SEED } from './permission-catalogue';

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
  private catalogueSynced = false;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly permissionCache?: PermissionCacheService,
  ) {}

  async ensureCatalogueSynced(): Promise<void> {
    if (this.catalogueSynced) return;
    this.catalogueSynced = true;

    for (const perm of PERMISSION_CATALOGUE) {
      await this.prisma.permission.upsert({
        where: { key: perm.key },
        update: { module: perm.module, description: perm.description },
        create: { key: perm.key, module: perm.module, description: perm.description },
      });
    }

    const allPerms = await this.prisma.permission.findMany({ select: { id: true, key: true } });
    const permByKey = new Map(allPerms.map((p) => [p.key, p.id]));

    for (const r of SYSTEM_ROLE_SEED) {
      const role = await this.prisma.role.upsert({
        where: { code: r.code },
        update: { name: r.name, description: r.description, level: r.level, isSystem: true },
        create: {
          code: r.code,
          name: r.name,
          description: r.description,
          level: r.level,
          isSystem: true,
        },
      });
      // Ensure baseline permissions exist on system roles without overwriting custom removals
      for (const pk of r.permissionKeys) {
        const permissionId = permByKey.get(pk);
        if (permissionId) {
          await this.prisma.rolePermission.upsert({
            where: { roleId_permissionId: { roleId: role.id, permissionId } },
            update: {},
            create: { roleId: role.id, permissionId, scope: r.defaultScope ?? PermissionScope.ALL },
          });
        }
      }
    }
  }

  async getUserPermissions(userId: string, roleCode: string): Promise<Record<string, PermissionScope>> {
    if (roleCode === UserRole.SUPER_ADMIN) {
      const all = await this.prisma.permission.findMany({ select: { key: true } });
      const map: Record<string, PermissionScope> = {};
      for (const p of all) map[p.key] = PermissionScope.ALL;
      return map;
    }

    const cached = this.permissionCache?.get(userId, roleCode);
    if (cached) {
      return Object.fromEntries(cached.entries());
    }

    const now = new Date();
    const [primaryPerms, assignedPerms] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { code: roleCode, isActive: true } },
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

    const result: Record<string, PermissionScope> = {};
    const scopeMap = new Map<string, PermissionScope>();
    const merge = (key: string, scope: PermissionScope) => {
      const prev = result[key];
      if (!prev || SCOPE_RANK[scope] > SCOPE_RANK[prev]) {
        result[key] = scope;
        scopeMap.set(key, scope);
      }
    };

    for (const rp of primaryPerms) merge(rp.permission.key, rp.scope);
    for (const ura of assignedPerms) {
      for (const rp of ura.role.permissions) merge(rp.permission.key, rp.scope);
    }

    this.permissionCache?.set(userId, roleCode, scopeMap);
    return result;
  }

  async getUserActiveCustomRoles(userId: string) {
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        userId,
        role: { isActive: true, isSystem: false },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: {
        id: true,
        expiresAt: true,
        reason: true,
        role: {
          select: { id: true, code: true, name: true, color: true, level: true },
        },
      },
      orderBy: { role: { level: 'desc' } },
    });
    return assignments.map((a) => ({
      assignmentId: a.id,
      expiresAt: a.expiresAt,
      reason: a.reason,
      ...a.role,
    }));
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
    const [permissions, customRoles] = await Promise.all([
      this.accessScope.getUserPermissions(req.user!.userId, req.user!.role),
      this.accessScope.getUserActiveCustomRoles(req.user!.userId),
    ]);
    return { success: true, data: { permissions, customRoles } };
  }
}
