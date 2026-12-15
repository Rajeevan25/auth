import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { CompensationService } from './compensation.service';

@Controller('compensation')
@UseGuards(AuthGuard, RolesGuard)
export class CompensationController {
  constructor(
    private readonly service: CompensationService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('me/total-rewards')
  async myTotalRewards(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.getMyTotalRewards(req.user!.userId),
    };
  }

  @Post('total-rewards')
  @RequirePermissions('compensation.manage')
  async generateTotalRewards(
    @Body()
    body: {
      employeeId: string;
      year: number;
      currency?: string;
      baseSalaryAnnual: number;
      allowancesAnnual?: number;
      bonusActual?: number;
      employerBenefitsValue?: number;
      retirementContrib?: number;
      notes?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.generateTotalRewardsSnapshot(body),
    };
  }

  @Get('cycles')
  @RequirePermissions('compensation.read')
  async listCycles() {
    return { success: true, data: await this.service.listCycles() };
  }

  @Post('cycles')
  @RequirePermissions('compensation.manage')
  async createCycle(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      code: string;
      title: string;
      cycleYear: number;
      currency?: string;
      totalBudget: number;
      effectiveDate: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createCycle(req.user!.userId, body),
    };
  }

  @Post('cycles/:cycleId/budget-pools')
  @RequirePermissions('compensation.manage')
  async upsertBudgetPool(
    @Param('cycleId') cycleId: string,
    @Body() body: { departmentName: string; allocatedBudget: number },
  ) {
    return {
      success: true,
      data: await this.service.upsertBudgetPool(cycleId, body),
    };
  }

  @Get('cycles/:cycleId/worksheet')
  @RequirePermissions('compensation.read')
  async worksheet(
    @Req() req: AuthenticatedRequest,
    @Param('cycleId') cycleId: string,
  ) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHrOrFinance = Boolean(
      perms['compensation.manage'] ||
        req.user!.role === 'HR_EXECUTIVE' ||
        req.user!.role === 'FINANCE_MANAGER',
    );

    return {
      success: true,
      data: await this.service.getWorksheet(
        cycleId,
        isHrOrFinance ? undefined : req.user!.userId,
      ),
    };
  }

  @Post('cycles/:cycleId/proposals')
  @RequirePermissions('compensation.read')
  async upsertProposal(
    @Req() req: AuthenticatedRequest,
    @Param('cycleId') cycleId: string,
    @Body()
    body: {
      employeeId: string;
      departmentName?: string;
      currentSalary: number;
      performanceRating?: string;
      proposedIncreasePct: number;
      proposedBonus?: number;
      justification?: string;
      submit?: boolean;
    },
  ) {
    return {
      success: true,
      data: await this.service.upsertProposal(cycleId, req.user!.userId, body),
    };
  }

  @Patch('proposals/:id/review')
  @RequirePermissions('compensation.manage')
  async reviewProposal(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED' | 'HR_REVIEWED'; hrComment?: string },
  ) {
    return {
      success: true,
      data: await this.service.reviewProposal(id, req.user!.userId, body),
    };
  }
}
