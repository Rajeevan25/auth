import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { EntitySettlementMode, ServiceContinuityMode, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PromotionsTransfersService } from './promotions-transfers.service';

const promotionSchema = z.object({
  employeeId: z.string().uuid(),
  eventType: z.enum(['PROMOTION', 'GRADE_CHANGE', 'DESIGNATION_CHANGE']).optional(),
  effectiveDate: z.string().min(8),
  proposedDesignationId: z.string().uuid().optional(),
  proposedGradeId: z.string().uuid().optional(),
  proposedManagerId: z.string().uuid().optional(),
  proposedDepartmentId: z.string().uuid().optional(),
  proposedBasicSalary: z.number().nonnegative().optional(),
  proposedGrossSalary: z.number().nonnegative().optional(),
  currency: z.string().max(10).optional(),
  reason: z.string().min(3).max(1000),
  justification: z.string().max(2000).optional(),
  submitImmediately: z.boolean().optional(),
});

const transferSchema = z.object({
  employeeId: z.string().uuid(),
  eventType: z.enum([
    'DEPARTMENT_TRANSFER',
    'BRANCH_TRANSFER',
    'MANAGER_CHANGE',
    'ENTITY_TRANSFER',
    'TEMPORARY_ASSIGNMENT_START',
    'SECONDMENT_START',
  ]),
  effectiveDate: z.string().min(8),
  endDate: z.string().min(8).optional(),
  proposedLegalEntityId: z.string().uuid().optional(),
  proposedDepartmentId: z.string().uuid().optional(),
  proposedBranchId: z.string().uuid().optional(),
  proposedManagerId: z.string().uuid().optional(),
  serviceContinuity: z.nativeEnum(ServiceContinuityMode).optional(),
  settlementMode: z.nativeEnum(EntitySettlementMode).optional(),
  reason: z.string().min(3).max(1000),
  justification: z.string().max(2000).optional(),
  submitImmediately: z.boolean().optional(),
});

@Controller('promotions-transfers')
@UseGuards(AuthGuard, RolesGuard)
export class PromotionsTransfersController {
  constructor(private readonly service: PromotionsTransfersService) {}

  @Get('grades')
  async listGrades() {
    const data = await this.service.listSalaryGrades();
    return { success: true, data };
  }

  @Post('promotions')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async createPromotion(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(promotionSchema)) body: z.infer<typeof promotionSchema>,
  ) {
    const data = await this.service.createPromotionRequest(
      req.user!.userId,
      body,
      req.ip,
    );
    return { success: true, data };
  }

  @Post('transfers')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async createTransfer(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(transferSchema)) body: z.infer<typeof transferSchema>,
  ) {
    const data = await this.service.createTransferRequest(
      req.user!.userId,
      body,
      req.ip,
    );
    return { success: true, data };
  }
}
