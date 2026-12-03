import { jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { ExpenseClaimStatus } from '@prisma/client';
import { ExpensesService } from './expenses.service';
import { FinanceService } from '../finance/finance.service';

describe('ExpensesService & FinanceService Controls', () => {
  it('blocks claimants from approving their own expense claim (Separation of Duties)', async () => {
    const prismaMock = {
      expenseClaim: {
        findUnique: jest.fn<() => Promise<any>>().mockResolvedValue({
          id: 'claim-1',
          employeeId: 'emp-1',
          status: ExpenseClaimStatus.MANAGER_REVIEW,
          baseAmount: 21000,
        }),
      },
    } as any;

    const service = new ExpensesService(prismaMock, {} as FinanceService);

    await expect(service.approveClaim('claim-1', 'emp-1', 'Self approve')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects unbalanced journal entries where debit != credit', async () => {
    const financeService = new FinanceService({} as any);

    await expect(
      financeService.postJournalEntry({
        entryDate: new Date('2026-12-03T00:00:00.000Z'),
        sourceModule: 'EXPENSE_CLAIM',
        description: 'Unbalanced test',
        lines: [
          { accountCode: '6100', accountName: 'Expense', debit: 21000, credit: 0 },
          { accountCode: '1100', accountName: 'Bank', debit: 0, credit: 20000 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
