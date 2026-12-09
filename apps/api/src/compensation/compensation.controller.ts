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
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CompensationService } from './compensation.service';

@Controller('compensation')
@UseGuards(AuthGuard, RolesGuard)
export class CompensationController {
  constructor(private readonly service: CompensationService) {}

  @Get('me/total-rewards')
  async myTotalRewards(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.getMyTotalRewards(req.user!.userId),
    };
  }

  @Post('total-rewards')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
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
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
    UserRole.MANAGER,
  )
  async listCycles() {
    return { success: true, data: await this.service.listCycles() };
  }

  @Post('cycles')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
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
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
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
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
    UserRole.MANAGER,
  )
  async worksheet(
    @Req() req: AuthenticatedRequest,
    @Param('cycleId') cycleId: string,
  ) {
    const isHrOrFinance = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.HR_EXECUTIVE,
        UserRole.FINANCE_MANAGER,
      ] as string[]
    ).includes(req.user!.role);

    return {
      success: true,
      data: await this.service.getWorksheet(
        cycleId,
        isHrOrFinance ? undefined : req.user!.userId,
      ),
    };
  }

  @Post('cycles/:cycleId/proposals')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.MANAGER,
  )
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
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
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
