import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  AdjustBalanceDto,
  adjustBalanceSchema,
  CreateHolidayDto,
  createHolidaySchema,
  CreateLeaveYearDto,
  createLeaveYearSchema,
  RunAccrualDto,
  runAccrualSchema,
  RunCarryForwardDto,
  runCarryForwardSchema,
  UpsertApprovalRuleDto,
  upsertApprovalRuleSchema,
  UpsertLeavePolicyDto,
  upsertLeavePolicySchema,
  UpsertLeaveTypeDto,
  upsertLeaveTypeSchema,
} from './dto/leave.dto';
import { LeaveAdminService } from './leave-admin.service';
import { LeaveBalanceService } from './leave-balance.service';

@Controller('leave/admin')
@UseGuards(AuthGuard, RolesGuard)
export class LeaveAdminController {
  constructor(
    private readonly adminService: LeaveAdminService,
    private readonly balanceService: LeaveBalanceService,
  ) {}

  // ── Admin / SuperAdmin only: Leave Year, Carry-Forward, Accrual, Thresholds ─

  @Get('years')
  @RequirePermissions('leave.admin')
  async listYears() {
    const years = await this.adminService.listLeaveYears();
    return { success: true, years };
  }

  @Post('years')
  @RequirePermissions('leave.admin')
  async createYear(
    @Body(new ZodValidationPipe(createLeaveYearSchema)) body: CreateLeaveYearDto,
  ) {
    const year = await this.adminService.createLeaveYear(body);
    return { success: true, message: 'Leave year created', year };
  }

  @Patch('years/:year/activate')
  @RequirePermissions('leave.admin')
  async activateYear(@Param('year', ParseIntPipe) year: number) {
    const updated = await this.adminService.activateLeaveYear(year);
    return { success: true, message: `Leave year ${year} activated`, year: updated };
  }

  @Post('leave-types')
  @RequirePermissions('leave.admin')
  async createLeaveType(
    @Body(new ZodValidationPipe(upsertLeaveTypeSchema)) body: UpsertLeaveTypeDto,
  ) {
    const leaveType = await this.adminService.upsertLeaveType(body);
    return { success: true, message: 'Leave type saved', leaveType };
  }

  @Patch('leave-types/:id')
  @RequirePermissions('leave.admin')
  async updateLeaveType(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertLeaveTypeSchema)) body: UpsertLeaveTypeDto,
  ) {
    const leaveType = await this.adminService.upsertLeaveType(body, id);
    return { success: true, message: 'Leave type updated', leaveType };
  }

  @Post('policies')
  @RequirePermissions('leave.admin')
  async upsertPolicy(
    @Body(new ZodValidationPipe(upsertLeavePolicySchema)) body: UpsertLeavePolicyDto,
  ) {
    const policy = await this.adminService.upsertPolicy(body);
    return { success: true, message: 'Leave policy saved', policy };
  }

  @Post('approval-rules')
  @RequirePermissions('leave.admin')
  async upsertApprovalRule(
    @Body(new ZodValidationPipe(upsertApprovalRuleSchema)) body: UpsertApprovalRuleDto,
  ) {
    const rule = await this.adminService.upsertApprovalRule(body);
    return { success: true, message: 'Approval threshold rule saved', rule };
  }

  @Delete('approval-rules/:id')
  @RequirePermissions('leave.admin')
  async deleteApprovalRule(@Param('id', ParseUUIDPipe) id: string) {
    await this.adminService.deleteApprovalRule(id);
    return { success: true, message: 'Approval threshold rule deleted' };
  }

  @Post('accruals/run')
  @RequirePermissions('leave.admin')
  async runAccrual(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(runAccrualSchema)) body: RunAccrualDto,
  ) {
    const result = await this.balanceService.runAccrual(body, req.user!.userId);
    return { success: true, message: 'Accrual run completed', ...result };
  }

  @Post('carry-forward/run')
  @RequirePermissions('leave.admin')
  async runCarryForward(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(runCarryForwardSchema)) body: RunCarryForwardDto,
  ) {
    const result = await this.balanceService.runCarryForward(body, req.user!.userId);
    return { success: true, message: 'Year-end carry-forward completed', ...result };
  }

  // ── Admin / SuperAdmin / HR: Holidays & Balance Adjustments ─────────────────

  @Get('holidays')
  @RequirePermissions('leave.manage')
  async listHolidays(@Query('year') year?: string) {
    const holidays = await this.adminService.listHolidays(
      year ? Number(year) : undefined,
    );
    return { success: true, holidays };
  }

  @Post('holidays')
  @RequirePermissions('leave.manage')
  async createHoliday(
    @Body(new ZodValidationPipe(createHolidaySchema)) body: CreateHolidayDto,
  ) {
    const holiday = await this.adminService.createHoliday(body);
    return { success: true, message: 'Holiday added', holiday };
  }

  @Delete('holidays/:id')
  @RequirePermissions('leave.manage')
  async deleteHoliday(@Param('id', ParseUUIDPipe) id: string) {
    await this.adminService.deleteHoliday(id);
    return { success: true, message: 'Holiday removed' };
  }

  @Post('balances/adjust')
  @RequirePermissions('leave.manage')
  async adjustBalance(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(adjustBalanceSchema)) body: AdjustBalanceDto,
  ) {
    const balance = await this.balanceService.adjustBalance(body, req.user!.userId);
    return { success: true, message: 'Leave balance adjusted', balance };
  }
}
