import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  ExpenseClaimStatus,
  LifecycleEventType,
  SalaryStructureStatus,
  ServiceContinuityMode,
  SettlementComponentType,
  SettlementDirection,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProposedSettlementComponent, SettlementService } from './settlement.service';

@Injectable()
export class SettlementProvidersService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settlement: SettlementService,
  ) {}

  onModuleInit(): void {
    // 1. Leave Encashment Provider
    this.settlement.registerProvider({
      key: 'LEAVE_ENCASHMENT_PROVIDER',
      propose: async (exitCase) => this.proposeLeaveEncashment(exitCase),
    });

    // 2. Configurable Gratuity Provider (data-driven via GratuityRuleVersion)
    this.settlement.registerProvider({
      key: 'GRATUITY_PROVIDER',
      propose: async (exitCase) => this.proposeGratuity(exitCase),
    });

    // 3. Final Pro-Rata Salary Provider
    this.settlement.registerProvider({
      key: 'FINAL_SALARY_PROVIDER',
      propose: async (exitCase) => this.proposeFinalSalary(exitCase),
    });

    // 4. Approved Unpaid Reimbursements Provider
    this.settlement.registerProvider({
      key: 'REIMBURSEMENT_PROVIDER',
      propose: async (exitCase) => this.proposeReimbursements(exitCase),
    });
  }

  private async proposeLeaveEncashment(exitCase: {
    employeeId: string;
    legalEntityId: string;
    approvedLwd: Date;
  }): Promise<ProposedSettlementComponent[]> {
    const year = exitCase.approvedLwd.getFullYear();
    const policies = await this.prisma.leaveEncashmentPolicy.findMany({
      where: {
        isActive: true,
        encashOnExit: true,
        OR: [{ legalEntityId: exitCase.legalEntityId }, { legalEntityId: null }],
      },
    });
    if (policies.length === 0) return [];

    const salary = await this.prisma.employeeSalaryStructure.findFirst({
      where: { userId: exitCase.employeeId, status: SalaryStructureStatus.ACTIVE },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!salary) return [];

    const results: ProposedSettlementComponent[] = [];
    for (const pol of policies) {
      const bal = await this.prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: exitCase.employeeId,
            leaveTypeId: pol.leaveTypeId,
            year,
          },
        },
        include: { leaveType: true },
      });
      if (!bal) continue;

      const available =
        Number(bal.entitled) +
        Number(bal.carriedForward) +
        Number(bal.accrued) +
        Number(bal.adjusted) -
        Number(bal.used) -
        Number(bal.pending);

      if (available <= 0) continue;

      const dailyRate = Number(salary.basicSalary) / pol.dailyRateDivisor;
      const amount = Math.round(dailyRate * available * 100) / 100;

      results.push({
        componentType: SettlementComponentType.LEAVE_ENCASHMENT,
        direction: SettlementDirection.EARNING,
        description: `Leave Encashment (${bal.leaveType.name}: ${available} days)`,
        amount,
        providerKey: 'LEAVE_ENCASHMENT_PROVIDER',
        inputsJson: {
          leaveTypeId: pol.leaveTypeId,
          availableDays: available,
          basicSalary: Number(salary.basicSalary),
          divisor: pol.dailyRateDivisor,
        },
        breakdownJson: { formula: `(basicSalary / ${pol.dailyRateDivisor}) * ${available}` },
        legalBasis: 'Company Leave Encashment Policy on Separation',
      });
    }
    return results;
  }

  private async proposeGratuity(exitCase: {
    employeeId: string;
    legalEntityId: string;
    approvedLwd: Date;
  }): Promise<ProposedSettlementComponent[]> {
    const rule = await this.prisma.gratuityRuleVersion.findFirst({
      where: {
        isActive: true,
        OR: [{ legalEntityId: exitCase.legalEntityId }, { legalEntityId: null }],
        effectiveFrom: { lte: exitCase.approvedLwd },
      },
      orderBy: [{ version: 'desc' }],
    });
    if (!rule) return [];

    // Check employer headcount coverage threshold
    const headcount = await this.prisma.user.count({
      where: { legalEntityId: exitCase.legalEntityId, isActive: true },
    });
    if (headcount < rule.employerMinHeadcount) return [];

    const profile = await this.prisma.userProfile.findUnique({
      where: { userId: exitCase.employeeId },
      select: { joiningDate: true },
    });
    if (!profile?.joiningDate) return [];

    let serviceStart = profile.joiningDate;
    if (rule.respectContinuityFlag) {
      const resetTransfer = await this.prisma.lifecycleEvent.findFirst({
        where: {
          employeeId: exitCase.employeeId,
          eventType: LifecycleEventType.ENTITY_TRANSFER,
          serviceContinuity: ServiceContinuityMode.NEW_SERVICE,
        },
        orderBy: { effectiveDate: 'desc' },
      });
      if (resetTransfer) serviceStart = resetTransfer.effectiveDate;
    }

    const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
    const serviceYears = (exitCase.approvedLwd.getTime() - serviceStart.getTime()) / msPerYear;
    if (serviceYears < Number(rule.minServiceYears)) return [];

    const completedYears = Math.floor(serviceYears);
    const salary = await this.prisma.employeeSalaryStructure.findFirst({
      where: { userId: exitCase.employeeId, status: SalaryStructureStatus.ACTIVE },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!salary) return [];

    const amount =
      Math.round(
        completedYears * (Number(salary.basicSalary) / Number(rule.halfMonthDivisor)) * 100,
      ) / 100;

    return [
      {
        componentType: SettlementComponentType.GRATUITY,
        direction: SettlementDirection.EARNING,
        description: `Gratuity (${completedYears} completed years)`,
        amount,
        providerKey: 'GRATUITY_PROVIDER',
        ruleVersionRef: `${rule.name} v${rule.version}`,
        inputsJson: {
          serviceStart: serviceStart.toISOString().slice(0, 10),
          approvedLwd: exitCase.approvedLwd.toISOString().slice(0, 10),
          completedYears,
          lastBasicSalary: Number(salary.basicSalary),
          entityHeadcount: headcount,
        },
        breakdownJson: {
          formula: `${completedYears} * (${salary.basicSalary} / ${rule.halfMonthDivisor})`,
        },
        legalBasis: rule.legalBasis,
      },
    ];
  }

  private async proposeFinalSalary(exitCase: {
    employeeId: string;
    approvedLwd: Date;
  }): Promise<ProposedSettlementComponent[]> {
    const salary = await this.prisma.employeeSalaryStructure.findFirst({
      where: { userId: exitCase.employeeId, status: SalaryStructureStatus.ACTIVE },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!salary) return [];

    const lwd = exitCase.approvedLwd;
    const daysInMonth = new Date(lwd.getFullYear(), lwd.getMonth() + 1, 0).getDate();
    const workedDays = lwd.getDate();
    const amount = Math.round(((Number(salary.grossSalary) * workedDays) / daysInMonth) * 100) / 100;

    return [
      {
        componentType: SettlementComponentType.FINAL_SALARY,
        direction: SettlementDirection.EARNING,
        description: `Pro-rata Final Salary (${workedDays}/${daysInMonth} days)`,
        amount,
        providerKey: 'FINAL_SALARY_PROVIDER',
        inputsJson: {
          grossSalary: Number(salary.grossSalary),
          workedDays,
          daysInMonth,
        },
        legalBasis: 'Employment Contract Pro-rata Salary',
      },
    ];
  }

  private async proposeReimbursements(exitCase: {
    employeeId: string;
  }): Promise<ProposedSettlementComponent[]> {
    const claims = await this.prisma.expenseClaim.findMany({
      where: {
        employeeId: exitCase.employeeId,
        status: ExpenseClaimStatus.APPROVED,
      },
    });
    if (claims.length === 0) return [];
    const total = claims.reduce((s, c) => s + Number(c.totalAmount), 0);
    if (total <= 0) return [];

    return [
      {
        componentType: SettlementComponentType.REIMBURSEMENT,
        direction: SettlementDirection.EARNING,
        description: `Approved Unpaid Expense Claims (${claims.length})`,
        amount: Math.round(total * 100) / 100,
        providerKey: 'REIMBURSEMENT_PROVIDER',
        inputsJson: { claimIds: claims.map((c) => c.id) },
        legalBasis: 'Approved Expense Reimbursements',
      },
    ];
  }
}
