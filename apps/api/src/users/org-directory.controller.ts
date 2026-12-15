import {
  Body,
  Controller,
  Get,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard, StrictRoles } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

const DIRECTORY_SETTING_KEY = 'company.employee_directory_visible';

const listOrgDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(100).optional(),
  departmentId: z.string().uuid().optional(),
  designationId: z.string().uuid().optional(),
});
type ListOrgDirectoryQueryDto = z.infer<typeof listOrgDirectoryQuerySchema>;

const updateDirectoryVisibilitySchema = z.object({
  enabled: z.boolean(),
});
type UpdateDirectoryVisibilityDto = z.infer<typeof updateDirectoryVisibilitySchema>;

/**
 * Strict server-side field whitelist for the read-only Company Directory.
 * Never selects personal contact info, payroll/salary, role security fields, or inactive users.
 */
const ORG_DIRECTORY_ENTRY_SELECT = {
  id: true,
  name: true,
  email: true,
  managerId: true,
  department: {
    select: { id: true, name: true, code: true },
  },
  designation: {
    select: { id: true, name: true, code: true, level: true },
  },
  manager: {
    select: { id: true, name: true },
  },
} as const;

@Controller('org/directory')
@UseGuards(AuthGuard, RolesGuard)
export class OrgDirectoryController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async isDirectoryEnabled(): Promise<boolean> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: DIRECTORY_SETTING_KEY },
      select: { value: true },
    });
    if (!setting) return true; // default on
    const val = setting.value as { enabled?: boolean } | null;
    return val?.enabled !== false;
  }

  @Get()
  @RequirePermissions('org.directory.basic.read')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async listDirectory(
    @Query(new ZodValidationPipe(listOrgDirectoryQuerySchema))
    query: ListOrgDirectoryQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const enabled = await this.isDirectoryEnabled();
    const isSuperOrAdmin =
      req.user?.role === UserRole.SUPER_ADMIN || req.user?.role === UserRole.ADMIN;

    if (!enabled && !isSuperOrAdmin) {
      return {
        success: true,
        enabled: false,
        entries: [],
        meta: { total: 0, page: 1, limit: query.limit, totalPages: 1 },
      };
    }

    const where: Prisma.UserWhereInput = {
      isActive: true,
    };
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.designationId) where.designationId = query.designationId;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [entries, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: ORG_DIRECTORY_ENTRY_SELECT,
        orderBy: [{ name: 'asc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      success: true,
      enabled,
      entries,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  @Patch('visibility')
  @StrictRoles(UserRole.SUPER_ADMIN)
  async updateVisibility(
    @Body(new ZodValidationPipe(updateDirectoryVisibilitySchema))
    body: UpdateDirectoryVisibilityDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const before = await this.isDirectoryEnabled();
    await this.prisma.systemSetting.upsert({
      where: { key: DIRECTORY_SETTING_KEY },
      update: {
        value: { enabled: body.enabled },
        updatedById: req.user?.userId,
      },
      create: {
        key: DIRECTORY_SETTING_KEY,
        scope: 'COMPANY',
        value: { enabled: body.enabled },
        updatedById: req.user?.userId,
      },
    });

    await this.audit.log({
      actorId: req.user?.userId,
      actorEmail: req.user?.email,
      action: 'ORG_DIRECTORY_VISIBILITY_UPDATED',
      entityType: 'SystemSetting',
      entityId: DIRECTORY_SETTING_KEY,
      before: { enabled: before },
      after: { enabled: body.enabled },
    });

    return {
      success: true,
      enabled: body.enabled,
    };
  }
}
