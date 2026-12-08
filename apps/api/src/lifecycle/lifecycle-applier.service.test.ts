import { jest } from '@jest/globals';
import { AssignmentType, LifecycleEventStatus, LifecycleEventType } from '@prisma/client';
import { LifecycleApplierService } from './lifecycle-applier.service';

const mockFn = () => jest.fn() as jest.Mock<(...args: unknown[]) => Promise<unknown>>;

describe('LifecycleApplierService', () => {
  const scheduler = { registerJob: jest.fn() };
  const scheduledActions = { registerHandler: jest.fn() };

  it('is idempotent when event is already APPLIED', async () => {
    const prisma = {
      lifecycleEvent: {
        findUnique: mockFn().mockResolvedValue({
          id: 'ev-1',
          status: LifecycleEventStatus.APPLIED,
        }),
      },
    };
    const svc = new LifecycleApplierService(
      prisma as never,
      scheduler as never,
      scheduledActions as never,
    );
    const res = await svc.applyEvent('ev-1');
    expect(res.status).toBe(LifecycleEventStatus.APPLIED);
  });

  it('closes open primary record, opens new one, and updates User projection in one transaction', async () => {
    const tx = {
      employmentRecord: {
        findFirst: mockFn().mockResolvedValue({
          id: 'rec-old',
          employeeId: 'emp-1',
          legalEntityId: 'ent-1',
          departmentId: 'dept-1',
          designationId: 'desig-1',
          gradeId: 'grade-1',
          managerId: 'mgr-1',
          branchId: null,
          costCenterId: null,
          employmentType: 'FULL_TIME',
          employeeCategoryId: null,
          employmentStatus: 'ACTIVE',
          contractEndDate: null,
          workScheduleId: null,
          shiftConfigId: null,
          validFrom: new Date('2026-01-01'),
        }),
        update: mockFn().mockResolvedValue({}),
        create: mockFn().mockResolvedValue({
          id: 'rec-new',
          legalEntityId: 'ent-2',
          departmentId: 'dept-2',
          designationId: 'desig-1',
          gradeId: 'grade-1',
          managerId: 'mgr-1',
          branchId: null,
          employeeCategoryId: null,
          shiftConfigId: null,
          employmentType: 'FULL_TIME',
          employmentStatus: 'ACTIVE',
        }),
      },
      user: { update: mockFn().mockResolvedValue({}) },
      userProfile: { update: mockFn().mockResolvedValue({}) },
      lifecycleEvent: {
        update: mockFn().mockResolvedValue({
          id: 'ev-2',
          status: LifecycleEventStatus.APPLIED,
        }),
      },
      auditLog: { create: mockFn().mockResolvedValue({}) },
    };

    const prisma = {
      lifecycleEvent: {
        findUnique: mockFn().mockResolvedValue({
          id: 'ev-2',
          employeeId: 'emp-1',
          legalEntityId: 'ent-2',
          eventType: LifecycleEventType.ENTITY_TRANSFER,
          effectiveDate: new Date('2026-12-08'),
          status: LifecycleEventStatus.APPROVED,
          proposedJson: { legalEntityId: 'ent-2', departmentId: 'dept-2' },
          previousJson: { legalEntityId: 'ent-1', departmentId: 'dept-1' },
          employee: { id: 'emp-1', profile: { id: 'prof-1' } },
        }),
      },
      $transaction: jest.fn((cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
    };

    const svc = new LifecycleApplierService(
      prisma as never,
      scheduler as never,
      scheduledActions as never,
    );
    const res = await svc.applyEvent('ev-2', 'admin-1');

    expect(res.status).toBe(LifecycleEventStatus.APPLIED);
    expect(tx.employmentRecord.update).toHaveBeenCalledWith({
      where: { id: 'rec-old' },
      data: { validTo: new Date('2026-12-08') },
    });
    expect(tx.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          legalEntityId: 'ent-2',
          departmentId: 'dept-2',
          assignmentType: AssignmentType.PRIMARY,
        }),
      }),
    );
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'emp-1' },
        data: expect.objectContaining({ legalEntityId: 'ent-2', departmentId: 'dept-2' }),
      }),
    );
  });
});
