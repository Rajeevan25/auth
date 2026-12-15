import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { PayrollAdjustmentStatus, UserRole } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreatePayrollAdjustmentDto,
  createPayrollAdjustmentSchema,
  IntegrationQueryDto,
  integrationQuerySchema,
} from './dto/payroll.dto';
import { PayrollIntegrationService } from './payroll-integration.service';

const HR_PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

@Controller('payroll/integration')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollIntegrationController {
  constructor(private readonly integrationService: PayrollIntegrationService) {}

  @Get('summary')
  @RequirePermissions('payroll.read')
  async getIntegrationSummary(
    @Query(new ZodValidationPipe(integrationQuerySchema)) query: IntegrationQueryDto,
  ) {
    const result = await this.integrationService.getPeriodIntegrationSummaries({
      periodStart: query.periodStart,
      periodEnd: query.periodEnd,
      leaveCutoffDate: query.leaveCutoffDate,
      departmentId: query.departmentId,
    });
    return { success: true, ...result };
  }

  /**
   * Restricted Manager Verification View:
   * Returns only direct reports' leave, unpaid leave, absent, and overtime figures.
   * No salary or bank details are exposed here.
   */
  @Get('manager/verification')
  @RequireAnyPermission('payroll.read', 'leave.approve', 'timesheets.approve')
  async getManagerVerificationSummary(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(integrationQuerySchema)) query: IntegrationQueryDto,
  ) {
    const isOrgWide =
      req.user!.role === UserRole.SUPER_ADMIN ||
      req.user!.role === UserRole.ADMIN ||
      req.user!.role === UserRole.HR_MANAGER;

    const result = await this.integrationService.getPeriodIntegrationSummaries({
      periodStart: query.periodStart,
      periodEnd: query.periodEnd,
      leaveCutoffDate: query.leaveCutoffDate,
      departmentId: isOrgWide ? query.departmentId : undefined,
      managerId: isOrgWide ? undefined : req.user!.userId,
    });
    return { success: true, ...result };
  }

  @Get('adjustments')
  @RequirePermissions('payroll.read')
  async listAdjustments(
    @Query('userId') userId?: string,
    @Query('status') status?: PayrollAdjustmentStatus,
  ) {
    const adjustments = await this.integrationService.listAdjustments({ userId, status });
    return { success: true, adjustments };
  }

  @Post('adjustments')
  @RequirePermissions('payroll.manage')
  async createAdjustment(
    @Body(new ZodValidationPipe(createPayrollAdjustmentSchema)) body: CreatePayrollAdjustmentDto,
  ) {
    const adjustment = await this.integrationService.createAdjustment(body);
    return { success: true, message: 'Payroll adjustment created', adjustment };
  }
}
