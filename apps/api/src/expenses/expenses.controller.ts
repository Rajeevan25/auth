import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ExpensesService } from './expenses.service';

const createClaimSchema = z.object({
  departmentId: z.string().uuid().optional(),
  costCenterId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  tripReference: z.string().max(100).optional(),
  purpose: z.string().min(3).max(200),
  justification: z.string().max(500).optional(),
  expensePeriodStart: z.string(),
  expensePeriodEnd: z.string(),
  currency: z.string().min(3).max(3).optional(),
  exchangeRate: z.number().positive().optional(),
  items: z
    .array(
      z.object({
        categoryId: z.string().uuid(),
        description: z.string().min(2).max(250),
        transactionDate: z.string(),
        amount: z.number().positive(),
        taxAmount: z.number().min(0).optional(),
        merchant: z.string().max(120).optional(),
        paymentMethod: z.string().max(50).optional(),
        receiptUrl: z.string().max(500).optional(),
      }),
    )
    .min(1),
});

const actionCommentSchema = z.object({
  comment: z.string().max(300).optional(),
});

const markPaidSchema = z.object({
  paymentReference: z.string().min(2).max(120),
});

const FINANCE_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
  UserRole.FINANCE_EXECUTIVE,
];

@Controller('expenses')
@UseGuards(AuthGuard, RolesGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get('categories')
  async listCategories() {
    const categories = await this.expensesService.listCategories();
    return { success: true, categories };
  }

  @Get('approval-rules')
  async listApprovalRules() {
    const rules = await this.expensesService.listApprovalRules();
    return { success: true, rules };
  }

  @Get('my-claims')
  async listMyClaims(@Req() req: AuthenticatedRequest) {
    const claims = await this.expensesService.listMyClaims(req.user!.userId);
    return { success: true, claims };
  }

  @Post('claims')
  async createClaim(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createClaimSchema)) body: z.infer<typeof createClaimSchema>,
  ) {
    const claim = await this.expensesService.createClaim(req.user!.userId, body);
    return { success: true, claim };
  }

  @Post('claims/:id/submit')
  async submitClaim(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const claim = await this.expensesService.submitClaim(id, req.user!.userId);
    return { success: true, claim };
  }

  @Get('pending-approvals')
  async listPendingApprovals(@Req() req: AuthenticatedRequest) {
    const claims = await this.expensesService.listPendingApprovals(
      req.user!.userId,
      req.user!.role,
    );
    return { success: true, claims };
  }

  @Post('claims/:id/approve')
  async approveClaim(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(actionCommentSchema)) body: z.infer<typeof actionCommentSchema>,
  ) {
    const claim = await this.expensesService.approveClaim(id, req.user!.userId, body.comment);
    return { success: true, claim };
  }

  @Post('claims/:id/return')
  async returnClaim(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(actionCommentSchema)) body: z.infer<typeof actionCommentSchema>,
  ) {
    const claim = await this.expensesService.returnOrRejectClaim(
      id,
      req.user!.userId,
      'RETURN',
      body.comment ?? 'Returned for correction',
    );
    return { success: true, claim };
  }

  @Post('claims/:id/reject')
  async rejectClaim(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(actionCommentSchema)) body: z.infer<typeof actionCommentSchema>,
  ) {
    const claim = await this.expensesService.returnOrRejectClaim(
      id,
      req.user!.userId,
      'REJECT',
      body.comment ?? 'Rejected',
    );
    return { success: true, claim };
  }

  @Get('finance-queue')
  @RequirePermissions('finance.expenses.approve')
  async listFinanceQueue() {
    const claims = await this.expensesService.listFinanceQueue();
    return { success: true, claims };
  }

  @Post('claims/:id/mark-paid')
  @RequirePermissions('finance.expenses.approve')
  async markPaid(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(markPaidSchema)) body: z.infer<typeof markPaidSchema>,
  ) {
    const claim = await this.expensesService.markPaid(
      id,
      req.user!.userId,
      body.paymentReference,
    );
    return { success: true, claim };
  }
}
