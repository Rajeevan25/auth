import {
  Body,
  Controller,
  Delete,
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
import { RequirePermissions } from '../auth/permissions.guard';
import { Roles, RolesGuard, StrictRoles } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ActorContext, AdminConsoleService } from './admin-console.service';
import {
  BulkPresetStatusDto,
  bulkPresetStatusSchema,
  CloneRoleDto,
  cloneRoleSchema,
  CreateCustomRoleDto,
  createCustomRoleSchema,
  SetRoleUsersDto,
  setRoleUsersSchema,
  SetUserCustomRolesDto,
  setUserCustomRolesSchema,
  UpdateRoleDto,
  updateRolePermissionsSchema,
  UpdateRolePermissionsDto,
  updateRoleSchema,
  UpdateRoleStatusDto,
  updateRoleStatusSchema,
} from './dto/roles.dto';

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminConsoleController {
  constructor(
    private readonly service: AdminConsoleService,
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
  @RequirePermissions('admin.dashboard.read')
  async getDashboard() {
    const data = await this.service.getDashboard();
    return { success: true, ...data };
  }

  @Get('company-profile')
  @RequirePermissions('admin.org.read')
  async getCompanyProfile() {
    const profile = await this.service.getCompanyProfile();
    return { success: true, profile };
  }

  @Patch('company-profile')
  async updateCompanyProfile(
    @Body() body: Record<string, unknown>,
    @Req() req: AuthenticatedRequest,
  ) {
    const profile = await this.service.updateCompanyProfile(body, this.actor(req));
    return { success: true, profile };
  }

  @Get('branches')
  @RequirePermissions('admin.org.read')
  async listBranches() {
    const branches = await this.service.listBranches();
    return { success: true, branches };
  }

  @Post('branches')
  async createBranch(
    @Body()
    body: {
      name: string;
      code: string;
      address?: string;
      city?: string;
      country?: string;
      timezone?: string;
      phone?: string;
      isHeadquarters?: boolean;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const branch = await this.service.createBranch(body, this.actor(req));
    return { success: true, branch };
  }

  @Patch('branches/:id')
  async updateBranch(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Req() req: AuthenticatedRequest,
  ) {
    const branch = await this.service.updateBranch(id, body, this.actor(req));
    return { success: true, branch };
  }

  @Delete('branches/:id')
  async deleteBranch(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.deleteBranch(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('org-chart')
  async getOrgChart() {
    const data = await this.service.getOrgChart();
    return { success: true, ...data };
  }

  @Get('users/invites')
  async listInvites() {
    const invites = await this.service.listInvites();
    return { success: true, invites };
  }

  @Post('users/invite')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createInvite(
    @Body()
    body: {
      email: string;
      name?: string;
      roleCode?: UserRole;
      departmentId?: string;
      customRoleIds?: string[];
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.createInvite(body, this.actor(req));
    return { success: true, ...result };
  }

  @Get('users/directory')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listDirectoryUsersForAssignment() {
    const users = await this.service.listDirectoryUsersForAssignment();
    return { success: true, users };
  }

  @Get('users/:userId/custom-roles')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getUserCustomRoles(@Param('userId') userId: string) {
    const data = await this.service.getUserCustomRoles(userId);
    return { success: true, ...data };
  }

  @Put('users/:userId/custom-roles')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async setUserCustomRoles(
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(setUserCustomRolesSchema))
    body: SetUserCustomRolesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.service.setUserCustomRoles(
      userId,
      body,
      this.actor(req),
    );
    return { success: true, ...data };
  }

  @Delete('users/invites/:id')
  async revokeInvite(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const invite = await this.service.revokeInvite(id, this.actor(req));
    return { success: true, invite };
  }

  @Get('users/lockouts')
  async listLockouts() {
    const users = await this.service.listLockouts();
    return { success: true, users };
  }

  @Post('users/:id/unlock')
  async unlockUser(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = await this.service.unlockUser(id, this.actor(req));
    return { success: true, user };
  }

  @Get('sessions')
  async listSessions() {
    const sessions = await this.service.listSessions();
    return { success: true, sessions };
  }

  @Delete('sessions/:id')
  async revokeSession(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.revokeSession(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('groups')
  async listGroups() {
    const groups = await this.service.listGroups();
    return { success: true, groups };
  }

  @Post('groups')
  async createGroup(
    @Body() body: { name: string; description?: string },
    @Req() req: AuthenticatedRequest,
  ) {
    const group = await this.service.createGroup(body, this.actor(req));
    return { success: true, group };
  }

  @Put('groups/:id/members')
  async setGroupMembers(
    @Param('id') id: string,
    @Body() body: { userIds: string[] },
    @Req() req: AuthenticatedRequest,
  ) {
    const group = await this.service.setGroupMembers(
      id,
      body.userIds ?? [],
      this.actor(req),
    );
    return { success: true, group };
  }

  @Delete('groups/:id')
  async deleteGroup(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.deleteGroup(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('roles')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listRolesAndPermissions() {
    const data = await this.service.listRolesAndPermissions();
    return { success: true, ...data };
  }

  @Get('roles/:id')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getRoleDetail(@Param('id') id: string) {
    const role = await this.service.getRoleDetail(id);
    return { success: true, role };
  }

  @Post('roles')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createCustomRole(
    @Body(new ZodValidationPipe(createCustomRoleSchema))
    body: CreateCustomRoleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.createCustomRole(body, this.actor(req));
    return { success: true, role };
  }

  @Patch('roles/:id')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRoleSchema)) body: UpdateRoleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.updateRole(id, body, this.actor(req));
    return { success: true, role };
  }

  @Post('roles/presets/status')
  @StrictRoles(UserRole.SUPER_ADMIN)
  async bulkUpdatePresetStatus(
    @Body(new ZodValidationPipe(bulkPresetStatusSchema))
    body: BulkPresetStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.bulkUpdatePresetStatus(
      body,
      this.actor(req),
    );
    return { success: true, ...result };
  }

  @Patch('roles/:id/status')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateRoleStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRoleStatusSchema))
    body: UpdateRoleStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.updateRoleStatus(
      id,
      body.isActive,
      this.actor(req),
      Boolean(body.force),
    );
    return { success: true, role };
  }

  @Post('roles/:id/reset-preset')
  @StrictRoles(UserRole.SUPER_ADMIN)
  async resetPresetRole(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.resetPresetRole(id, this.actor(req));
    return { success: true, role };
  }

  @Put('roles/:id/permissions')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateRolePermissions(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRolePermissionsSchema))
    body: UpdateRolePermissionsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.updateRolePermissions(
      id,
      body,
      this.actor(req),
    );
    return { success: true, ...result };
  }

  @Post('roles/:id/clone')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async cloneRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cloneRoleSchema)) body: CloneRoleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.cloneRole(id, body, this.actor(req));
    return { success: true, role };
  }

  @Put('roles/:id/users')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async setRoleUsers(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setRoleUsersSchema)) body: SetRoleUsersDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const role = await this.service.setRoleUsers(id, body, this.actor(req));
    return { success: true, role };
  }

  @Delete('roles/:id')
  @StrictRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async deleteCustomRole(
    @Param('id') id: string,
    @Query('force') force: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.deleteCustomRole(
      id,
      this.actor(req),
      force === 'true',
    );
    return { success: true, ...result };
  }

  @Get('audit-logs')
  @RequirePermissions('admin.audit.read')
  async getAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.audit.findLogs({
      scope: 'COMPANY',
      action: action || undefined,
      entityType: entityType || undefined,
      search: search || undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
    return { success: true, ...result };
  }

  // ── Phase 2: Configuration Management ────────────────────────────────────
  @Get('settings')
  async listCompanySettings() {
    const settings = await this.service.listCompanySettings();
    return { success: true, settings };
  }

  @Put('settings/:key')
  async updateCompanySetting(
    @Param('key') key: string,
    @Body() body: { value: Record<string, unknown> },
    @Req() req: AuthenticatedRequest,
  ) {
    const setting = await this.service.updateCompanySetting(
      key,
      body.value ?? {},
      this.actor(req),
    );
    return { success: true, setting };
  }

  @Get('sequences')
  async listSequences() {
    const sequences = await this.service.listSequences();
    return { success: true, sequences };
  }

  @Put('sequences')
  async upsertSequence(
    @Body()
    body: {
      entityType: string;
      prefix: string;
      suffix?: string;
      nextNumber?: number;
      padding?: number;
      isActive?: boolean;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const sequence = await this.service.upsertSequence(body, this.actor(req));
    return { success: true, sequence };
  }

  @Delete('sequences/:id')
  async deleteSequence(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteSequence(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('custom-fields')
  async listCustomFields() {
    const fields = await this.service.listCustomFields();
    return { success: true, fields };
  }

  @Post('custom-fields')
  async createCustomField(
    @Body()
    body: {
      entityType: string;
      fieldKey: string;
      label: string;
      fieldType?: string;
      optionsJson?: unknown;
      isRequired?: boolean;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const field = await this.service.createCustomField(body, this.actor(req));
    return { success: true, field };
  }

  @Delete('custom-fields/:id')
  async deleteCustomField(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteCustomField(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('working-days')
  async getWorkingDaysAndHolidays() {
    const data = await this.service.getWorkingDaysAndHolidays();
    return { success: true, ...data };
  }

  @Patch('working-days/schedules/:id')
  async updateWorkSchedule(
    @Param('id') id: string,
    @Body()
    body: {
      workingDays?: number[];
      hoursPerDay?: number;
      holidayClockInPolicy?: 'BLOCK' | 'REQUIRE_APPROVAL' | 'ALLOW_AS_OVERTIME';
      weekendClockInPolicy?: 'BLOCK' | 'REQUIRE_APPROVAL' | 'ALLOW_AS_OVERTIME';
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const schedule = await this.service.updateWorkSchedule(id, body, this.actor(req));
    return { success: true, schedule };
  }

  @Post('working-days/holidays')
  async createHoliday(
    @Body()
    body: { name: string; date: string; isOptional?: boolean; description?: string },
    @Req() req: AuthenticatedRequest,
  ) {
    const holiday = await this.service.createHoliday(body, this.actor(req));
    return { success: true, holiday };
  }

  @Delete('working-days/holidays/:id')
  async deleteHoliday(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteHoliday(id, this.actor(req));
    return { success: true, ...result };
  }

  // ── Phase 2: Security Management ─────────────────────────────────────────
  @Get('security/ip-rules')
  async listIpRules() {
    const rules = await this.service.listIpRules();
    return { success: true, rules };
  }

  @Post('security/ip-rules')
  async createIpRule(
    @Body()
    body: { cidrOrIp: string; ruleType: 'ALLOW' | 'BLOCK'; description?: string },
    @Req() req: AuthenticatedRequest,
  ) {
    const rule = await this.service.createIpRule(body, this.actor(req));
    return { success: true, rule };
  }

  @Delete('security/ip-rules/:id')
  async deleteIpRule(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteIpRule(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('security/events')
  async listSecurityEvents(
    @Query('eventType') eventType?: string,
    @Query('limit') limit?: string,
  ) {
    const events = await this.service.listSecurityEvents({
      eventType: eventType || undefined,
      limit: limit ? Number(limit) : 50,
    });
    return { success: true, events };
  }

  // ── Phase 3: Workflows & Delegations ─────────────────────────────────────
  @Get('workflows')
  async listWorkflows() {
    const workflows = await this.service.listWorkflows();
    return { success: true, workflows };
  }

  @Post('workflows')
  async createWorkflow(
    @Body()
    body: {
      module: string;
      name: string;
      description?: string;
      levels: Array<{
        levelOrder: number;
        approverType: 'MANAGER' | 'ROLE' | 'USER';
        approverRoleCode?: string;
        approverUserId?: string;
        minAmount?: number;
        maxAmount?: number;
      }>;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const workflow = await this.service.createWorkflow(body, this.actor(req));
    return { success: true, workflow };
  }

  @Delete('workflows/:id')
  async deleteWorkflow(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteWorkflow(id, this.actor(req));
    return { success: true, ...result };
  }

  @Post('workflows/:id/simulate')
  async simulateWorkflow(
    @Param('id') id: string,
    @Body() body: { amount?: number; employeeId?: string },
  ) {
    const simulation = await this.service.simulateWorkflow(id, body);
    return { success: true, simulation };
  }

  @Get('delegations')
  async listDelegations() {
    const delegations = await this.service.listDelegations();
    return { success: true, delegations };
  }

  @Post('delegations')
  async createDelegation(
    @Body()
    body: {
      delegatorId: string;
      delegateId: string;
      module?: string;
      startDate: string;
      endDate: string;
      reason?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    const delegation = await this.service.createDelegation(body, this.actor(req));
    return { success: true, delegation };
  }

  @Delete('delegations/:id')
  async deleteDelegation(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteDelegation(id, this.actor(req));
    return { success: true, ...result };
  }

  // ── Phase 3: Integrations (API Keys & Webhooks) ──────────────────────────
  @Get('api-keys')
  async listApiKeys() {
    const keys = await this.service.listApiKeys();
    return { success: true, keys };
  }

  @Post('api-keys')
  async createApiKey(
    @Body() body: { name: string; scopes?: string[] },
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.createApiKey(body, this.actor(req));
    return { success: true, ...result };
  }

  @Delete('api-keys/:id')
  async revokeApiKey(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.revokeApiKey(id, this.actor(req));
    return { success: true, ...result };
  }

  @Get('webhooks')
  async listWebhooks() {
    const webhooks = await this.service.listWebhooks();
    return { success: true, webhooks };
  }

  @Post('webhooks')
  async createWebhook(
    @Body() body: { name: string; url: string; events?: string[] },
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.createWebhook(body, this.actor(req));
    return { success: true, ...result };
  }

  @Delete('webhooks/:id')
  async deleteWebhook(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const result = await this.service.deleteWebhook(id, this.actor(req));
    return { success: true, ...result };
  }

  @Post('webhooks/:id/test')
  async testWebhook(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const log = await this.service.testWebhook(id, this.actor(req));
    return { success: true, log };
  }

  @Get('webhooks/logs')
  async listWebhookLogs() {
    const logs = await this.service.listWebhookLogs();
    return { success: true, logs };
  }

  // ── Phase 3: Data Management ─────────────────────────────────────────────
  @Get('data/jobs')
  async listDataJobs() {
    const jobs = await this.service.listDataJobs();
    return { success: true, jobs };
  }

  @Post('data/export')
  async exportData(
    @Body() body: { entityType: string },
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.service.exportData(body.entityType, this.actor(req));
    return { success: true, ...result };
  }

  @Post('data/import-holidays')
  async importHolidays(
    @Body() body: { rows: Array<{ name: string; date: string; isOptional?: boolean }> },
    @Req() req: AuthenticatedRequest,
  ) {
    const job = await this.service.importHolidays(body.rows ?? [], this.actor(req));
    return { success: true, job };
  }

  // ── Phase 4: System Monitoring ───────────────────────────────────────────
  @Get('monitoring/logs')
  async listSystemLogs(
    @Query('level') level?: string,
    @Query('source') source?: string,
    @Query('limit') limit?: string,
  ) {
    const logs = await this.service.listSystemLogs({
      level: level || undefined,
      source: source || undefined,
      limit: limit ? Number(limit) : 50,
    });
    return { success: true, logs };
  }

  @Get('monitoring/jobs')
  async listBackgroundJobs() {
    const jobs = await this.service.listBackgroundJobs();
    return { success: true, jobs };
  }

  @Post('monitoring/jobs/:id/retry')
  async retryBackgroundJob(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const job = await this.service.retryBackgroundJob(id, this.actor(req));
    return { success: true, job };
  }
}
