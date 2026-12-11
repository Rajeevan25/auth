import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { PayrollPaymentMethod, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PayrollPaymentService } from './payroll-payment.service';

const createBatchSchema = z.object({
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'MANUAL_CHEQUE']).default('BANK_TRANSFER'),
});

const PAYMENT_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
  UserRole.FINANCE_EXECUTIVE,
];

@Controller('payroll/payments')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollPaymentController {
  constructor(private readonly paymentService: PayrollPaymentService) {}

  @Get('batches')
  @Roles(...PAYMENT_ROLES, UserRole.HR_MANAGER)
  async listBatches(@Query('runId') runId?: string) {
    const batches = await this.paymentService.listBatches(runId);
    return { success: true, batches };
  }

  @Post('runs/:runId/batches')
  @Roles(...PAYMENT_ROLES)
  async createBatch(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createBatchSchema))
    body: { paymentMethod: PayrollPaymentMethod },
  ) {
    const batch = await this.paymentService.createBatch(
      runId,
      req.user!.userId,
      body.paymentMethod,
    );
    return { success: true, message: 'Payment batch created', batch };
  }

  @Get('batches/:batchId/export-csv')
  @Roles(...PAYMENT_ROLES)
  async exportCsv(@Param('batchId', ParseUUIDPipe) batchId: string) {
    const exported = await this.paymentService.exportBankCsv(batchId);
    return { success: true, ...exported };
  }

  @Get('batches/:batchId/export')
  @Roles(...PAYMENT_ROLES)
  async exportBankFile(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query('format') format = 'CSV',
  ) {
    const exported = await this.paymentService.exportBankFile(batchId, format);
    return { success: true, ...exported };
  }

  @Post('batches/:batchId/reconcile')
  @Roles(...PAYMENT_ROLES)
  async reconcileBatch(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const batch = await this.paymentService.reconcileBatch(batchId, req.user!.userId);
    return { success: true, message: 'Payment batch reconciled and marked paid', batch };
  }
}
