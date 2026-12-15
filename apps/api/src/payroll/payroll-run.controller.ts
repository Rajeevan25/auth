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
import { PayrollRunStatus } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreatePayrollRunDto,
  createPayrollRunSchema,
  PayrollRunActionDto,
  payrollRunActionSchema,
} from './dto/payroll.dto';
import { PayrollRunService } from './payroll-run.service';

@Controller('payroll/runs')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollRunController {
  constructor(private readonly runService: PayrollRunService) {}

  @Get()
  @RequirePermissions('payroll.read')
  async listRuns(@Query('status') status?: PayrollRunStatus) {
    const runs = await this.runService.listRuns({ status });
    return { success: true, runs };
  }

  @Get(':id')
  @RequirePermissions('payroll.read')
  async getRun(@Param('id', ParseUUIDPipe) id: string) {
    const run = await this.runService.getRunById(id);
    return { success: true, run };
  }

  @Post()
  @RequirePermissions('payroll.manage')
  async createRun(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createPayrollRunSchema)) body: CreatePayrollRunDto,
  ) {
    const run = await this.runService.createRun(req.user!.userId, body);
    return { success: true, message: 'Payroll run created', run };
  }

  @Post(':id/calculate')
  @RequirePermissions('payroll.manage')
  async calculateRun(@Param('id', ParseUUIDPipe) id: string) {
    const run = await this.runService.calculateRun(id);
    return { success: true, message: 'Payroll run calculated', run };
  }

  @Post(':id/submit-approval')
  @RequirePermissions('payroll.manage')
  async submitForApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.submitForApproval(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run submitted for approval', run };
  }

  @Post(':id/return')
  @RequirePermissions('payroll.approve')
  async returnRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.returnRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run returned for review', run };
  }

  @Post(':id/approve')
  @RequirePermissions('payroll.approve')
  async approveRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.approveRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run approved', run };
  }

  @Post(':id/initiate-payment')
  @RequirePermissions('payroll.pay')
  async initiatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.initiatePayment(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payment processing initiated', run };
  }

  @Post(':id/mark-paid')
  @RequirePermissions('payroll.pay')
  async markPaid(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.markPaid(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run marked as paid', run };
  }

  @Post(':id/finalize')
  @RequirePermissions('payroll.approve')
  async finalizeRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.finalizeRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run finalized and payslips published', run };
  }

  @Post(':id/cancel')
  @RequirePermissions('payroll.approve')
  async cancelRun(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(payrollRunActionSchema)) body: PayrollRunActionDto,
  ) {
    const run = await this.runService.cancelRun(id, req.user!.userId, body.comment);
    return { success: true, message: 'Payroll run cancelled', run };
  }
}
