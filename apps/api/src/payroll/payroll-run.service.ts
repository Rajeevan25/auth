import { Injectable, Optional } from '@nestjs/common';
import {
  PayrollAdjustmentStatus,
  PayrollAdjustmentType,
  PayrollApprovalAction,
  PayrollRunStatus,
  PayrollTaxStatus,
  PayslipPaymentStatus,
  SalaryComponentCategory,
  SalaryStructureStatus,
  TaxTableType,
} from '@prisma/client';
import { LoansService } from '../loans/loans.service';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import { CreatePayrollRunDto } from './dto/payroll.dto';
import { PayrollCalculatorService } from './payroll-calculator.service';
import { PayrollConfigService } from './payroll-config.service';
import { PayrollIntegrationService } from './payroll-integration.service';

@Injectable()
export class PayrollRunService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: PayrollConfigService,
    private readonly integrationService: PayrollIntegrationService,
    private readonly calculatorService: PayrollCalculatorService,
    @Optional() private readonly loans?: LoansService,
  ) {}

  async listRuns(filters?: { status?: PayrollRunStatus }) {
    return this.prisma.payrollRun.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      orderBy: [{ periodStart: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getRunById(runId: string) {
    const run = await this.prisma.payrollRun.findUnique({
      where: { id: runId },
      include: {
        payslips: {
          orderBy: { employeeName: 'asc' },
          include: { lineItems: true },
        },
        approvalLogs: {
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { id: true, name: true, role: true } } },
        },
      },
    });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }
    return run;
  }

  async createRun(actorId: string, dto: CreatePayrollRunDto) {
    const periodStart = new Date(`${dto.periodStart}T00:00:00.000Z`);
    const periodEnd = new Date(`${dto.periodEnd}T00:00:00.000Z`);
    if (periodEnd < periodStart) {
      throw new AppError('periodEnd must be on or after periodStart', 400);
    }

    const prefix = `PR-${dto.periodStart.slice(0, 7)}-${dto.frequency[0]}`;
    const existingCount = await this.prisma.payrollRun.count({
      where: { runCode: { startsWith: prefix } },
    });
    const runCode = `${prefix}-${String(existingCount + 1).padStart(2, '0')}`;

    return this.prisma.payrollRun.create({
      data: {
        runCode,
        frequency: dto.frequency,
        periodStart,
        periodEnd,
        leaveCutoffDate: new Date(`${dto.leaveCutoffDate}T00:00:00.000Z`),
        paymentDate: new Date(`${dto.paymentDate}T00:00:00.000Z`),
        status: PayrollRunStatus.DRAFT,
        notes: dto.notes ?? null,
        createdById: actorId,
      },
    });
  }

  async calculateRun(runId: string) {
    const run = await this.prisma.payrollRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }
    if (
      run.status !== PayrollRunStatus.DRAFT &&
      run.status !== PayrollRunStatus.UNDER_REVIEW
    ) {
      throw new AppError(`Cannot calculate payroll run in ${run.status} status`, 400);
    }

    await this.prisma.payrollRun.update({
      where: { id: runId },
      data: { status: PayrollRunStatus.CALCULATING },
    });

    const periodStartIso = run.periodStart.toISOString().slice(0, 10);
    const periodEndIso = run.periodEnd.toISOString().slice(0, 10);
    const cutoffIso = run.leaveCutoffDate.toISOString().slice(0, 10);

    const [config, taxSlabSet, integration, activeStructures, profiles, pendingAdjustments] =
      await Promise.all([
        this.configService.getConfig(),
        this.prisma.taxSlabSet.findFirst({
          where: { taxTableType: TaxTableType.PRIMARY_MONTHLY, isActive: true },
          include: { slabs: { orderBy: { sortOrder: 'asc' } } },
          orderBy: { effectiveFrom: 'desc' },
        }),
        this.integrationService.getPeriodIntegrationSummaries({
          periodStart: periodStartIso,
          periodEnd: periodEndIso,
          leaveCutoffDate: cutoffIso,
        }),
        this.prisma.employeeSalaryStructure.findMany({
          where: {
            status: SalaryStructureStatus.ACTIVE,
            effectiveFrom: { lte: run.periodEnd },
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                department: { select: { name: true } },
                designation: { select: { name: true } },
                profile: {
                  select: {
                    employeeCode: true,
                    employmentType: true,
                    joiningDate: true,
                    workLocation: true,
                  },
                },
              },
            },
            items: { include: { component: true } },
          },
        }),
        this.prisma.employeePayrollProfile.findMany(),
        this.prisma.payrollAdjustment.findMany({
          where: {
            status: PayrollAdjustmentStatus.PENDING,
            targetPeriodStart: { lte: run.periodEnd },
          },
        }),
      ]);

    const integrationMap = new Map(integration.employees.map((e) => [e.userId, e]));
    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const adjustmentsByUser = new Map<string, typeof pendingAdjustments>();
    for (const adj of pendingAdjustments) {
      const list = adjustmentsByUser.get(adj.userId) ?? [];
      list.push(adj);
      adjustmentsByUser.set(adj.userId, list);
    }

    const taxSlabs = (taxSlabSet?.slabs ?? []).map((s) => ({
      minAmount: Number(s.minAmount),
      maxAmount: s.maxAmount !== null ? Number(s.maxAmount) : null,
      ratePercent: Number(s.ratePercent),
      constantDeduction: Number(s.constantDeduction),
      sortOrder: s.sortOrder,
    }));

    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalEmployerContributions = 0;

    const payslipCreates: Array<{
      userId: string;
      payslipNumber: string;
      employeeCode: string | null;
      employeeName: string;
      designationName: string | null;
      departmentName: string | null;
      branchName: string | null;
      employmentType: any;
      joiningDate: Date | null;
      maskedBankAccount: string | null;
      workingDays: number;
      paidLeaveDays: number;
      unpaidLeaveDays: number;
      absentDays: number;
      approvedOvertimeMinutes: number;
      calc: ReturnType<PayrollCalculatorService['calculate']>;
    }> = [];

    for (const struct of activeStructures) {
      const integ = integrationMap.get(struct.userId);
      if (!integ) continue;

      const payProfile = profileMap.get(struct.userId);
      const joiningDate = struct.user.profile?.joiningDate ?? null;

      let activeCalendarDays = integ.totalCalendarDaysInPeriod;
      if (joiningDate && joiningDate > run.periodStart && joiningDate <= run.periodEnd) {
        const diffMs = run.periodEnd.getTime() - joiningDate.getTime();
        activeCalendarDays = Math.floor(diffMs / 86_400_000) + 1;
      }

      const userAdjustments = (adjustmentsByUser.get(struct.userId) ?? []).map((adj) => ({
        code: adj.type,
        name: adj.description,
        category:
          adj.type === PayrollAdjustmentType.BONUS ||
          adj.type === PayrollAdjustmentType.REIMBURSEMENT
            ? SalaryComponentCategory.EARNING
            : SalaryComponentCategory.DEDUCTION,
        amount: Number(adj.amount),
        isTaxable: adj.isTaxable,
        isEpfEtfLiable: adj.isEpfEtfLiable,
      }));

      const calc = this.calculatorService.calculate({
        basicSalary: Number(struct.basicSalary),
        components: struct.items.map((item) => ({
          componentId: item.componentId,
          code: item.component.code,
          name: item.component.name,
          category: item.component.category,
          amount: Number(item.amount),
          isTaxable: item.component.isTaxable,
          isEpfEtfLiable: item.component.isEpfEtfLiable,
          isProratedOnLeave: item.component.isProratedOnLeave,
        })),
        frequency: run.frequency,
        totalCalendarDaysInPeriod: integ.totalCalendarDaysInPeriod,
        activeCalendarDaysInPeriod: activeCalendarDays,
        workingDaysInPeriod: integ.workingDaysInPeriod,
        hoursPerDay: integration.hoursPerDay,
        unpaidLeaveDays: integ.unpaidLeaveDays,
        unexcusedAbsentDays: integ.unexcusedAbsentDays,
        approvedOvertimeMinutes: integ.approvedOvertimeMinutes,
        overtimeMultiplier: Number(config.overtimeMultiplierWeekday),
        unpaidLeaveBasis: config.unpaidLeaveBasis,
        employeeEpfRate: Number(config.employeeEpfRate),
        employerEpfRate: Number(config.employerEpfRate),
        employerEtfRate: Number(config.employerEtfRate),
        statutoryRounding: config.statutoryRounding,
        taxStatus: payProfile?.taxStatus ?? PayrollTaxStatus.RESIDENT_PRIMARY,
        taxSlabs,
        variableAdjustments: userAdjustments,
      });

      totalGross += calc.grossEarnings;
      totalDeductions += calc.totalDeductions;
      totalNet += calc.netSalary;
      totalEmployerContributions += calc.employerContributions;

      const empTag = struct.user.profile?.employeeCode ?? struct.userId.slice(0, 6).toUpperCase();
      payslipCreates.push({
        userId: struct.userId,
        payslipNumber: `${run.runCode}-${empTag}`,
        employeeCode: struct.user.profile?.employeeCode ?? null,
        employeeName: struct.user.name,
        designationName: struct.user.designation?.name ?? null,
        departmentName: struct.user.department?.name ?? null,
        branchName: struct.user.profile?.workLocation ?? null,
        employmentType: struct.user.profile?.employmentType ?? null,
        joiningDate,
        maskedBankAccount: payProfile?.accountNumberMasked ?? null,
        workingDays: integ.workingDaysInPeriod,
        paidLeaveDays: integ.paidLeaveDays,
        unpaidLeaveDays: integ.unpaidLeaveDays,
        absentDays: integ.unexcusedAbsentDays,
        approvedOvertimeMinutes: integ.approvedOvertimeMinutes,
        calc,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.payslip.deleteMany({ where: { payrollRunId: runId } });

      for (const p of payslipCreates) {
        await tx.payslip.create({
          data: {
            payrollRunId: runId,
            userId: p.userId,
            payslipNumber: p.payslipNumber,
            employeeCode: p.employeeCode,
            employeeName: p.employeeName,
            designationName: p.designationName,
            departmentName: p.departmentName,
            branchName: p.branchName,
            employmentType: p.employmentType,
            joiningDate: p.joiningDate,
            maskedBankAccount: p.maskedBankAccount,
            workingDays: p.workingDays,
            paidLeaveDays: p.paidLeaveDays,
            unpaidLeaveDays: p.unpaidLeaveDays,
            absentDays: p.absentDays,
            approvedOvertimeMinutes: p.approvedOvertimeMinutes,
            basicSalary: p.calc.basicSalary,
            totalAllowances: p.calc.totalAllowances,
            overtimePay: p.calc.overtimePay,
            bonusPay: p.calc.bonusPay,
            grossEarnings: p.calc.grossEarnings,
            totalDeductions: p.calc.totalDeductions,
            netSalary: p.calc.netSalary,
            employerContributions: p.calc.employerContributions,
            lineItems: {
              create: p.calc.lineItems.map((li) => ({
                componentId: li.componentId ?? null,
                code: li.code,
                name: li.name,
                category: li.category,
                amount: li.amount,
                notes: li.notes ?? null,
              })),
            },
          },
        });
      }

      return tx.payrollRun.update({
        where: { id: runId },
        data: {
          status: PayrollRunStatus.UNDER_REVIEW,
          totalEmployees: payslipCreates.length,
          totalGross,
          totalDeductions,
          totalNet,
          totalEmployerContributions,
        },
        include: { payslips: true },
      });
    });
  }

  async submitForApproval(runId: string, actorId: string, comment?: string) {
    const run = await this.requireRunInStatus(runId, [PayrollRunStatus.UNDER_REVIEW]);
    if (run.totalEmployees === 0) {
      throw new AppError('Cannot submit an empty payroll run with 0 employees', 400);
    }

    return this.transitionRun(
      runId,
      PayrollRunStatus.PENDING_APPROVAL,
      actorId,
      PayrollApprovalAction.SUBMITTED_FOR_APPROVAL,
      comment,
      { reviewedById: actorId, reviewedAt: new Date() },
    );
  }

  async returnRun(runId: string, actorId: string, comment?: string) {
    await this.requireRunInStatus(runId, [PayrollRunStatus.PENDING_APPROVAL]);
    return this.transitionRun(
      runId,
      PayrollRunStatus.UNDER_REVIEW,
      actorId,
      PayrollApprovalAction.RETURNED,
      comment,
    );
  }

  async approveRun(runId: string, actorId: string, comment?: string) {
    const run = await this.requireRunInStatus(runId, [PayrollRunStatus.PENDING_APPROVAL]);
    const config = await this.configService.getConfig();

    if (config.enforceSegregationOfDuties && run.createdById === actorId) {
      throw new AppError(
        'Segregation of Duties violation: the creator of a payroll run cannot approve it',
        403,
      );
    }

    return this.transitionRun(
      runId,
      PayrollRunStatus.APPROVED,
      actorId,
      PayrollApprovalAction.APPROVED,
      comment,
      { approvedById: actorId, approvedAt: new Date() },
    );
  }

  async initiatePayment(runId: string, actorId: string, comment?: string) {
    const run = await this.requireRunInStatus(runId, [PayrollRunStatus.APPROVED]);
    const config = await this.configService.getConfig();

    if (config.enforceSegregationOfDuties && run.approvedById === actorId) {
      throw new AppError(
        'Segregation of Duties violation: the approver of a payroll run cannot execute its payments',
        403,
      );
    }

    return this.transitionRun(
      runId,
      PayrollRunStatus.PAYMENT_PROCESSING,
      actorId,
      PayrollApprovalAction.PAYMENT_INITIATED,
      comment,
    );
  }

  async markPaid(runId: string, actorId: string, comment?: string) {
    const run = await this.requireRunInStatus(runId, [
      PayrollRunStatus.APPROVED,
      PayrollRunStatus.PAYMENT_PROCESSING,
    ]);
    const config = await this.configService.getConfig();

    if (config.enforceSegregationOfDuties && run.approvedById === actorId) {
      throw new AppError(
        'Segregation of Duties violation: the approver of a payroll run cannot mark it paid',
        403,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.payslip.updateMany({
        where: { payrollRunId: runId },
        data: { paymentStatus: PayslipPaymentStatus.PAID },
      });

      const updated = await tx.payrollRun.update({
        where: { id: runId },
        data: {
          status: PayrollRunStatus.PAID,
          paidById: actorId,
          paidAt: new Date(),
        },
      });

      await tx.payrollApprovalLog.create({
        data: {
          payrollRunId: runId,
          actorId,
          action: PayrollApprovalAction.MARKED_PAID,
          comment: comment ?? null,
        },
      });

      return updated;
    });
  }

  async finalizeRun(runId: string, actorId: string, comment?: string) {
    const run = await this.requireRunInStatus(runId, [PayrollRunStatus.PAID]);

    const finalized = await this.prisma.$transaction(async (tx) => {
      await tx.payrollAdjustment.updateMany({
        where: {
          status: PayrollAdjustmentStatus.PENDING,
          targetPeriodStart: { lte: run.periodEnd },
        },
        data: {
          status: PayrollAdjustmentStatus.APPLIED,
          payrollRunId: runId,
        },
      });

      await tx.payslip.updateMany({
        where: { payrollRunId: runId, isPublished: false },
        data: { isPublished: true, publishedAt: new Date() },
      });

      const updated = await tx.payrollRun.update({
        where: { id: runId },
        data: {
          status: PayrollRunStatus.FINALIZED,
          finalizedById: actorId,
          finalizedAt: new Date(),
        },
      });

      await tx.payrollApprovalLog.create({
        data: {
          payrollRunId: runId,
          actorId,
          action: PayrollApprovalAction.FINALIZED,
          comment: comment ?? null,
        },
      });

      return updated;
    });

    // Post loan recovery ledger entries only after payroll finalization
    if (this.loans && this.prisma.payrollAdjustment?.findMany) {
      const loanAdjustments = await this.prisma.payrollAdjustment.findMany({
        where: {
          payrollRunId: runId,
          status: PayrollAdjustmentStatus.APPLIED,
          sourceType: 'LOAN_SCHEDULE_LINE',
        },
      });
      for (const adj of loanAdjustments) {
        if (adj.sourceId) {
          await this.loans.recordPayrollRecovery(adj.sourceId, Number(adj.amount), runId);
        }
      }
    }

    return finalized;
  }

  async cancelRun(runId: string, actorId: string, comment?: string) {
    await this.requireRunInStatus(runId, [
      PayrollRunStatus.DRAFT,
      PayrollRunStatus.UNDER_REVIEW,
      PayrollRunStatus.PENDING_APPROVAL,
    ]);

    return this.transitionRun(
      runId,
      PayrollRunStatus.CANCELLED,
      actorId,
      PayrollApprovalAction.CANCELLED,
      comment,
    );
  }

  private async requireRunInStatus(runId: string, allowed: PayrollRunStatus[]) {
    const run = await this.prisma.payrollRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }
    if (!allowed.includes(run.status)) {
      throw new AppError(
        `Invalid payroll run transition from ${run.status}. Expected: ${allowed.join(', ')}`,
        400,
      );
    }
    return run;
  }

  private async transitionRun(
    runId: string,
    nextStatus: PayrollRunStatus,
    actorId: string,
    action: PayrollApprovalAction,
    comment?: string,
    extraData?: Record<string, unknown>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payrollRun.update({
        where: { id: runId },
        data: { status: nextStatus, ...extraData },
      });

      await tx.payrollApprovalLog.create({
        data: {
          payrollRunId: runId,
          actorId,
          action,
          comment: comment ?? null,
        },
      });

      return updated;
    });
  }
}
