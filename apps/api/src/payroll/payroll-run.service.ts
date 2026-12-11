import { Injectable } from '@nestjs/common';
import {
  EmploymentStatus,
  PayrollAdjustmentStatus,
  PayrollAdjustmentType,
  PayrollApprovalAction,
  PayrollRunStatus,
  PayrollTaxStatus,
  PayslipPaymentStatus,
  SalaryComponentCategory,
  SalaryStructureStatus,
  SettlementStatus,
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
    private readonly loans: LoansService,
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
        legalEntityId: dto.legalEntityId ?? null,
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

  private toUtcMidnight(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private diffDaysInclusive(start: Date, end: Date): number {
    const s = this.toUtcMidnight(start).getTime();
    const e = this.toUtcMidnight(end).getTime();
    if (e < s) return 0;
    return Math.floor((e - s) / 86_400_000) + 1;
  }

  async calculateRun(runId: string) {
    const claimed = await this.prisma.payrollRun.updateMany({
      where: {
        id: runId,
        status: {
          in: [PayrollRunStatus.DRAFT, PayrollRunStatus.UNDER_REVIEW, PayrollRunStatus.FAILED],
        },
      },
      data: { status: PayrollRunStatus.CALCULATING, errorMessage: null },
    });

    if (claimed.count === 0) {
      const existing = await this.prisma.payrollRun.findUnique({ where: { id: runId } });
      if (!existing) {
        throw new AppError('Payroll run not found', 404);
      }
      throw new AppError(`Cannot calculate payroll run in ${existing.status} status`, 400);
    }

    const run = await this.prisma.payrollRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }

    try {
      await this.loans.generatePayrollDeductions(run.periodStart, run.periodEnd);

      const periodStartIso = run.periodStart.toISOString().slice(0, 10);
      const periodEndIso = run.periodEnd.toISOString().slice(0, 10);
      const cutoffIso = run.leaveCutoffDate.toISOString().slice(0, 10);

      const [
        config,
        taxSlabSet,
        integration,
        candidateStructures,
        profiles,
        pendingAdjustments,
        activeSettlements,
      ] = await Promise.all([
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
            status: { in: [SalaryStructureStatus.ACTIVE, SalaryStructureStatus.SUPERSEDED] },
            effectiveFrom: { lte: run.periodEnd },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: run.periodStart } }],
          },
          orderBy: [{ effectiveFrom: 'asc' }, { createdAt: 'asc' }],
          include: {
            user: {
              select: {
                id: true,
                name: true,
                isActive: true,
                legalEntityId: true,
                department: { select: { name: true } },
                designation: { select: { name: true } },
                profile: {
                  select: {
                    employeeCode: true,
                    employmentType: true,
                    employmentStatus: true,
                    joiningDate: true,
                    exitDate: true,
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
        this.prisma.finalSettlement.findMany({
          where: { status: { not: SettlementStatus.REVERSED } },
          select: { employeeId: true },
        }),
      ]);

      const settledUserIds = new Set(activeSettlements.map((s) => s.employeeId));
      const integrationMap = new Map(integration.employees.map((e) => [e.userId, e]));
      const profileMap = new Map(profiles.map((p) => [p.userId, p]));
      const adjustmentsByUser = new Map<string, typeof pendingAdjustments>();
      for (const adj of pendingAdjustments) {
        const list = adjustmentsByUser.get(adj.userId) ?? [];
        list.push(adj);
        adjustmentsByUser.set(adj.userId, list);
      }

      const structuresByUser = new Map<string, typeof candidateStructures>();
      for (const st of candidateStructures) {
        const list = structuresByUser.get(st.userId) ?? [];
        list.push(st);
        structuresByUser.set(st.userId, list);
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

      const exclusions: Array<{ userId: string; name: string; reason: string }> = [];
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

      const periodStartUtc = this.toUtcMidnight(run.periodStart);
      const periodEndUtc = this.toUtcMidnight(run.periodEnd);

      for (const [userId, userStructures] of structuresByUser.entries()) {
        const primaryStruct = userStructures[userStructures.length - 1];
        const u = primaryStruct.user;

        if (run.legalEntityId && u.legalEntityId !== run.legalEntityId) {
          exclusions.push({ userId, name: u.name, reason: 'Different legal entity' });
          continue;
        }

        if (settledUserIds.has(userId)) {
          exclusions.push({ userId, name: u.name, reason: 'Active Final Settlement (F&F) exists' });
          continue;
        }

        const exitDate = u.profile?.exitDate ? this.toUtcMidnight(u.profile.exitDate) : null;
        const empStatus = u.profile?.employmentStatus;
        const isExitedBeforePeriod =
          (!u.isActive ||
            empStatus === EmploymentStatus.TERMINATED ||
            empStatus === EmploymentStatus.RESIGNED) &&
          (!exitDate || exitDate < periodStartUtc);

        if (isExitedBeforePeriod) {
          exclusions.push({
            userId,
            name: u.name,
            reason: `Inactive or exited (${empStatus ?? 'INACTIVE'})`,
          });
          continue;
        }

        const integ = integrationMap.get(userId);
        if (!integ) {
          exclusions.push({ userId, name: u.name, reason: 'Missing attendance/leave integration summary' });
          continue;
        }

        const joiningDate = u.profile?.joiningDate
          ? this.toUtcMidnight(u.profile.joiningDate)
          : null;
        const empStart =
          joiningDate && joiningDate > periodStartUtc ? joiningDate : periodStartUtc;
        const empEnd = exitDate && exitDate < periodEndUtc ? exitDate : periodEndUtc;

        if (empEnd < empStart) {
          exclusions.push({ userId, name: u.name, reason: 'Zero payable days in period' });
          continue;
        }

        const payProfile = profileMap.get(userId);
        const userAdjustments = (adjustmentsByUser.get(userId) ?? []).map((adj) => ({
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

        // Build non-overlapping segments for mid-period salary revisions
        const segments = userStructures
          .map((st, idx) => {
            const stStart = this.toUtcMidnight(st.effectiveFrom);
            const nextSt = userStructures[idx + 1];
            const nextDayBefore = nextSt
              ? new Date(this.toUtcMidnight(nextSt.effectiveFrom).getTime() - 86_400_000)
              : null;
            const rawEnd = st.effectiveTo
              ? this.toUtcMidnight(st.effectiveTo)
              : nextDayBefore ?? empEnd;
            const segStart = stStart > empStart ? stStart : empStart;
            const segEnd = rawEnd < empEnd ? rawEnd : empEnd;
            return { struct: st, days: this.diffDaysInclusive(segStart, segEnd) };
          })
          .filter((seg) => seg.days > 0);

        if (segments.length === 0) {
          exclusions.push({ userId, name: u.name, reason: 'No active salary segment in period' });
          continue;
        }

        let mergedCalc: ReturnType<PayrollCalculatorService['calculate']> | null = null;

        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i];
          const isLastSegment = i === segments.length - 1;
          const segCalc = this.calculatorService.calculate({
            basicSalary: Number(seg.struct.basicSalary),
            components: seg.struct.items.map((item) => ({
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
            activeCalendarDaysInPeriod: seg.days,
            workingDaysInPeriod: integ.workingDaysInPeriod,
            hoursPerDay: integration.hoursPerDay,
            unpaidLeaveDays: isLastSegment ? integ.unpaidLeaveDays : 0,
            unexcusedAbsentDays: isLastSegment ? integ.unexcusedAbsentDays : 0,
            approvedOvertimeMinutes: isLastSegment ? integ.approvedOvertimeMinutes : 0,
            overtimeMultiplier: Number(config.overtimeMultiplierWeekday),
            unpaidLeaveBasis: config.unpaidLeaveBasis,
            employeeEpfRate: Number(config.employeeEpfRate),
            employerEpfRate: Number(config.employerEpfRate),
            employerEtfRate: Number(config.employerEtfRate),
            statutoryRounding: config.statutoryRounding,
            taxStatus: payProfile?.taxStatus ?? PayrollTaxStatus.RESIDENT_PRIMARY,
            taxSlabs,
            variableAdjustments: isLastSegment ? userAdjustments : [],
          });

          if (!mergedCalc) {
            mergedCalc = segCalc;
          } else {
            mergedCalc = {
              prorationFactor: Math.min(1, mergedCalc.prorationFactor + segCalc.prorationFactor),
              basicSalary: Math.round((mergedCalc.basicSalary + segCalc.basicSalary) * 100) / 100,
              totalAllowances:
                Math.round((mergedCalc.totalAllowances + segCalc.totalAllowances) * 100) / 100,
              overtimePay: Math.round((mergedCalc.overtimePay + segCalc.overtimePay) * 100) / 100,
              bonusPay: Math.round((mergedCalc.bonusPay + segCalc.bonusPay) * 100) / 100,
              grossEarnings:
                Math.round((mergedCalc.grossEarnings + segCalc.grossEarnings) * 100) / 100,
              epfEtfLiableBase:
                Math.round((mergedCalc.epfEtfLiableBase + segCalc.epfEtfLiableBase) * 100) / 100,
              taxableGross:
                Math.round((mergedCalc.taxableGross + segCalc.taxableGross) * 100) / 100,
              unpaidLeaveDeduction:
                Math.round(
                  (mergedCalc.unpaidLeaveDeduction + segCalc.unpaidLeaveDeduction) * 100,
                ) / 100,
              employeeEpf: Math.round((mergedCalc.employeeEpf + segCalc.employeeEpf) * 100) / 100,
              employerEpf: Math.round((mergedCalc.employerEpf + segCalc.employerEpf) * 100) / 100,
              employerEtf: Math.round((mergedCalc.employerEtf + segCalc.employerEtf) * 100) / 100,
              apitTax: Math.round((mergedCalc.apitTax + segCalc.apitTax) * 100) / 100,
              totalDeductions:
                Math.round((mergedCalc.totalDeductions + segCalc.totalDeductions) * 100) / 100,
              netSalary: Math.round((mergedCalc.netSalary + segCalc.netSalary) * 100) / 100,
              employerContributions:
                Math.round(
                  (mergedCalc.employerContributions + segCalc.employerContributions) * 100,
                ) / 100,
              lineItems: [...mergedCalc.lineItems, ...segCalc.lineItems],
            };
          }
        }

        const calc = mergedCalc!;
        totalGross = Math.round((totalGross + calc.grossEarnings) * 100) / 100;
        totalDeductions = Math.round((totalDeductions + calc.totalDeductions) * 100) / 100;
        totalNet = Math.round((totalNet + calc.netSalary) * 100) / 100;
        totalEmployerContributions =
          Math.round((totalEmployerContributions + calc.employerContributions) * 100) / 100;

        const empTag = u.profile?.employeeCode ?? userId.slice(0, 6).toUpperCase();
        payslipCreates.push({
          userId,
          payslipNumber: `${run.runCode}-${empTag}`,
          employeeCode: u.profile?.employeeCode ?? null,
          employeeName: u.name,
          designationName: u.designation?.name ?? null,
          departmentName: u.department?.name ?? null,
          branchName: u.profile?.workLocation ?? null,
          employmentType: u.profile?.employmentType ?? null,
          joiningDate: u.profile?.joiningDate ?? null,
          maskedBankAccount: payProfile?.accountNumberMasked ?? null,
          workingDays: integ.workingDaysInPeriod,
          paidLeaveDays: integ.paidLeaveDays,
          unpaidLeaveDays: integ.unpaidLeaveDays,
          absentDays: integ.unexcusedAbsentDays,
          approvedOvertimeMinutes: integ.approvedOvertimeMinutes,
          calc,
        });
      }

      const updated = await this.prisma.$transaction(
        async (tx) => {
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
              errorMessage: null,
              totalEmployees: payslipCreates.length,
              totalGross,
              totalDeductions,
              totalNet,
              totalEmployerContributions,
            },
            include: { payslips: true },
          });
        },
        { timeout: 120_000 },
      );

      return { ...updated, exclusions };
    } catch (err) {
      await this.prisma.payrollRun.update({
        where: { id: runId },
        data: {
          status: PayrollRunStatus.FAILED,
          errorMessage: err instanceof Error ? err.message : String(err),
        },
      });
      throw err;
    }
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
