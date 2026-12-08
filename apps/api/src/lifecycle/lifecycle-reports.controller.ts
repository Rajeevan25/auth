import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  AssetStatus,
  LoanAccountStatus,
  OnboardingCaseStatus,
  ProbationStatus,
  UserRole,
} from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('lifecycle/reports')
@UseGuards(AuthGuard, RolesGuard)
export class LifecycleReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
  )
  async summary() {
    const [
      onboardingTotal,
      onboardingCompleted,
      probationActive,
      probationConfirmed,
      promotionsCount,
      transfersCount,
      exitCasesTotal,
      settlementsAggregate,
      assetsTotal,
      assetsAssigned,
      loansActive,
      loansOutstanding,
      benefitEnrolments,
      rostersPublished,
    ] = await Promise.all([
      this.prisma.onboardingCase.count(),
      this.prisma.onboardingCase.count({ where: { status: OnboardingCaseStatus.COMPLETED } }),
      this.prisma.probationRecord.count({ where: { status: ProbationStatus.ACTIVE } }),
      this.prisma.probationRecord.count({ where: { status: ProbationStatus.CONFIRMED } }),
      this.prisma.lifecycleEvent.count({ where: { eventType: 'PROMOTION' } }),
      this.prisma.lifecycleEvent.count({
        where: { eventType: { in: ['DEPARTMENT_TRANSFER', 'BRANCH_TRANSFER', 'ENTITY_TRANSFER'] } },
      }),
      this.prisma.exitCase.count(),
      this.prisma.finalSettlement.aggregate({ _sum: { netPayable: true } }),
      this.prisma.asset.count(),
      this.prisma.asset.count({ where: { status: AssetStatus.ASSIGNED } }),
      this.prisma.loanAccount.count({ where: { status: LoanAccountStatus.ACTIVE } }),
      this.prisma.loanAccount.aggregate({
        where: { status: LoanAccountStatus.ACTIVE },
        _sum: { outstandingBalance: true },
      }),
      this.prisma.benefitEnrolment.count({ where: { status: 'ACTIVE' } }),
      this.prisma.roster.count({ where: { status: 'PUBLISHED' } }),
    ]);

    return {
      success: true,
      data: {
        onboarding: { total: onboardingTotal, completed: onboardingCompleted },
        probation: { active: probationActive, confirmed: probationConfirmed },
        mobility: { promotions: promotionsCount, transfers: transfersCount },
        offboarding: {
          exitCases: exitCasesTotal,
          totalSettlementNet: Number(settlementsAggregate._sum.netPayable ?? 0),
        },
        assets: { total: assetsTotal, assigned: assetsAssigned },
        loans: {
          activeAccounts: loansActive,
          totalOutstanding: Number(loansOutstanding._sum.outstandingBalance ?? 0),
        },
        benefits: { activeEnrolments: benefitEnrolments },
        rostering: { publishedRosters: rostersPublished },
      },
    };
  }
}
