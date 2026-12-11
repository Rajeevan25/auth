import { jest } from '@jest/globals';
import { SettlementStatus } from '@prisma/client';
import { BadRequestError } from '../utils/errors';
import { SettlementService } from './settlement.service';

describe('SettlementService (F&F Clearance & Payment Validation)', () => {
  const createService = (opts: {
    status?: SettlementStatus;
    netPayable?: number;
    openClearanceCount?: number;
    existingByIdempotency?: any;
  } = {}) => {
    const settlement = {
      id: 'set-1',
      settlementNumber: 'FNF-0001',
      exitCaseId: 'exit-1',
      employeeId: 'emp-1',
      legalEntityId: 'le-1',
      currency: 'LKR',
      status: opts.status ?? SettlementStatus.APPROVED,
      netPayable: opts.netPayable ?? 50000,
      components: [],
      adjustments: [],
      payment: null,
      exitCase: { id: 'exit-1' },
    };

    const paymentCreate = jest.fn<any>().mockResolvedValue({ id: 'pay-1' });
    const mockPrisma: any = {
      finalSettlement: {
        findUnique: jest.fn<any>().mockResolvedValue(settlement),
        update: jest.fn<any>().mockResolvedValue(settlement),
        updateMany: jest.fn<any>().mockResolvedValue({ count: 1 }),
      },
      clearanceItem: {
        count: jest.fn<any>().mockResolvedValue(opts.openClearanceCount ?? 0),
      },
      settlementPayment: {
        findUnique: jest.fn<any>().mockResolvedValue(opts.existingByIdempotency ?? null),
        create: paymentCreate,
      },
      $transaction: jest.fn<any>(async (cb: any) => cb(mockPrisma)),
    };

    const mockApprovals: any = { registerHandler: jest.fn(), start: jest.fn() };
    const service = new SettlementService(mockPrisma, {} as any, mockApprovals, {} as any);
    return { service, paymentCreate };
  };

  it('blocks finance verification if exit clearance items remain open', async () => {
    const { service } = createService({
      status: SettlementStatus.FINANCE_VERIFICATION,
      openClearanceCount: 2,
    });
    await expect(service.verifyFinanceAndSubmitApproval('set-1', 'fin-1')).rejects.toThrow(
      /clearance item\(s\) are still open/,
    );
  });

  it('blocks recordPayment when paidAmount does not match netPayable', async () => {
    const { service } = createService({
      status: SettlementStatus.APPROVED,
      netPayable: 50000,
    });
    await expect(
      service.recordPayment('set-1', 'fin-1', {
        paymentReference: 'TXN-123',
        paidAmount: 1000,
        paidAt: '2026-12-11',
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('returns existing settlement idempotently when idempotencyKey matches', async () => {
    const { service, paymentCreate } = createService({
      existingByIdempotency: { id: 'pay-1', settlementId: 'set-1' },
    });
    const res = await service.recordPayment('set-1', 'fin-1', {
      paymentReference: 'TXN-123',
      paidAmount: 50000,
      paidAt: '2026-12-11',
      idempotencyKey: 'idem-key-123456',
    });
    expect(res.id).toBe('set-1');
    expect(paymentCreate).not.toHaveBeenCalled();
  });

  it('records payment when clearance is complete and paidAmount matches netPayable', async () => {
    const { service, paymentCreate } = createService({
      status: SettlementStatus.APPROVED,
      netPayable: 50000,
      openClearanceCount: 0,
    });
    await service.recordPayment('set-1', 'fin-1', {
      paymentReference: 'TXN-123',
      paidAmount: 50000,
      paidAt: '2026-12-11',
      idempotencyKey: 'idem-key-123456',
    });
    expect(paymentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          settlementId: 'set-1',
          paidAmount: 50000,
          idempotencyKey: 'idem-key-123456',
        }),
      }),
    );
  });
});
