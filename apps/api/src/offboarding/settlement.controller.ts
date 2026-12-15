import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  SettlementComponentType,
  SettlementDirection,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SettlementService } from './settlement.service';

const addComponentSchema = z.object({
  componentType: z.nativeEnum(SettlementComponentType),
  direction: z.nativeEnum(SettlementDirection),
  description: z.string().min(2).max(500),
  amount: z.number().positive(),
  effectiveDate: z.string().min(8),
  legalBasis: z.string().max(300).optional(),
  justification: z.string().min(3).max(2000),
  evidenceIds: z.array(z.string().uuid()).optional(),
});

const paymentSchema = z.object({
  paymentMethod: z.string().max(50).optional(),
  bankAccountId: z.string().uuid().optional(),
  paymentReference: z.string().min(2).max(200),
  paidAmount: z.number().nonnegative(),
  paidAt: z.string().min(8),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

const adjustmentSchema = z.object({
  componentType: z.nativeEnum(SettlementComponentType),
  direction: z.nativeEnum(SettlementDirection),
  amount: z.number().positive(),
  reason: z.string().min(3).max(2000),
});

@Controller('settlements')
@UseGuards(AuthGuard, RolesGuard)
export class SettlementController {
  constructor(private readonly service: SettlementService) {}

  @Post('exit-case/:exitCaseId')
  @RequireAnyPermission('offboarding.read', 'settlement.approve')
  async createOrGet(@Param('exitCaseId') exitCaseId: string) {
    const data = await this.service.createOrGetForExitCase(exitCaseId);
    return { success: true, data };
  }

  @Get(':id')
  @RequireAnyPermission('offboarding.read', 'settlement.verify')
  async getById(@Param('id') id: string) {
    const data = await this.service.getById(id);
    return { success: true, data };
  }

  @Post(':id/components')
  @RequireAnyPermission('offboarding.read', 'settlement.approve')
  async addComponent(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(addComponentSchema))
    body: z.infer<typeof addComponentSchema>,
  ) {
    const data = await this.service.addManualComponent(id, req.user!.userId, body);
    return { success: true, data };
  }

  @Delete('components/:componentId')
  @RequirePermissions('settlement.approve')
  async removeComponent(@Param('componentId') componentId: string) {
    const data = await this.service.removeComponent(componentId);
    return { success: true, data };
  }

  @Post(':id/hr-review')
  @RequirePermissions('settlement.prepare')
  async hrReview(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.submitHrReview(id, req.user!.userId);
    return { success: true, data };
  }

  @Post(':id/finance-verify')
  @RequirePermissions('settlement.verify')
  async financeVerify(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.verifyFinanceAndSubmitApproval(
      id,
      req.user!.userId,
      req.ip,
    );
    return { success: true, data };
  }

  @Post(':id/payment')
  @RequirePermissions('settlement.verify')
  async recordPayment(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(paymentSchema)) body: z.infer<typeof paymentSchema>,
  ) {
    const headerKey = req.headers['idempotency-key'];
    const idempotencyKey =
      body.idempotencyKey ?? (typeof headerKey === 'string' && headerKey.trim() ? headerKey.trim() : undefined);
    const data = await this.service.recordPayment(id, req.user!.userId, {
      ...body,
      idempotencyKey,
    });
    return { success: true, data };
  }

  @Post(':id/finalize')
  @RequirePermissions('settlement.approve')
  async finalize(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.finalize(id, req.user!.userId);
    return { success: true, data };
  }

  @Post(':id/adjustments')
  @RequirePermissions('settlement.approve')
  async adjust(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adjustmentSchema)) body: z.infer<typeof adjustmentSchema>,
  ) {
    const data = await this.service.createPostFinalizationAdjustment(
      id,
      req.user!.userId,
      body,
    );
    return { success: true, data };
  }
}
