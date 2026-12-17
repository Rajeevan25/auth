import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard, StrictRoles } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';
import { ActorContext } from '../admin-console/admin-console.service';
import { SuperAdminService } from './super-admin.service';

@Controller('super-admin')
@UseGuards(AuthGuard, RolesGuard)
@StrictRoles(UserRole.SUPER_ADMIN)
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

  // ── Phase 4: Infrastructure, Deployment & Support Tickets ────────────────
  @Get('infrastructure')
  async getInfrastructureStatus() {
    const data = await this.service.getInfrastructureStatus();
    return { success: true, ...data };
  }

  @Get('deployment')
  getDeploymentInfo() {
    const deployment = this.service.getDeploymentInfo();
    return { success: true, deployment };
  }

  @Get('tickets')
  async listTickets() {
    const tickets = await this.service.listTickets();
    return { success: true, tickets };
  }

  @Post('tickets')
  async createTicket(
    @Body()
    body: {
      subject: string;
      description: string;
      category?: string;
      priority?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const ticket = await this.service.createTicket(body, this.actor(req));
    return { success: true, ticket };
  }

  @Patch('tickets/:id')
  async updateTicketStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
    @Req() req: AuthenticatedRequest,
  ) {
    const ticket = await this.service.updateTicketStatus(
      id,
      body.status,
      this.actor(req),
    );
    return { success: true, ticket };
  }

  // ── Phase 2: Workforce & User Pulse + Quick-Inspect ──────────────────────
  @Get('users-pulse')
  async getUsersPulse(
    @Query('search') search?: string,
    @Query('departmentId') departmentId?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('workFilter') workFilter?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const data = await this.service.getUsersPulse({
      search,
      departmentId,
      role,
      status,
      workFilter,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
    return { success: true, ...data };
  }

  @Get('users/:id/quick-inspect')
  async getUserQuickInspect(@Param('id') id: string) {
    const data = await this.service.getUserQuickInspect(id);
    return { success: true, ...data };
  }

  @Post('users/:id/revoke-sessions')
  async revokeUserSessions(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.revokeUserSessions(id, this.actor(req));
    return { success: true, ...result };
  }
}
