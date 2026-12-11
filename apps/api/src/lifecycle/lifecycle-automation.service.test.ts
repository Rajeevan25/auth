import { jest } from '@jest/globals';
import { AccrualType } from '@prisma/client';
import { LifecycleAutomationService } from './lifecycle-automation.service';

describe('LifecycleAutomationService (Phase 4 Jobs)', () => {
  const createService = (overrides: {
    exitCases?: any[];
    exitedProfiles?: any[];
    dueProfiles?: any[];
    existingAlert?: any;
    policies?: any[];
    activeUsers?: any[];
    existingBalance?: any;
  } = {}) => {
    const userUpdateMany = jest.fn<any>().mockResolvedValue({ count: 1 });
    const refreshRevoke = jest.fn<any>().mockResolvedValue({ count: 1 });
    const auditCreateMany = jest.fn<any>().mockResolvedValue({ count: 1 });
    const leaveBalanceUpdate = jest.fn<any>().mockResolvedValue({});
    const leaveBalanceCreate = jest.fn<any>().mockResolvedValue({});

    const mockPrisma: any = {
      exitCase: { findMany: jest.fn<any>().mockResolvedValue(overrides.exitCases ?? []) },
      userProfile: {
        findMany: jest
          .fn<any>()
          .mockResolvedValue(overrides.exitedProfiles ?? overrides.dueProfiles ?? []),
      },
      user: {
        findMany: jest.fn<any>().mockResolvedValue(overrides.activeUsers ?? [{ id: 'hr-1' }]),
        updateMany: userUpdateMany,
      },
      refreshToken: { updateMany: refreshRevoke },
      auditLog: { createMany: auditCreateMany },
      notification: { findFirst: jest.fn<any>().mockResolvedValue(overrides.existingAlert ?? null) },
      leavePolicy: { findMany: jest.fn<any>().mockResolvedValue(overrides.policies ?? []) },
      leaveBalance: {
        findUnique: jest.fn<any>().mockResolvedValue(overrides.existingBalance ?? null),
        update: leaveBalanceUpdate,
        create: leaveBalanceCreate,
      },
      $transaction: jest.fn<any>(async (cb: any) => cb(mockPrisma)),
    };

    const mockScheduler: any = { registerJob: jest.fn() };
    const mockNotifications: any = { notify: jest.fn<any>().mockResolvedValue(undefined) };

    const service = new LifecycleAutomationService(mockPrisma, mockScheduler, mockNotifications);
    return {
      service,
      userUpdateMany,
      refreshRevoke,
      auditCreateMany,
      mockNotifications,
      leaveBalanceUpdate,
      leaveBalanceCreate,
    };
  };

  it('deactivates users past Last Working Day and revokes refresh tokens', async () => {
    const { service, userUpdateMany, refreshRevoke, auditCreateMany } = createService({
      exitCases: [{ employeeId: 'emp-1', caseNumber: 'EX-001', approvedLwd: new Date('2026-12-01') }],
    });

    const res = await service.runLwdAutoDeactivation(new Date('2026-12-10T10:00:00Z'));
    expect(res.deactivated).toBe(1);
    expect(userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['emp-1'] }, isActive: true },
        data: { isActive: false },
      }),
    );
    expect(refreshRevoke).toHaveBeenCalled();
    expect(auditCreateMany).toHaveBeenCalled();
  });

  it('sends probation alerts once per 7-day window and skips duplicates', async () => {
    const { service, mockNotifications } = createService({
      dueProfiles: [
        {
          userId: 'emp-2',
          probationEndDate: new Date('2026-12-15'),
          user: { id: 'emp-2', name: 'Alex', managerId: 'mgr-1' },
        },
      ],
      existingAlert: null,
    });

    const first = await service.runProbationDueAlerts(new Date('2026-12-10T10:00:00Z'));
    expect(first.alerted).toBe(1);
    expect(mockNotifications.notify).toHaveBeenCalledTimes(1);

    const dup = createService({
      dueProfiles: [
        {
          userId: 'emp-2',
          probationEndDate: new Date('2026-12-15'),
          user: { id: 'emp-2', name: 'Alex', managerId: 'mgr-1' },
        },
      ],
      existingAlert: { id: 'notif-1' },
    });
    const second = await dup.service.runProbationDueAlerts(new Date('2026-12-10T10:00:00Z'));
    expect(second.alerted).toBe(0);
  });

  it('credits monthly leave accrual idempotently using lastAccrualKey', async () => {
    const { service, leaveBalanceUpdate } = createService({
      policies: [
        {
          id: 'pol-1',
          leaveTypeId: 'lt-1',
          annualQuota: 18,
          accrualType: AccrualType.MONTHLY,
          accrualDayOfMonth: 1,
          designationId: null,
          employmentType: null,
        },
      ],
      activeUsers: [{ id: 'emp-1', designationId: null, profile: { employmentType: 'FULL_TIME' } }],
      existingBalance: { id: 'bal-1', lastAccrualKey: '2026-11' },
    });

    const res = await service.runMonthlyLeaveAccrual(new Date('2026-12-05T00:00:00Z'));
    expect(res.credited).toBe(1);
    expect(leaveBalanceUpdate).toHaveBeenCalledWith({
      where: { id: 'bal-1' },
      data: { accrued: { increment: 1.5 }, lastAccrualKey: '2026-12' },
    });

    const alreadyCredited = createService({
      policies: [
        {
          id: 'pol-1',
          leaveTypeId: 'lt-1',
          annualQuota: 18,
          accrualType: AccrualType.MONTHLY,
          accrualDayOfMonth: 1,
          designationId: null,
          employmentType: null,
        },
      ],
      activeUsers: [{ id: 'emp-1', designationId: null, profile: { employmentType: 'FULL_TIME' } }],
      existingBalance: { id: 'bal-1', lastAccrualKey: '2026-12' },
    });
    const res2 = await alreadyCredited.service.runMonthlyLeaveAccrual(
      new Date('2026-12-05T00:00:00Z'),
    );
    expect(res2.credited).toBe(0);
  });
});
