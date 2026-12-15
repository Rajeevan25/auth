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
import { BudgetPeriodType, BudgetScopeType, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { FinanceService } from './finance.service';

const createCostCenterSchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(2).max(120),
  departmentId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  branchLocation: z.string().max(120).optional(),
});

const createBudgetSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(160),
  fiscalYear: z.number().int().min(2020).max(2100),
  periodType: z.nativeEnum(BudgetPeriodType).optional(),
  scopeType: z.nativeEnum(BudgetScopeType).optional(),
  departmentId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  costCenterId: z.string().uuid().optional(),
  expenseCategory: z.string().max(80).optional(),
  currency: z.string().min(3).max(3).optional(),
  approvedAmount: z.number().positive(),
});

const transferBudgetSchema = z.object({
  fromBudgetId: z.string().uuid(),
  toBudgetId: z.string().uuid(),
  amount: z.number().positive(),
});

@Controller('finance')
@UseGuards(AuthGuard, RolesGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('cost-centers')
  async listCostCenters() {
    const costCenters = await this.financeService.listCostCenters();
    return { success: true, costCenters };
  }

  @Post('cost-centers')
  @RequirePermissions('finance.manage')
  async createCostCenter(
    @Body(new ZodValidationPipe(createCostCenterSchema))
    body: z.infer<typeof createCostCenterSchema>,
  ) {
    const costCenter = await this.financeService.createCostCenter(body);
    return { success: true, costCenter };
  }

  @Get('budgets')
  @RequireAnyPermission('finance.read', 'hr.overview.read', 'department.view')
  async listBudgets(@Query('fiscalYear') fiscalYear?: string) {
    const year = fiscalYear ? Number.parseInt(fiscalYear, 10) : undefined;
    const budgets = await this.financeService.listBudgets(Number.isFinite(year) ? year : undefined);
    return { success: true, budgets };
  }

  @Post('budgets')
  @RequirePermissions('finance.manage')
  async createBudget(
    @Body(new ZodValidationPipe(createBudgetSchema)) body: z.infer<typeof createBudgetSchema>,
    @Req() req: AuthenticatedRequest,
  ) {
    const budget = await this.financeService.createBudget(body, req.user!.userId);
    return { success: true, budget };
  }

  @Post('budgets/:id/freeze')
  @RequirePermissions('finance.manage')
  async toggleFreeze(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('freeze') freeze: boolean,
  ) {
    const budget = await this.financeService.toggleFreezeBudget(id, Boolean(freeze));
    return { success: true, budget };
  }

  @Post('budgets/transfer')
  @RequirePermissions('finance.manage')
  async transferBudget(
    @Body(new ZodValidationPipe(transferBudgetSchema))
    body: z.infer<typeof transferBudgetSchema>,
  ) {
    const result = await this.financeService.transferBudget(
      body.fromBudgetId,
      body.toBudgetId,
      body.amount,
    );
    return { success: true, ...result };
  }

  @Get('journals')
  @RequirePermissions('finance.read')
  async listJournals() {
    const journals = await this.financeService.listJournals();
    return { success: true, journals };
  }
}
