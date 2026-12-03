import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BudgetPeriodType,
  BudgetScopeType,
  BudgetStatus,
  FiscalPeriodStatus,
  JournalEntryStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PostJournalInput {
  entryDate: Date;
  sourceModule: string;
  sourceId?: string;
  description: string;
  currency?: string;
  postedById?: string;
  lines: Array<{
    accountCode: string;
    accountName: string;
    costCenterId?: string;
    departmentId?: string;
    projectId?: string;
    debit: number;
    credit: number;
    memo?: string;
  }>;
}

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async listCostCenters() {
    return this.prisma.costCenter.findMany({
      orderBy: { code: 'asc' },
    });
  }

  async createCostCenter(input: {
    code: string;
    name: string;
    departmentId?: string;
    projectId?: string;
    branchLocation?: string;
  }) {
    return this.prisma.costCenter.create({
      data: {
        code: input.code.toUpperCase(),
        name: input.name,
        departmentId: input.departmentId ?? null,
        projectId: input.projectId ?? null,
        branchLocation: input.branchLocation ?? null,
      },
    });
  }

  async listBudgets(fiscalYear?: number) {
    const budgets = await this.prisma.budget.findMany({
      where: fiscalYear ? { fiscalYear } : undefined,
      include: {
        costCenter: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ fiscalYear: 'desc' }, { code: 'asc' }],
    });

    return budgets.map((b) => {
      const approved = Number(b.approvedAmount);
      const actual = Number(b.actualAmount);
      const committed = Number(b.committedAmount);
      const available = Number((approved - actual - committed).toFixed(2));
      const utilizationPercent =
        approved > 0 ? Number((((actual + committed) / approved) * 100).toFixed(1)) : 0;

      return {
        ...b,
        approvedAmount: approved,
        actualAmount: actual,
        committedAmount: committed,
        availableAmount: available,
        utilizationPercent,
      };
    });
  }

  async createBudget(
    input: {
      code: string;
      name: string;
      fiscalYear: number;
      periodType?: BudgetPeriodType;
      scopeType?: BudgetScopeType;
      departmentId?: string;
      projectId?: string;
      costCenterId?: string;
      expenseCategory?: string;
      currency?: string;
      approvedAmount: number;
    },
    actorId: string,
  ) {
    return this.prisma.budget.create({
      data: {
        code: input.code.toUpperCase(),
        name: input.name,
        fiscalYear: input.fiscalYear,
        periodType: input.periodType ?? BudgetPeriodType.ANNUAL,
        scopeType: input.scopeType ?? BudgetScopeType.DEPARTMENT,
        departmentId: input.departmentId ?? null,
        projectId: input.projectId ?? null,
        costCenterId: input.costCenterId ?? null,
        expenseCategory: input.expenseCategory ?? null,
        currency: input.currency ?? 'LKR',
        approvedAmount: input.approvedAmount,
        status: BudgetStatus.APPROVED,
        createdById: actorId,
      },
    });
  }

  async toggleFreezeBudget(id: string, freeze: boolean) {
    const budget = await this.prisma.budget.findUnique({ where: { id } });
    if (!budget) throw new NotFoundException('Budget not found');

    return this.prisma.budget.update({
      where: { id },
      data: { status: freeze ? BudgetStatus.FROZEN : BudgetStatus.APPROVED },
    });
  }

  async transferBudget(fromBudgetId: string, toBudgetId: string, amount: number) {
    if (fromBudgetId === toBudgetId) {
      throw new BadRequestException('Source and destination budgets must differ.');
    }
    if (amount <= 0) {
      throw new BadRequestException('Transfer amount must be positive.');
    }

    return this.prisma.$transaction(async (tx) => {
      const [from, to] = await Promise.all([
        tx.budget.findUnique({ where: { id: fromBudgetId } }),
        tx.budget.findUnique({ where: { id: toBudgetId } }),
      ]);
      if (!from || !to) throw new NotFoundException('Budget not found');
      if (from.status === BudgetStatus.FROZEN || to.status === BudgetStatus.FROZEN) {
        throw new BadRequestException('Cannot transfer funds on a frozen budget.');
      }

      const available =
        Number(from.approvedAmount) - Number(from.actualAmount) - Number(from.committedAmount);
      if (available < amount) {
        throw new BadRequestException(
          `Insufficient available budget (${available.toFixed(2)}) for transfer.`,
        );
      }

      await tx.budget.update({
        where: { id: fromBudgetId },
        data: { approvedAmount: { decrement: amount } },
      });
      await tx.budget.update({
        where: { id: toBudgetId },
        data: { approvedAmount: { increment: amount } },
      });

      return { transferred: amount, fromBudgetId, toBudgetId };
    });
  }

  async listJournals() {
    return this.prisma.journalEntry.findMany({
      include: {
        fiscalPeriod: { select: { code: true, name: true, status: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async postJournalEntry(input: PostJournalInput) {
    if (input.lines.length < 2) {
      throw new BadRequestException('A journal entry requires at least two lines.');
    }

    const totalDebit = input.lines.reduce((s, l) => s + Number(l.debit), 0);
    const totalCredit = input.lines.reduce((s, l) => s + Number(l.credit), 0);
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `Unbalanced journal entry: Debit (${totalDebit.toFixed(2)}) != Credit (${totalCredit.toFixed(2)}).`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      let period = await tx.fiscalPeriod.findFirst({
        where: {
          startDate: { lte: input.entryDate },
          endDate: { gte: input.entryDate },
        },
      });

      if (!period) {
        const y = input.entryDate.getUTCFullYear();
        const m = input.entryDate.getUTCMonth();
        const code = `${y}-${String(m + 1).padStart(2, '0')}`;
        period = await tx.fiscalPeriod.upsert({
          where: { code },
          update: {},
          create: {
            code,
            name: `${input.entryDate.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })} ${y}`,
            startDate: new Date(Date.UTC(y, m, 1)),
            endDate: new Date(Date.UTC(y, m + 1, 0)),
            status: FiscalPeriodStatus.OPEN,
          },
        });
      }

      if (period.status === FiscalPeriodStatus.LOCKED) {
        throw new BadRequestException(`Fiscal period ${period.code} is locked.`);
      }

      const count = await tx.journalEntry.count();
      const entryNumber = `JE-${period.code.replace('-', '')}-${String(count + 1).padStart(4, '0')}`;

      return tx.journalEntry.create({
        data: {
          entryNumber,
          fiscalPeriodId: period.id,
          entryDate: input.entryDate,
          sourceModule: input.sourceModule,
          sourceId: input.sourceId ?? null,
          description: input.description,
          currency: input.currency ?? 'LKR',
          status: JournalEntryStatus.POSTED,
          postedById: input.postedById ?? null,
          lines: {
            create: input.lines.map((l) => ({
              accountCode: l.accountCode,
              accountName: l.accountName,
              costCenterId: l.costCenterId ?? null,
              departmentId: l.departmentId ?? null,
              projectId: l.projectId ?? null,
              debit: l.debit,
              credit: l.credit,
              memo: l.memo ?? null,
            })),
          },
        },
        include: { lines: true },
      });
    });
  }
}
