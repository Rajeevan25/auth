import { jest } from '@jest/globals';
import {
  EmploymentStatus,
  PayrollRunStatus,
  PayrollTaxStatus,
  SalaryStructureStatus,
  StatutoryRoundingMode,
  UnpaidLeaveBasis,
} from '@prisma/client';
import { PayrollCalculatorService } from './payroll-calculator.service';
import { PayrollRunService } from './payroll-run.service';

describe('PayrollRunService.calculateRun (Phase 2 Integrity)', () => {
  const periodStart = new Date('2026-11-01T00:00:00.000Z');
  const periodEnd = new Date('2026-11-30T00:00:00.000Z');

  function setup(overrides: {
    structures?: any[];
    integrationEmployees?: any[];
    settlements?: any[];
    adjustments?: any[];
    legalEntityId?: string | null;
    claimCount?: number;
    throwOnIntegration?: boolean;
  } = {}) {
    const payslipCreate = jest.fn<any>().mockResolvedValue({});
    const runUpdate = jest.fn<any>().mockImplementation(async ({ data }: any) => ({
      id: 'run-1',
      runCode: 'PR-2026-11-M-01',
      ...data,
    }));

    const mockPrisma: any = {
      payrollRun: {
        updateMany: jest.fn<any>().mockResolvedValue({ count: overrides.claimCount ?? 1 }),
        findUnique: jest.fn<any>().mockResolvedValue({
          id: 'run-1',
          runCode: 'PR-2026-11-M-01',
          legalEntityId: overrides.legalEntityId ?? null,
          frequency: 'MONTHLY',
          periodStart,
          periodEnd,
          leaveCutoffDate: periodEnd,
          status: PayrollRunStatus.CALCULATING,
        }),
        update: runUpdate,
      },
      taxSlabSet: { findFirst: jest.fn<any>().mockResolvedValue(null) },
      employeeSalaryStructure: {
        findMany: jest.fn<any>().mockResolvedValue(overrides.structures ?? []),
      },
      employeePayrollProfile: { findMany: jest.fn<any>().mockResolvedValue([]) },
      payrollAdjustment: { findMany: jest.fn<any>().mockResolvedValue(overrides.adjustments ?? []) },
      finalSettlement: { findMany: jest.fn<any>().mockResolvedValue(overrides.settlements ?? []) },
      payslip: {
        deleteMany: jest.fn<any>().mockResolvedValue({ count: 0 }),
        create: payslipCreate,
      },
      $transaction: jest.fn<any>(async (cb: any) => cb(mockPrisma)),
    };

    const mockConfig: any = {
      getConfig: jest.fn<any>().mockResolvedValue({
        overtimeMultiplierWeekday: 1.5,
        unpaidLeaveBasis: UnpaidLeaveBasis.CALENDAR_DAYS,
        employeeEpfRate: 8,
        employerEpfRate: 12,
        employerEtfRate: 3,
        statutoryRounding: StatutoryRoundingMode.TWO_DECIMALS,
      }),
    };

    const mockIntegration: any = {
      getPeriodIntegrationSummaries: overrides.throwOnIntegration
        ? jest.fn<any>().mockRejectedValue(new Error('Integration service down'))
        : jest.fn<any>().mockResolvedValue({
            hoursPerDay: 8,
            employees: overrides.integrationEmployees ?? [],
          }),
    };

    const mockLoans: any = {
      generatePayrollDeductions: jest.fn<any>().mockResolvedValue({ generated: 1 }),
      recordPayrollRecovery: jest.fn<any>(),
    };

    const service = new PayrollRunService(
      mockPrisma,
      mockConfig,
      mockIntegration,
      new PayrollCalculatorService(),
      mockLoans,
    );

    return { service, mockPrisma, payslipCreate, runUpdate, mockLoans };
  }

  const baseInteg = (userId: string) => ({
    userId,
    totalCalendarDaysInPeriod: 30,
    workingDaysInPeriod: 22,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    unexcusedAbsentDays: 0,
    approvedOvertimeMinutes: 0,
  });

  it('rejects concurrent calculateRun when atomic claim returns 0', async () => {
    const { service } = setup({ claimCount: 0 });
    await expect(service.calculateRun('run-1')).rejects.toThrow(/Cannot calculate payroll run/);
  });

  it('transitions run to FAILED with errorMessage if calculation throws', async () => {
    const { service, runUpdate } = setup({ throwOnIntegration: true });
    await expect(service.calculateRun('run-1')).rejects.toThrow(/Integration service down/);
    expect(runUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'run-1' },
        data: expect.objectContaining({
          status: PayrollRunStatus.FAILED,
          errorMessage: 'Integration service down',
        }),
      }),
    );
  });

  it('prorates mid-month leaver, excludes terminated and F&F-settled employees, and splits mid-month raise', async () => {
    const { service, payslipCreate, mockLoans } = setup({
      settlements: [{ employeeId: 'emp-settled' }],
      integrationEmployees: [baseInteg('emp-leaver'), baseInteg('emp-raise')],
      structures: [
        // Mid-month leaver (exits Nov 15 -> 15/30 days = 15,000 basic)
        {
          userId: 'emp-leaver',
          effectiveFrom: new Date('2025-01-01'),
          effectiveTo: null,
          status: SalaryStructureStatus.ACTIVE,
          basicSalary: 30000,
          items: [],
          user: {
            id: 'emp-leaver',
            name: 'Leaver User',
            isActive: true,
            legalEntityId: null,
            department: null,
            designation: null,
            profile: {
              employeeCode: 'E001',
              employmentType: 'FULL_TIME',
              employmentStatus: EmploymentStatus.NOTICE_PERIOD,
              joiningDate: new Date('2025-01-01'),
              exitDate: new Date('2026-11-15'),
              workLocation: 'HQ',
            },
          },
        },
        // Terminated before period -> excluded
        {
          userId: 'emp-term',
          effectiveFrom: new Date('2025-01-01'),
          effectiveTo: null,
          status: SalaryStructureStatus.ACTIVE,
          basicSalary: 50000,
          items: [],
          user: {
            id: 'emp-term',
            name: 'Terminated User',
            isActive: false,
            legalEntityId: null,
            department: null,
            designation: null,
            profile: {
              employeeCode: 'E002',
              employmentType: 'FULL_TIME',
              employmentStatus: EmploymentStatus.TERMINATED,
              joiningDate: new Date('2025-01-01'),
              exitDate: new Date('2026-10-15'),
              workLocation: 'HQ',
            },
          },
        },
        // Active F&F settlement -> excluded to prevent double-pay
        {
          userId: 'emp-settled',
          effectiveFrom: new Date('2025-01-01'),
          effectiveTo: null,
          status: SalaryStructureStatus.ACTIVE,
          basicSalary: 40000,
          items: [],
          user: {
            id: 'emp-settled',
            name: 'Settled User',
            isActive: true,
            legalEntityId: null,
            department: null,
            designation: null,
            profile: {
              employeeCode: 'E003',
              employmentType: 'FULL_TIME',
              employmentStatus: EmploymentStatus.NOTICE_PERIOD,
              joiningDate: new Date('2025-01-01'),
              exitDate: new Date('2026-11-20'),
              workLocation: 'HQ',
            },
          },
        },
        // Mid-month raise: Nov 1-15 @ 30,000 + Nov 16-30 @ 60,000 => 15,000 + 30,000 = 45,000
        {
          userId: 'emp-raise',
          effectiveFrom: new Date('2026-01-01'),
          effectiveTo: new Date('2026-11-15'),
          status: SalaryStructureStatus.SUPERSEDED,
          basicSalary: 30000,
          items: [],
          user: {
            id: 'emp-raise',
            name: 'Raise User',
            isActive: true,
            legalEntityId: null,
            department: null,
            designation: null,
            profile: {
              employeeCode: 'E004',
              employmentType: 'FULL_TIME',
              employmentStatus: EmploymentStatus.ACTIVE,
              joiningDate: new Date('2026-01-01'),
              exitDate: null,
              workLocation: 'HQ',
            },
          },
        },
        {
          userId: 'emp-raise',
          effectiveFrom: new Date('2026-11-16'),
          effectiveTo: null,
          status: SalaryStructureStatus.ACTIVE,
          basicSalary: 60000,
          items: [],
          user: {
            id: 'emp-raise',
            name: 'Raise User',
            isActive: true,
            legalEntityId: null,
            department: null,
            designation: null,
            profile: {
              employeeCode: 'E004',
              employmentType: 'FULL_TIME',
              employmentStatus: EmploymentStatus.ACTIVE,
              joiningDate: new Date('2026-01-01'),
              exitDate: null,
              workLocation: 'HQ',
            },
          },
        },
      ],
    });

    const result: any = await service.calculateRun('run-1');

    expect(mockLoans.generatePayrollDeductions).toHaveBeenCalledWith(periodStart, periodEnd);
    expect(result.exclusions).toHaveLength(2);
    expect(payslipCreate).toHaveBeenCalledTimes(2);

    const leaverCall = payslipCreate.mock.calls.find(
      (c: any) => c[0].data.userId === 'emp-leaver',
    )?.[0] as any;
    expect(leaverCall.data.basicSalary).toBe(15000);

    const raiseCall = payslipCreate.mock.calls.find(
      (c: any) => c[0].data.userId === 'emp-raise',
    )?.[0] as any;
    expect(raiseCall.data.basicSalary).toBe(45000);
  });
});
