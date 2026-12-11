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
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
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
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
  )
  async createOrGet(@Param('exitCaseId') exitCaseId: string) {
    const data = await this.service.createOrGetForExitCase(exitCaseId);
    return { success: true, data };
  }

  @Get(':id')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
    UserRole.FINANCE_EXECUTIVE,
  )
  async getById(@Param('id') id: string) {
    const data = await this.service.getById(id);
    return { success: true, data };
  }

  @Post(':id/components')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
  )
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
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
  async removeComponent(@Param('componentId') componentId: string) {
    const data = await this.service.removeComponent(componentId);
    return { success: true, data };
  }

  @Post(':id/hr-review')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async hrReview(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.submitHrReview(id, req.user!.userId);
    return { success: true, data };
  }

  @Post(':id/finance-verify')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.FINANCE_EXECUTIVE)
  async financeVerify(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.verifyFinanceAndSubmitApproval(
      id,
      req.user!.userId,
      req.ip,
    );
    return { success: true, data };
  }

  @Post(':id/payment')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.FINANCE_EXECUTIVE)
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
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
  async finalize(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.finalize(id, req.user!.userId);
    return { success: true, data };
  }

  @Post(':id/adjustments')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.HR_MANAGER)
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
