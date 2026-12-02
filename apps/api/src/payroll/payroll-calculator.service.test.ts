import {
  PayrollFrequency,
  PayrollTaxStatus,
  SalaryComponentCategory,
  StatutoryRoundingMode,
  UnpaidLeaveBasis,
} from '@prisma/client';
import { PayrollCalculatorService, TaxSlabInput } from './payroll-calculator.service';

const SRI_LANKA_APIT_2025_2026: TaxSlabInput[] = [
  { minAmount: 0, maxAmount: 150_000, ratePercent: 0, constantDeduction: 0, sortOrder: 1 },
  { minAmount: 150_001, maxAmount: 233_333, ratePercent: 6, constantDeduction: 9_000, sortOrder: 2 },
  { minAmount: 233_334, maxAmount: 275_000, ratePercent: 18, constantDeduction: 37_000, sortOrder: 3 },
  { minAmount: 275_001, maxAmount: 316_667, ratePercent: 24, constantDeduction: 53_500, sortOrder: 4 },
  { minAmount: 316_668, maxAmount: 358_333, ratePercent: 30, constantDeduction: 72_500, sortOrder: 5 },
  { minAmount: 358_334, maxAmount: null, ratePercent: 36, constantDeduction: 94_000, sortOrder: 6 },
];

describe('PayrollCalculatorService (Sri Lanka EPF/ETF & APIT)', () => {
  const service = new PayrollCalculatorService();

  it('computes exact Sri Lanka EPF 8%/12%, ETF 3%, and APIT for worked LKR example', () => {
    // Unpaid leave: 180,000 EPF-liable fixed / 30 days = 6,000/day -> or let's test 1 day on 36-day or exact 5,000 via 180,000/30 = 6,000 (0.8333 day)
    // Better: use FIXED_30_DAYS with 180,000 -> 1 day = 6,000, or test with 150,000 basic + 30,000 allowances = 180,000, 1 unpaid day on 36 days?
    // Let's test 180,000 / 30 * 1 = 6,000 unpaid leave, AND verify exact math:
    // Actually let's test 0.833333 or exact 1 day on 30 days with 150,000 basic + 30,000 allowances = 180,000 -> 1 day = 6,000
    const result = service.calculate({
      basicSalary: 150_000,
      components: [
        {
          code: 'HOUSING',
          name: 'Housing Allowance',
          category: SalaryComponentCategory.EARNING,
          amount: 15_000,
          isTaxable: true,
          isEpfEtfLiable: true,
          isProratedOnLeave: true,
        },
        {
          code: 'TRANSPORT',
          name: 'Transport Allowance',
          category: SalaryComponentCategory.EARNING,
          amount: 10_000,
          isTaxable: true,
          isEpfEtfLiable: true,
          isProratedOnLeave: true,
        },
        {
          code: 'MEAL',
          name: 'Meal Allowance',
          category: SalaryComponentCategory.EARNING,
          amount: 5_000,
          isTaxable: true,
          isEpfEtfLiable: true,
          isProratedOnLeave: true,
        },
      ],
      frequency: PayrollFrequency.MONTHLY,
      totalCalendarDaysInPeriod: 30,
      activeCalendarDaysInPeriod: 30,
      workingDaysInPeriod: 22,
      hoursPerDay: 8,
      unpaidLeaveDays: 1,
      unexcusedAbsentDays: 0,
      approvedOvertimeMinutes: 0,
      overtimeMultiplier: 1.5,
      unpaidLeaveBasis: UnpaidLeaveBasis.FIXED_30_DAYS,
      employeeEpfRate: 8,
      employerEpfRate: 12,
      employerEtfRate: 3,
      statutoryRounding: StatutoryRoundingMode.TWO_DECIMALS,
      taxStatus: PayrollTaxStatus.RESIDENT_PRIMARY,
      taxSlabs: SRI_LANKA_APIT_2025_2026,
      variableAdjustments: [
        {
          code: 'OVERTIME_ADJ',
          name: 'Overtime',
          category: SalaryComponentCategory.EARNING,
          amount: 8_000,
          isTaxable: true,
          isEpfEtfLiable: false,
        },
        {
          code: 'BONUS',
          name: 'Performance Bonus',
          category: SalaryComponentCategory.EARNING,
          amount: 5_000,
          isTaxable: true,
          isEpfEtfLiable: false,
        },
        {
          code: 'ADVANCE',
          name: 'Salary Advance Recovery',
          category: SalaryComponentCategory.DEDUCTION,
          amount: 3_000,
          isTaxable: false,
          isEpfEtfLiable: false,
        },
        {
          code: 'OTHER_DED',
          name: 'Other Deductions',
          category: SalaryComponentCategory.DEDUCTION,
          amount: 1_000,
          isTaxable: false,
          isEpfEtfLiable: false,
        },
      ],
    });

    // Gross = 150,000 + 30,000 + 8,000 + 5,000 = 193,000
    expect(result.grossEarnings).toBe(193_000);
    // Unpaid leave = 180,000 / 30 * 1 = 6,000
    expect(result.unpaidLeaveDeduction).toBe(6_000);
    // EPF/ETF base = 180,000 - 6,000 = 174,000 (OT & Bonus excluded)
    expect(result.epfEtfLiableBase).toBe(174_000);
    expect(result.employeeEpf).toBe(13_920); // 8% of 174,000
    expect(result.employerEpf).toBe(20_880); // 12% of 174,000
    expect(result.employerEtf).toBe(5_220);  // 3% of 174,000
    // Taxable gross = 193,000 - 6,000 = 187,000 -> 6% * 187,000 - 9,000 = 2,220
    expect(result.taxableGross).toBe(187_000);
    expect(result.apitTax).toBe(2_220);
    // Total deductions = 13,920 + 2,220 + 6,000 + 3,000 + 1,000 = 26,140
    expect(result.totalDeductions).toBe(26_140);
    // Net = 193,000 - 26,140 = 166,860
    expect(result.netSalary).toBe(166_860);
  });

  it('applies 0 APIT tax at or below LKR 150,000 and exact higher slabs', () => {
    expect(
      service.computeApitTax(
        150_000,
        PayrollFrequency.MONTHLY,
        PayrollTaxStatus.RESIDENT_PRIMARY,
        SRI_LANKA_APIT_2025_2026,
        StatutoryRoundingMode.TWO_DECIMALS,
      ),
    ).toBe(0);

    expect(
      service.computeApitTax(
        200_000,
        PayrollFrequency.MONTHLY,
        PayrollTaxStatus.RESIDENT_PRIMARY,
        SRI_LANKA_APIT_2025_2026,
        StatutoryRoundingMode.TWO_DECIMALS,
      ),
    ).toBe(3_000);

    expect(
      service.computeApitTax(
        250_000,
        PayrollFrequency.MONTHLY,
        PayrollTaxStatus.RESIDENT_PRIMARY,
        SRI_LANKA_APIT_2025_2026,
        StatutoryRoundingMode.TWO_DECIMALS,
      ),
    ).toBe(8_000);

    expect(
      service.computeApitTax(
        300_000,
        PayrollFrequency.MONTHLY,
        PayrollTaxStatus.RESIDENT_PRIMARY,
        SRI_LANKA_APIT_2025_2026,
        StatutoryRoundingMode.TWO_DECIMALS,
      ),
    ).toBe(18_500);

    expect(
      service.computeApitTax(
        400_000,
        PayrollFrequency.MONTHLY,
        PayrollTaxStatus.RESIDENT_PRIMARY,
        SRI_LANKA_APIT_2025_2026,
        StatutoryRoundingMode.TWO_DECIMALS,
      ),
    ).toBe(50_000);
  });

  it('returns 0 APIT for EXEMPT employees and prorates mid-month joiners', () => {
    const result = service.calculate({
      basicSalary: 200_000,
      components: [],
      frequency: PayrollFrequency.MONTHLY,
      totalCalendarDaysInPeriod: 30,
      activeCalendarDaysInPeriod: 15,
      workingDaysInPeriod: 22,
      hoursPerDay: 8,
      unpaidLeaveDays: 0,
      unexcusedAbsentDays: 0,
      approvedOvertimeMinutes: 0,
      overtimeMultiplier: 1.5,
      unpaidLeaveBasis: UnpaidLeaveBasis.WORKING_DAYS,
      employeeEpfRate: 8,
      employerEpfRate: 12,
      employerEtfRate: 3,
      statutoryRounding: StatutoryRoundingMode.TWO_DECIMALS,
      taxStatus: PayrollTaxStatus.EXEMPT,
      taxSlabs: SRI_LANKA_APIT_2025_2026,
      variableAdjustments: [],
    });

    expect(result.basicSalary).toBe(100_000);
    expect(result.employeeEpf).toBe(8_000);
    expect(result.apitTax).toBe(0);
    expect(result.netSalary).toBe(92_000);
  });

  it('calculates approved overtime pay accurately', () => {
    const result = service.calculate({
      basicSalary: 176_000, // 176,000 / (22 * 8) = 1,000/hr
      components: [],
      frequency: PayrollFrequency.MONTHLY,
      totalCalendarDaysInPeriod: 30,
      activeCalendarDaysInPeriod: 30,
      workingDaysInPeriod: 22,
      hoursPerDay: 8,
      unpaidLeaveDays: 0,
      unexcusedAbsentDays: 0,
      approvedOvertimeMinutes: 120, // 2 hours @ 1.5x = 3,000
      overtimeMultiplier: 1.5,
      unpaidLeaveBasis: UnpaidLeaveBasis.WORKING_DAYS,
      employeeEpfRate: 8,
      employerEpfRate: 12,
      employerEtfRate: 3,
      statutoryRounding: StatutoryRoundingMode.TWO_DECIMALS,
      taxStatus: PayrollTaxStatus.RESIDENT_PRIMARY,
      taxSlabs: SRI_LANKA_APIT_2025_2026,
      variableAdjustments: [],
    });

    expect(result.overtimePay).toBe(3_000);
    expect(result.grossEarnings).toBe(179_000);
    // EPF base excludes OT -> 176,000 * 8% = 14,080
    expect(result.employeeEpf).toBe(14_080);
  });
});
