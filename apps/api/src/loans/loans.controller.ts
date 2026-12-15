import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoanInterestMethod, LoanProductCategory } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { LoansService } from './loans.service';

const createProductSchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(160),
  category: z.nativeEnum(LoanProductCategory),
  interestMethod: z.nativeEnum(LoanInterestMethod),
  annualInterestRate: z.number().min(0).max(100).optional(),
  minAmount: z.number().nonnegative().optional(),
  maxAmount: z.number().positive(),
  maxInstallments: z.number().int().min(1).max(120).optional(),
  minServiceMonths: z.number().int().min(0).optional(),
  excludeProbation: z.boolean().optional(),
});

const applySchema = z.object({
  productId: z.string().uuid(),
  requestedAmount: z.number().positive(),
  installments: z.number().int().min(1).max(120),
  purpose: z.string().min(3).max(1000),
});

const disburseSchema = z.object({
  disbursementRef: z.string().min(2).max(120),
  firstDueDate: z.string().min(8),
});

@Controller('loans')
@UseGuards(AuthGuard, RolesGuard)
export class LoansController {
  constructor(
    private readonly service: LoansService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('overview')
  @RequireAnyPermission('loans.read', 'loans.disburse')
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('products')
  async products() {
    const data = await this.service.listProducts();
    return { success: true, data };
  }

  @Post('products')
  @RequirePermissions('loans.manage')
  async createProduct(
    @Body(new ZodValidationPipe(createProductSchema))
    body: z.infer<typeof createProductSchema>,
  ) {
    const data = await this.service.createProduct(body);
    return { success: true, data };
  }

  @Get('applications')
  async applications(@Req() req: AuthenticatedRequest) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isStaff = Boolean(
      perms['loans.read'] || perms['loans.manage'] || perms['loans.disburse'],
    );
    const data = await this.service.listApplications(isStaff ? undefined : req.user!.userId);
    return { success: true, data };
  }

  @Post('applications')
  async apply(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(applySchema)) body: z.infer<typeof applySchema>,
  ) {
    const data = await this.service.applyForLoan(req.user!.userId, body, req.ip);
    return { success: true, data };
  }

  @Post('applications/:id/disburse')
  @RequirePermissions('loans.disburse')
  async disburse(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(disburseSchema)) body: z.infer<typeof disburseSchema>,
  ) {
    const data = await this.service.disburseLoan(id, req.user!.userId, body);
    return { success: true, data };
  }

  @Get('accounts')
  async accounts(@Req() req: AuthenticatedRequest) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isStaff = Boolean(
      perms['loans.read'] || perms['loans.manage'] || perms['loans.disburse'],
    );
    const data = await this.service.listAccounts(isStaff ? undefined : req.user!.userId);
    return { success: true, data };
  }

  @Post('generate-payroll-deductions')
  @RequirePermissions('loans.manage')
  async generateDeductions(@Body() body: { periodStart: string; periodEnd: string }) {
    const data = await this.service.generatePayrollDeductions(
      new Date(body.periodStart),
      new Date(body.periodEnd),
    );
    return { success: true, data };
  }

  @Post('accounts/:id/early-settlement')
  @RequirePermissions('loans.manage')
  async earlySettlement(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { amount: number; reference: string },
  ) {
    const data = await this.service.recordEarlySettlement(
      id,
      req.user!.userId,
      body.amount,
      body.reference,
    );
    return { success: true, data };
  }
}
