import { jest } from '@jest/globals';
import { PayrollRunStatus } from '@prisma/client';
import { PayrollCalculatorService } from './payroll-calculator.service';
import { PayrollConfigService } from './payroll-config.service';
import { PayrollIntegrationService } from './payroll-integration.service';
import { PayrollRunService } from './payroll-run.service';

describe('PayrollRunService (Lifecycle & Segregation of Duties)', () => {
  const mockPrisma: any = {
    payrollRun: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    payrollApprovalLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
  };

  const mockConfigService: any = {
    getConfig: jest.fn(),
  };

  const mockLoansService: any = {
    generatePayrollDeductions: jest.fn<any>().mockResolvedValue({ generated: 0 }),
    recordPayrollRecovery: jest.fn<any>().mockResolvedValue(undefined),
  };

  const service = new PayrollRunService(
    mockPrisma,
    mockConfigService as PayrollConfigService,
    {} as PayrollIntegrationService,
    new PayrollCalculatorService(),
    mockLoansService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cb: any) => cb(mockPrisma));
  });

  it('blocks creator from approving their own payroll run when SoD is enabled', async () => {
    mockPrisma.payrollRun.findUnique.mockResolvedValue({
      id: 'run-1',
      status: PayrollRunStatus.PENDING_APPROVAL,
      createdById: 'user-hr-exec',
    });
    mockConfigService.getConfig.mockResolvedValue({ enforceSegregationOfDuties: true });

    await expect(service.approveRun('run-1', 'user-hr-exec')).rejects.toThrow(
      /Segregation of Duties violation/,
    );
  });

  it('blocks approver from initiating payment for the same run when SoD is enabled', async () => {
    mockPrisma.payrollRun.findUnique.mockResolvedValue({
      id: 'run-1',
      status: PayrollRunStatus.APPROVED,
      createdById: 'user-hr-exec',
      approvedById: 'user-hr-mgr',
    });
    mockConfigService.getConfig.mockResolvedValue({ enforceSegregationOfDuties: true });

    await expect(service.initiatePayment('run-1', 'user-hr-mgr')).rejects.toThrow(
      /Segregation of Duties violation/,
    );
  });

  it('allows distinct creator, approver, and payer to progress through the lifecycle', async () => {
    mockPrisma.payrollRun.findUnique.mockResolvedValueOnce({
      id: 'run-1',
      status: PayrollRunStatus.PENDING_APPROVAL,
      createdById: 'user-hr-exec',
    });
    mockConfigService.getConfig.mockResolvedValue({ enforceSegregationOfDuties: true });
    mockPrisma.payrollRun.update.mockResolvedValue({
      id: 'run-1',
      status: PayrollRunStatus.APPROVED,
      approvedById: 'user-hr-mgr',
    });

    const approved = await service.approveRun('run-1', 'user-hr-mgr', 'Looks good');
    expect(approved.status).toBe(PayrollRunStatus.APPROVED);
    expect(mockPrisma.payrollApprovalLog.create).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid state transitions', async () => {
    mockPrisma.payrollRun.findUnique.mockResolvedValue({
      id: 'run-1',
      status: PayrollRunStatus.DRAFT,
    });

    await expect(service.finalizeRun('run-1', 'user-admin')).rejects.toThrow(
      /Invalid payroll run transition/,
    );
  });
});
