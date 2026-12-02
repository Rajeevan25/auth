import { Injectable } from '@nestjs/common';
import {
  PayrollFrequency,
  PayrollTaxStatus,
  SalaryComponentCategory,
  StatutoryRoundingMode,
  UnpaidLeaveBasis,
} from '@prisma/client';

export interface CalculatorComponentInput {
  componentId?: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  amount: number;
  isTaxable: boolean;
  isEpfEtfLiable: boolean;
  isProratedOnLeave: boolean;
}

export interface TaxSlabInput {
  minAmount: number;
  maxAmount: number | null;
  ratePercent: number;
  constantDeduction: number;
  sortOrder: number;
}

export interface PayrollCalculationInput {
  basicSalary: number;
  components: CalculatorComponentInput[];
  frequency: PayrollFrequency;
  totalCalendarDaysInPeriod: number;
  activeCalendarDaysInPeriod: number;
  workingDaysInPeriod: number;
  hoursPerDay: number;
  unpaidLeaveDays: number;
  unexcusedAbsentDays: number;
  approvedOvertimeMinutes: number;
  overtimeMultiplier: number;
  unpaidLeaveBasis: UnpaidLeaveBasis;
  employeeEpfRate: number;
  employerEpfRate: number;
  employerEtfRate: number;
  statutoryRounding: StatutoryRoundingMode;
  taxStatus: PayrollTaxStatus;
  taxSlabs: TaxSlabInput[];
  variableAdjustments: Array<{
    code: string;
    name: string;
    category: SalaryComponentCategory;
    amount: number;
    isTaxable: boolean;
    isEpfEtfLiable: boolean;
  }>;
}

export interface CalculatedLineItem {
  componentId?: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  amount: number;
  notes?: string;
}

export interface PayrollCalculationOutput {
  prorationFactor: number;
  basicSalary: number;
  totalAllowances: number;
  overtimePay: number;
  bonusPay: number;
  grossEarnings: number;
  epfEtfLiableBase: number;
  taxableGross: number;
  unpaidLeaveDeduction: number;
  employeeEpf: number;
  employerEpf: number;
  employerEtf: number;
  apitTax: number;
  totalDeductions: number;
  netSalary: number;
  employerContributions: number;
  lineItems: CalculatedLineItem[];
}

@Injectable()
export class PayrollCalculatorService {
  round(value: number, mode: StatutoryRoundingMode): number {
    if (!Number.isFinite(value)) return 0;
    if (mode === StatutoryRoundingMode.NEAREST_RUPEE) {
      return Math.round(value);
    }
    return Math.round(value * 100) / 100;
  }

  private getBasisDays(
    basis: UnpaidLeaveBasis,
    totalCalendarDays: number,
    workingDays: number,
  ): number {
    if (basis === UnpaidLeaveBasis.WORKING_DAYS) {
      return Math.max(1, workingDays);
    }
    if (basis === UnpaidLeaveBasis.FIXED_30_DAYS) {
      return 30;
    }
    return Math.max(1, totalCalendarDays);
  }

  computeApitTax(
    periodTaxableGross: number,
    frequency: PayrollFrequency,
    taxStatus: PayrollTaxStatus,
    slabs: TaxSlabInput[],
    rounding: StatutoryRoundingMode,
  ): number {
    if (taxStatus === PayrollTaxStatus.EXEMPT || periodTaxableGross <= 0 || slabs.length === 0) {
      return 0;
    }

    // Annualize to monthly equivalent for WEEKLY / BIWEEKLY frequencies
    let monthlyEquivalentGross = periodTaxableGross;
    if (frequency === PayrollFrequency.WEEKLY) {
      monthlyEquivalentGross = (periodTaxableGross * 52) / 12;
    } else if (frequency === PayrollFrequency.BIWEEKLY) {
      monthlyEquivalentGross = (periodTaxableGross * 26) / 12;
    }

    const sorted = [...slabs].sort((a, b) => a.sortOrder - b.sortOrder);
    const matched =
      sorted.find(
        (s) =>
          monthlyEquivalentGross >= s.minAmount &&
          (s.maxAmount === null || monthlyEquivalentGross <= s.maxAmount),
      ) ?? sorted[sorted.length - 1];

    const monthlyTax = Math.max(
      0,
      monthlyEquivalentGross * (matched.ratePercent / 100) - matched.constantDeduction,
    );

    if (frequency === PayrollFrequency.WEEKLY) {
      return this.round((monthlyTax * 12) / 52, rounding);
    }
    if (frequency === PayrollFrequency.BIWEEKLY) {
      return this.round((monthlyTax * 12) / 26, rounding);
    }
    return this.round(monthlyTax, rounding);
  }

  calculate(input: PayrollCalculationInput): PayrollCalculationOutput {
    const mode = input.statutoryRounding;
    const totalCal = Math.max(1, input.totalCalendarDaysInPeriod);
    const activeCal = Math.min(totalCal, Math.max(0, input.activeCalendarDaysInPeriod));
    const prorationFactor = activeCal / totalCal;

    const lineItems: CalculatedLineItem[] = [];

    // 1. Prorate Basic Salary
    const proratedBasic = this.round(input.basicSalary * prorationFactor, mode);
    lineItems.push({
      code: 'BASIC',
      name: 'Basic Salary',
      category: SalaryComponentCategory.EARNING,
      amount: proratedBasic,
      notes: prorationFactor < 1 ? `Prorated (${activeCal}/${totalCal} days)` : undefined,
    });

    // 2. Prorate Fixed/Recurring Allowances & Deductions
    let totalAllowances = 0;
    let epfLiableFixedEarnings = proratedBasic;
    let taxableEarnings = proratedBasic;
    let proratableBaseForUnpaidLeave = proratedBasic;
    const recurringDeductions: CalculatedLineItem[] = [];

    for (const comp of input.components) {
      if (comp.category === SalaryComponentCategory.EARNING) {
        const amount = this.round(comp.amount * prorationFactor, mode);
        totalAllowances += amount;
        if (comp.isEpfEtfLiable) epfLiableFixedEarnings += amount;
        if (comp.isTaxable) taxableEarnings += amount;
        if (comp.isProratedOnLeave) proratableBaseForUnpaidLeave += amount;

        lineItems.push({
          componentId: comp.componentId,
          code: comp.code,
          name: comp.name,
          category: SalaryComponentCategory.EARNING,
          amount,
        });
      } else if (comp.category === SalaryComponentCategory.DEDUCTION) {
        const amount = this.round(comp.amount, mode);
        recurringDeductions.push({
          componentId: comp.componentId,
          code: comp.code,
          name: comp.name,
          category: SalaryComponentCategory.DEDUCTION,
          amount,
        });
      }
    }

    // 3. Overtime Pay
    let overtimePay = 0;
    if (input.approvedOvertimeMinutes > 0 && input.workingDaysInPeriod > 0 && input.hoursPerDay > 0) {
      const hourlyRate = input.basicSalary / (input.workingDaysInPeriod * input.hoursPerDay);
      overtimePay = this.round(
        (input.approvedOvertimeMinutes / 60) * hourlyRate * input.overtimeMultiplier,
        mode,
      );
      if (overtimePay > 0) {
        taxableEarnings += overtimePay;
        lineItems.push({
          code: 'OVERTIME',
          name: 'Overtime',
          category: SalaryComponentCategory.EARNING,
          amount: overtimePay,
          notes: `${(input.approvedOvertimeMinutes / 60).toFixed(2)} hrs @ ${input.overtimeMultiplier}x`,
        });
      }
    }

    // 4. Variable Adjustments (Bonuses, Reimbursements, Advances, Other Deductions)
    let bonusPay = 0;
    const variableDeductions: CalculatedLineItem[] = [];

    for (const adj of input.variableAdjustments) {
      const amount = this.round(adj.amount, mode);
      if (amount <= 0) continue;

      if (adj.category === SalaryComponentCategory.EARNING) {
        bonusPay += amount;
        if (adj.isEpfEtfLiable) epfLiableFixedEarnings += amount;
        if (adj.isTaxable) taxableEarnings += amount;
        lineItems.push({
          code: adj.code,
          name: adj.name,
          category: SalaryComponentCategory.EARNING,
          amount,
        });
      } else if (adj.category === SalaryComponentCategory.DEDUCTION) {
        variableDeductions.push({
          code: adj.code,
          name: adj.name,
          category: SalaryComponentCategory.DEDUCTION,
          amount,
        });
      }
    }

    const grossEarnings = this.round(proratedBasic + totalAllowances + overtimePay + bonusPay, mode);

    // 5. Unpaid Leave & Unexcused Absence Deduction
    const totalDeductibleDays = Math.max(0, input.unpaidLeaveDays) + Math.max(0, input.unexcusedAbsentDays);
    let unpaidLeaveDeduction = 0;
    if (totalDeductibleDays > 0) {
      const basisDays = this.getBasisDays(
        input.unpaidLeaveBasis,
        input.totalCalendarDaysInPeriod,
        input.workingDaysInPeriod,
      );
      const dailyRate = proratableBaseForUnpaidLeave / basisDays;
      unpaidLeaveDeduction = this.round(
        Math.min(proratableBaseForUnpaidLeave, dailyRate * totalDeductibleDays),
        mode,
      );
    }

    // 6. Sri Lanka EPF (8% / 12%) & ETF (3%) on EPF-Liable Base after Unpaid Leave
    const epfEtfLiableBase = this.round(Math.max(0, epfLiableFixedEarnings - unpaidLeaveDeduction), mode);
    const employeeEpf = this.round(epfEtfLiableBase * (input.employeeEpfRate / 100), mode);
    const employerEpf = this.round(epfEtfLiableBase * (input.employerEpfRate / 100), mode);
    const employerEtf = this.round(epfEtfLiableBase * (input.employerEtfRate / 100), mode);
    const employerContributions = this.round(employerEpf + employerEtf, mode);

    if (employeeEpf > 0) {
      lineItems.push({
        code: 'EPF_EMP',
        name: `Employee EPF (${input.employeeEpfRate}%)`,
        category: SalaryComponentCategory.DEDUCTION,
        amount: employeeEpf,
      });
    }

    // 7. Sri Lanka APIT / PAYE on Taxable Gross after Unpaid Leave
    const taxableGross = this.round(Math.max(0, taxableEarnings - unpaidLeaveDeduction), mode);
    const apitTax = this.computeApitTax(
      taxableGross,
      input.frequency,
      input.taxStatus,
      input.taxSlabs,
      mode,
    );

    if (apitTax > 0) {
      lineItems.push({
        code: 'APIT',
        name: 'APIT / PAYE Income Tax',
        category: SalaryComponentCategory.DEDUCTION,
        amount: apitTax,
      });
    }

    if (unpaidLeaveDeduction > 0) {
      lineItems.push({
        code: 'UNPAID_LEAVE',
        name: 'Unpaid Leave / Absence Deduction',
        category: SalaryComponentCategory.DEDUCTION,
        amount: unpaidLeaveDeduction,
        notes: `${totalDeductibleDays} day(s)`,
      });
    }

    // 8. Post-tax Deductions
    let otherDeductionsTotal = 0;
    for (const d of [...recurringDeductions, ...variableDeductions]) {
      otherDeductionsTotal += d.amount;
      lineItems.push(d);
    }

    if (employerEpf > 0) {
      lineItems.push({
        code: 'EPF_EMPR',
        name: `Employer EPF (${input.employerEpfRate}%)`,
        category: SalaryComponentCategory.EMPLOYER_CONTRIBUTION,
        amount: employerEpf,
      });
    }
    if (employerEtf > 0) {
      lineItems.push({
        code: 'ETF_EMPR',
        name: `Employer ETF (${input.employerEtfRate}%)`,
        category: SalaryComponentCategory.EMPLOYER_CONTRIBUTION,
        amount: employerEtf,
      });
    }

    const totalDeductions = this.round(
      employeeEpf + apitTax + unpaidLeaveDeduction + otherDeductionsTotal,
      mode,
    );
    const netSalary = this.round(Math.max(0, grossEarnings - totalDeductions), mode);

    return {
      prorationFactor,
      basicSalary: proratedBasic,
      totalAllowances: this.round(totalAllowances, mode),
      overtimePay,
      bonusPay: this.round(bonusPay, mode),
      grossEarnings,
      epfEtfLiableBase,
      taxableGross,
      unpaidLeaveDeduction,
      employeeEpf,
      employerEpf,
      employerEtf,
      apitTax,
      totalDeductions,
      netSalary,
      employerContributions,
      lineItems,
    };
  }
}
