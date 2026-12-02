import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PayrollRunStatus, UserRole } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreatePayrollRunDto,
  createPayrollRunSchema,
  PayrollRunActionDto,
  payrollRunActionSchema,
} from './dto/payroll.dto';
import { PayrollRunService } from './payroll-run.service';

const HR_PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

const APPROVAL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.FINANCE_MANAGER,
];

const PAYMENT_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
  UserRole.FINANCE_EXECUTIVE,
];

@Controller('payroll/runs')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollRunController {
  constructor(private readonly runService: PayrollRunService) {}

  @Get()
  @Roles(...HR_PAYROLL_ROLES, UserRole.FINANCE_MANAGER, UserRole.FINANCE_EXECUTIVE)
  async listRuns(@Query('status') status?: PayrollRunStatus) {
    const runs = await this.runService.listRuns({ status });
    return { success: true, runs };
  }

  @Get(':id')
  @Roles(...HR_PAYROLL_ROLES, UserRole.FINANCE_MANAGER, UserRole.FINANCE_EXECUTIVE)
  async getRun(@Param('id', ParseUUIDPipe) id: string) {
    const run = await this.runService.getRunById(id);
    return { success: true, run };
  }

  @Post()
  @Roles(...HR_PAYROLL_ROLES)
  async createRun(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createPayrollRunSchema)) body: CreatePayrollRunDto,
  ) {
    const run = await this.runService.createRun(req.user!.userId, body);
    return { success: true, message: 'Payroll run created', run };
  }

  @Post(':id/calculate')
  @Roles(...HR_PAYROLL_ROLES)
  async calculateRun(@Param('id', ParseUUIDPipe) id: string) {
    const run = await this.runService.calculateRun(id);
    return { success: true, message: 'Payroll run calculated', run };
  }

  @Post(':id/submit-approval')
  @Roles(...HR_PAYROLL_ROLES)
  async submitForApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.submitForApproval(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run submitted for approval', run };
  }

  @Post(':id/return')
  @Roles(...APPROVAL_ROLES)
  async returnRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.returnRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run returned for review', run };
  }

  @Post(':id/approve')
  @Roles(...APPROVAL_ROLES)
  async approveRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.approveRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run approved', run };
  }

  @Post(':id/initiate-payment')
  @Roles(...PAYMENT_ROLES)
  async initiatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.initiatePayment(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payment processing initiated', run };
  }

  @Post(':id/mark-paid')
  @Roles(...PAYMENT_ROLES)
  async markPaid(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.markPaid(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run marked as paid', run };
  }

  @Post(':id/finalize')
  @Roles(...APPROVAL_ROLES)
  async finalizeRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.finalizeRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run finalized and payslips published', run };
  }

  @Post(':id/cancel')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async cancelRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.cancelRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run cancelled', run };
  }
}
