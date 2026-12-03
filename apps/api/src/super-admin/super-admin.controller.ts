import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';
import { ActorContext } from '../admin-console/admin-console.service';
import { SuperAdminService } from './super-admin.service';

@Controller('super-admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class SuperAdminController {
  constructor(
    private readonly service: SuperAdminService,
    private readonly audit: AuditService,
  ) {}

  private actor(req: AuthenticatedRequest): ActorContext {
    return {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
  }

  @Get('dashboard')
  async getDashboard() {
    const data = await this.service.getDashboard();
    return { success: true, ...data };
  }

  @Get('settings')
  async listSettings() {
    const settings = await this.service.listSettings();
    return { success: true, settings };
  }

  @Put('settings/:key')
  async updateSetting(
    @Param('key') key: string,
    @Body() body: { value: Record<string, unknown> },
    @Req() req: AuthenticatedRequest,
  ) {
    const setting = await this.service.updateSetting(
      key,
      body.value ?? {},
      this.actor(req),
    );
    return { success: true, setting };
  }

  @Get('audit-logs')
  async getAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.audit.findLogs({
      scope: 'SYSTEM',
      action: action || undefined,
      entityType: entityType || undefined,
      search: search || undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
    return { success: true, ...result };
  }
}
