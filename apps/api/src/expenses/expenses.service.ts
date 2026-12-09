import crypto from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ExpenseClaimStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from '../finance/finance.service';

export interface CreateExpenseClaimInput {
  departmentId?: string;
  costCenterId?: string;
  projectId?: string;
  tripReference?: string;
  purpose: string;
  justification?: string;
  expensePeriodStart: string;
  expensePeriodEnd: string;
  currency?: string;
  exchangeRate?: number;
  items: Array<{
    categoryId: string;
    description: string;
    transactionDate: string;
    amount: number;
    taxAmount?: number;
    merchant?: string;
    paymentMethod?: string;
    receiptUrl?: string;
  }>;
}

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly financeService: FinanceService,
  ) {}

  async listCategories() {
    return this.prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async listApprovalRules() {
    return this.prisma.approvalMatrixRule.findMany({
      where: { isActive: true },
      orderBy: { priority: 'asc' },
    });
  }

  async listMyClaims(employeeId: string) {
    return this.prisma.expenseClaim.findMany({
      where: { employeeId },
      include: {
        costCenter: { select: { id: true, code: true, name: true } },
        items: { include: { category: { select: { id: true, code: true, name: true } } } },
        approvalLogs: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createClaim(employeeId: string, input: CreateExpenseClaimInput) {
    if (!input.items.length) {
      throw new BadRequestException('At least one expense item is required.');
    }

    const tripRef = input.tripReference?.trim();
    if (tripRef) {
      const travelReq = await this.prisma.travelRequest.findUnique({
        where: { requestNumber: tripRef },
      });
      if (!travelReq) {
        throw new BadRequestException(`Travel request ${tripRef} not found.`);
      }
      if (travelReq.employeeId !== employeeId) {
        throw new BadRequestException(
          'You can only claim expenses against your own travel request.',
        );
      }
      if (!['APPROVED', 'COMPLETED'].includes(travelReq.status)) {
        throw new BadRequestException(
          'Travel request must be approved before claiming travel expenses.',
        );
      }
    } else {
      const cats = await this.prisma.expenseCategory.findMany({
        where: { id: { in: input.items.map((i) => i.categoryId) } },
        select: { code: true, name: true },
      });
      const hasTravelCat = cats.some(
        (c) =>
          c.code.toUpperCase().includes('TRAVEL') ||
          c.name.toUpperCase().includes('TRAVEL'),
      );
      if (hasTravelCat) {
        throw new BadRequestException(
          'An approved Travel Request reference (e.g. TRV-00001) is required for travel expenses.',
        );
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { departmentId: true },
    });

    const exchangeRate = input.exchangeRate ?? 1;
    const totalAmount = input.items.reduce(
      (sum, item) => sum + Number(item.amount) + Number(item.taxAmount ?? 0),
      0,
    );
    const baseAmount = Number((totalAmount * exchangeRate).toFixed(2));
    const count = await this.prisma.expenseClaim.count();
    const claimNumber = `EXP-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const itemsData = await Promise.all(
      input.items.map(async (item) => {
        const receiptHash = item.receiptUrl
          ? crypto.createHash('sha256').update(item.receiptUrl.trim()).digest('hex')
          : null;
        const duplicate = receiptHash
          ? await this.prisma.expenseClaimItem.findFirst({ where: { receiptHash } })
          : null;

        return {
          categoryId: item.categoryId,
          description: item.description,
          transactionDate: new Date(item.transactionDate),
          amount: item.amount,
          taxAmount: item.taxAmount ?? 0,
          currency: input.currency ?? 'LKR',
          merchant: item.merchant ?? null,
          paymentMethod: item.paymentMethod ?? 'PERSONAL_CASH',
          receiptUrl: item.receiptUrl ?? null,
          receiptHash,
          costCenterId: input.costCenterId ?? null,
          projectId: input.projectId ?? null,
          policyCompliant: !duplicate,
          policyNote: duplicate ? 'Potential duplicate receipt detected.' : null,
        };
      }),
    );

    return this.prisma.expenseClaim.create({
      data: {
        claimNumber,
        employeeId,
        departmentId: input.departmentId ?? user?.departmentId ?? null,
        costCenterId: input.costCenterId ?? null,
        projectId: input.projectId ?? null,
        tripReference: input.tripReference ?? null,
        purpose: input.purpose,
        justification: input.justification ?? null,
        expensePeriodStart: new Date(input.expensePeriodStart),
        expensePeriodEnd: new Date(input.expensePeriodEnd),
        currency: input.currency ?? 'LKR',
        exchangeRate,
        totalAmount,
        baseAmount,
        status: ExpenseClaimStatus.DRAFT,
        items: { create: itemsData },
      },
      include: {
        items: { include: { category: true } },
      },
    });
  }

  private async resolveStagesForClaim(baseAmount: number): Promise<ExpenseClaimStatus[]> {
    const rules = await this.prisma.approvalMatrixRule.findMany({
      where: { isActive: true },
      orderBy: { priority: 'asc' },
    });

    const matched = rules.find((r) => {
      const min = Number(r.minAmount);
      const max = r.maxAmount !== null ? Number(r.maxAmount) : Number.POSITIVE_INFINITY;
      return baseAmount >= min && baseAmount <= max;
    });

    const stages = (matched?.requiredStages ?? ['MANAGER_REVIEW', 'FINANCE_REVIEW']) as ExpenseClaimStatus[];
    return stages.length > 0 ? stages : [ExpenseClaimStatus.MANAGER_REVIEW, ExpenseClaimStatus.FINANCE_REVIEW];
  }

  async submitClaim(id: string, employeeId: string) {
    const claim = await this.prisma.expenseClaim.findUnique({ where: { id } });
    if (!claim) throw new NotFoundException('Expense claim not found.');
    if (claim.employeeId !== employeeId) throw new ForbiddenException('Not your expense claim.');
    if (
      claim.status !== ExpenseClaimStatus.DRAFT &&
      claim.status !== ExpenseClaimStatus.RETURNED_FOR_CORRECTION
    ) {
      throw new BadRequestException(`Cannot submit claim in status ${claim.status}.`);
    }

    const stages = await this.resolveStagesForClaim(Number(claim.baseAmount));
    const firstStage = stages[0];

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.expenseClaim.update({
        where: { id },
        data: { status: firstStage, submittedAt: new Date() },
      });
      await tx.expenseApprovalLog.create({
        data: {
          claimId: id,
          actorId: employeeId,
          action: 'SUBMITTED',
          fromStatus: claim.status,
          toStatus: firstStage,
          comment: `Routed to ${firstStage} via approval matrix.`,
        },
      });
      return updated;
    });
  }

  async listPendingApprovals(actorId: string, actorRole: string) {
    const statusFilter: ExpenseClaimStatus[] = [];
    if (actorRole === UserRole.MANAGER || actorRole === UserRole.TEAM_LEAD) {
      statusFilter.push(ExpenseClaimStatus.MANAGER_REVIEW, ExpenseClaimStatus.DEPT_APPROVAL);
    } else if (actorRole === UserRole.FINANCE_MANAGER || actorRole === UserRole.FINANCE_EXECUTIVE) {
      statusFilter.push(ExpenseClaimStatus.FINANCE_REVIEW);
    } else if (actorRole === UserRole.SUPER_ADMIN || actorRole === UserRole.ADMIN) {
      statusFilter.push(
        ExpenseClaimStatus.MANAGER_REVIEW,
        ExpenseClaimStatus.DEPT_APPROVAL,
        ExpenseClaimStatus.FINANCE_REVIEW,
      );
    }

    if (statusFilter.length === 0) return [];

    return this.prisma.expenseClaim.findMany({
      where: {
        status: { in: statusFilter },
        employeeId: { not: actorId },
      },
      include: {
        costCenter: { select: { id: true, code: true, name: true } },
        items: { include: { category: { select: { id: true, code: true, name: true } } } },
        approvalLogs: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { submittedAt: 'asc' },
    });
  }

  async approveClaim(id: string, actorId: string, comment?: string) {
    const claim = await this.prisma.expenseClaim.findUnique({ where: { id } });
    if (!claim) throw new NotFoundException('Expense claim not found.');

    // Separation of Duties: Claimant cannot approve their own claim
    if (claim.employeeId === actorId) {
      throw new BadRequestException(
        'Separation of duties violation: claimants cannot approve their own expense claim.',
      );
    }

    const stages = await this.resolveStagesForClaim(Number(claim.baseAmount));
    const idx = stages.indexOf(claim.status);
    let nextStatus: ExpenseClaimStatus;

    if (idx !== -1) {
      nextStatus = idx + 1 < stages.length ? stages[idx + 1] : ExpenseClaimStatus.APPROVED;
    } else if (claim.status === ExpenseClaimStatus.FINANCE_REVIEW) {
      nextStatus = ExpenseClaimStatus.APPROVED;
    } else if (
      claim.status === ExpenseClaimStatus.MANAGER_REVIEW ||
      claim.status === ExpenseClaimStatus.DEPT_APPROVAL
    ) {
      nextStatus = ExpenseClaimStatus.FINANCE_REVIEW;
    } else {
      throw new BadRequestException(`Claim in status ${claim.status} is not awaiting approval.`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.expenseClaim.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(nextStatus === ExpenseClaimStatus.APPROVED ? { approvedAt: new Date() } : {}),
        },
      });
      await tx.expenseApprovalLog.create({
        data: {
          claimId: id,
          actorId,
          action: 'APPROVED',
          fromStatus: claim.status,
          toStatus: nextStatus,
          comment: comment ?? `Approved and moved to ${nextStatus}`,
        },
      });
      return updated;
    });
  }

  async returnOrRejectClaim(
    id: string,
    actorId: string,
    action: 'RETURN' | 'REJECT',
    comment: string,
  ) {
    const claim = await this.prisma.expenseClaim.findUnique({ where: { id } });
    if (!claim) throw new NotFoundException('Expense claim not found.');
    if (claim.employeeId === actorId) {
      throw new BadRequestException('Claimants cannot review their own claim.');
    }

    const nextStatus =
      action === 'RETURN'
        ? ExpenseClaimStatus.RETURNED_FOR_CORRECTION
        : ExpenseClaimStatus.REJECTED;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.expenseClaim.update({
        where: { id },
        data: { status: nextStatus },
      });
      await tx.expenseApprovalLog.create({
        data: {
          claimId: id,
          actorId,
          action,
          fromStatus: claim.status,
          toStatus: nextStatus,
          comment,
        },
      });
      return updated;
    });
  }

  async listFinanceQueue() {
    return this.prisma.expenseClaim.findMany({
      where: {
        status: {
          in: [
            ExpenseClaimStatus.FINANCE_REVIEW,
            ExpenseClaimStatus.APPROVED,
            ExpenseClaimStatus.PAYMENT_PROCESSING,
            ExpenseClaimStatus.PAID,
          ],
        },
      },
      include: {
        costCenter: { select: { id: true, code: true, name: true } },
        items: { include: { category: { select: { id: true, code: true, name: true } } } },
        approvalLogs: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markPaid(id: string, actorId: string, paymentReference: string) {
    const claim = await this.prisma.expenseClaim.findUnique({
      where: { id },
      include: { items: { include: { category: true } } },
    });
    if (!claim) throw new NotFoundException('Expense claim not found.');
    if (
      claim.status !== ExpenseClaimStatus.APPROVED &&
      claim.status !== ExpenseClaimStatus.PAYMENT_PROCESSING
    ) {
      throw new BadRequestException(
        `Only APPROVED or PAYMENT_PROCESSING claims can be paid (current: ${claim.status}).`,
      );
    }

    const amount = Number(claim.baseAmount);
    const glAccountCode = claim.items[0]?.category.glAccountCode ?? '6100';

    const updated = await this.prisma.$transaction(async (tx) => {
      const paidClaim = await tx.expenseClaim.update({
        where: { id },
        data: {
          status: ExpenseClaimStatus.PAID,
          paidAt: new Date(),
          paidById: actorId,
          paymentReference,
        },
      });

      await tx.expenseApprovalLog.create({
        data: {
          claimId: id,
          actorId,
          action: 'PAID',
          fromStatus: claim.status,
          toStatus: ExpenseClaimStatus.PAID,
          comment: `Reimbursement paid (${paymentReference})`,
        },
      });

      if (claim.departmentId) {
        await tx.budget.updateMany({
          where: {
            departmentId: claim.departmentId,
            fiscalYear: new Date().getUTCFullYear(),
          },
          data: { actualAmount: { increment: amount } },
        });
      }

      return paidClaim;
    });

    await this.financeService.postJournalEntry({
      entryDate: new Date(),
      sourceModule: 'EXPENSE_CLAIM',
      sourceId: claim.id,
      description: `Employee reimbursement ${claim.claimNumber} (${claim.purpose})`,
      currency: 'LKR',
      postedById: actorId,
      lines: [
        {
          accountCode: glAccountCode,
          accountName: 'Employee Reimbursable Expense',
          costCenterId: claim.costCenterId ?? undefined,
          departmentId: claim.departmentId ?? undefined,
          projectId: claim.projectId ?? undefined,
          debit: amount,
          credit: 0,
          memo: claim.claimNumber,
        },
        {
          accountCode: '1100',
          accountName: 'Bank / Cash Control',
          debit: 0,
          credit: amount,
          memo: paymentReference,
        },
      ],
    });

    return updated;
  }
}
