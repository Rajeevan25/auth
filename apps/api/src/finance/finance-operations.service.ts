import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  PurchaseOrderStatus,
  ThreeWayMatchStatus,
  VendorInvoiceStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from './finance.service';

@Injectable()
export class FinanceOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly financeService: FinanceService,
  ) {}

  async listVendors() {
    return this.prisma.vendor.findMany({ orderBy: { companyName: 'asc' } });
  }

  async createVendor(input: {
    code: string;
    companyName: string;
    contactPerson?: string;
    email?: string;
    phone?: string;
    taxId?: string;
    paymentTermsDays?: number;
    category: string;
  }) {
    return this.prisma.vendor.create({
      data: { ...input, code: input.code.toUpperCase() },
    });
  }

  async listPurchaseOrders() {
    return this.prisma.purchaseOrder.findMany({
      include: { vendor: { select: { id: true, companyName: true } }, grns: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approvePurchaseOrder(id: string, actorId: string) {
    const po = await this.prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) throw new NotFoundException('Purchase Order not found');
    if (po.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT POs can be approved.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseOrder.update({
        where: { id },
        data: { status: PurchaseOrderStatus.APPROVED, approvedById: actorId, approvedAt: new Date() },
      });

      if (po.departmentId) {
        const budget = await tx.budget.findFirst({
          where: { departmentId: po.departmentId, fiscalYear: new Date().getUTCFullYear() },
        });
        if (budget) {
          await tx.budget.update({
            where: { id: budget.id },
            data: { committedAmount: { increment: po.totalAmount } },
          });
          await tx.budgetReservation.upsert({
            where: { sourceType_sourceId: { sourceType: 'PURCHASE_ORDER', sourceId: po.id } },
            update: { amount: po.totalAmount, status: 'RESERVED' },
            create: {
              budgetId: budget.id,
              sourceType: 'PURCHASE_ORDER',
              sourceId: po.id,
              amount: po.totalAmount,
              status: 'RESERVED',
            },
          });
        }
      }

      return updated;
    });
  }

  async listVendorInvoices() {
    return this.prisma.vendorInvoice.findMany({
      include: {
        vendor: { select: { id: true, companyName: true } },
        po: { select: { id: true, poNumber: true, totalAmount: true } },
        grn: { select: { id: true, grnNumber: true, receivedAmount: true } },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async verifyThreeWayMatch(invoiceId: string) {
    const inv = await this.prisma.vendorInvoice.findUnique({
      where: { id: invoiceId },
      include: { po: true, grn: true },
    });
    if (!inv) throw new NotFoundException('Vendor invoice not found');

    if (!inv.po || !inv.grn) {
      return this.prisma.vendorInvoice.update({
        where: { id: invoiceId },
        data: { threeWayMatchStatus: ThreeWayMatchStatus.MISMATCH },
      });
    }

    const poAmt = Number(inv.po.totalAmount);
    const grnAmt = Number(inv.grn.receivedAmount);
    const invSub = Number(inv.subtotalAmount);
    const matched = Math.abs(poAmt - grnAmt) < 0.01 && Math.abs(grnAmt - invSub) < 0.01;

    return this.prisma.vendorInvoice.update({
      where: { id: invoiceId },
      data: {
        threeWayMatchStatus: matched ? ThreeWayMatchStatus.MATCHED : ThreeWayMatchStatus.MISMATCH,
        status: matched ? VendorInvoiceStatus.VERIFIED : inv.status,
      },
    });
  }

  async payVendorInvoice(invoiceId: string, actorId: string) {
    const inv = await this.prisma.vendorInvoice.findUnique({ where: { id: invoiceId } });
    if (!inv) throw new NotFoundException('Vendor invoice not found');
    if (inv.status === VendorInvoiceStatus.PAID) {
      throw new BadRequestException('Vendor invoice is already paid.');
    }

    const total = Number(inv.totalAmount);
    const updated = await this.prisma.$transaction(async (tx) => {
      const paid = await tx.vendorInvoice.update({
        where: { id: invoiceId },
        data: { status: VendorInvoiceStatus.PAID, paidAmount: total, paymentDate: new Date() },
      });

      if (inv.poId) {
        const res = await tx.budgetReservation.findUnique({
          where: { sourceType_sourceId: { sourceType: 'PURCHASE_ORDER', sourceId: inv.poId } },
        });
        if (res && res.status === 'RESERVED') {
          await tx.budget.update({
            where: { id: res.budgetId },
            data: {
              committedAmount: { decrement: res.amount },
              actualAmount: { increment: inv.subtotalAmount },
            },
          });
          await tx.budgetReservation.update({
            where: { id: res.id },
            data: { status: 'RELEASED' },
          });
        }
      }

      return paid;
    });

    await this.financeService.postJournalEntry({
      entryDate: new Date(),
      sourceModule: 'VENDOR_INVOICE',
      sourceId: inv.id,
      description: `Vendor payment ${inv.invoiceNumber} (${inv.description})`,
      currency: inv.currency,
      postedById: actorId,
      lines: [
        {
          accountCode: inv.expenseAccountCode,
          accountName: 'Vendor Operating Expense',
          costCenterId: inv.costCenterId ?? undefined,
          departmentId: inv.departmentId ?? undefined,
          debit: Number(inv.subtotalAmount),
          credit: 0,
        },
        ...(Number(inv.taxAmount) > 0
          ? [
              {
                accountCode: '1200',
                accountName: 'VAT Input Receivable',
                debit: Number(inv.taxAmount),
                credit: 0,
              },
            ]
          : []),
        {
          accountCode: '1100',
          accountName: 'Bank / Cash Control',
          debit: 0,
          credit: total,
        },
      ],
    });

    return updated;
  }

  async listCompanyExpenses() {
    return this.prisma.companyExpense.findMany({
      include: { vendor: { select: { id: true, companyName: true } } },
      orderBy: { invoiceDate: 'desc' },
    });
  }

  async listRecurringExpenses() {
    return this.prisma.recurringExpense.findMany({
      include: { vendor: { select: { id: true, companyName: true } } },
      orderBy: { nextRenewalDate: 'asc' },
    });
  }

  async listCardsAndCash() {
    const [cards, advances, pettyCash] = await Promise.all([
      this.prisma.corporateCard.findMany({
        include: { transactions: { orderBy: { transactionDate: 'desc' } } },
      }),
      this.prisma.cashAdvance.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.pettyCashAccount.findMany({
        include: { vouchers: { orderBy: { createdAt: 'desc' } } },
      }),
    ]);
    return { cards, advances, pettyCash };
  }

  async listBankAndReceivables() {
    const [bankAccounts, customers, customerInvoices] = await Promise.all([
      this.prisma.bankAccount.findMany({
        include: { transactions: { orderBy: { txDate: 'desc' } } },
      }),
      this.prisma.customer.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.customerInvoice.findMany({
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { dueDate: 'asc' },
      }),
    ]);
    return { bankAccounts, customers, customerInvoices };
  }

  async postPayrollRunToGl(payrollRunId: string, actorId: string) {
    const run = await this.prisma.payrollRun.findUnique({
      where: { id: payrollRunId },
      include: {
        payslips: {
          include: {
            lineItems: { include: { component: true } },
          },
        },
      },
    });
    if (!run) throw new NotFoundException('Payroll run not found.');

    const existing = await this.prisma.journalEntry.findFirst({
      where: { sourceModule: 'PAYROLL_RUN', sourceId: payrollRunId },
    });
    if (existing) {
      throw new BadRequestException(`Payroll run ${run.runCode} is already posted to GL (${existing.entryNumber}).`);
    }

    const totalGross = Number(run.totalGross);
    const totalNet = Number(run.totalNet);
    const allLineItems = run.payslips.flatMap((p) => p.lineItems);
    const sumByCode = (codes: string[]) =>
      allLineItems
        .filter((li) => codes.includes(li.component?.code ?? ''))
        .reduce((s, li) => s + Number(li.amount), 0);

    const empEpf = sumByCode(['EPF_EMP', 'EPF_EMPLOYEE']);
    const erEpf = sumByCode(['EPF_ER', 'EPF_EMPLOYER']);
    const erEtf = sumByCode(['ETF_ER', 'ETF_EMPLOYER']);
    const apit = sumByCode(['APIT', 'INCOME_TAX']);
    const otherDeductions = Math.max(0, Number((totalGross - totalNet - empEpf - apit).toFixed(2)));

    const lines = [
      { accountCode: '5100', accountName: 'Salary & Wages Expense', debit: totalGross, credit: 0 },
      ...(erEpf > 0
        ? [{ accountCode: '5110', accountName: 'EPF Employer Expense', debit: erEpf, credit: 0 }]
        : []),
      ...(erEtf > 0
        ? [{ accountCode: '5120', accountName: 'ETF Employer Expense', debit: erEtf, credit: 0 }]
        : []),
      { accountCode: '2100', accountName: 'Net Salary Payable', debit: 0, credit: totalNet },
      ...(empEpf + erEpf > 0
        ? [{ accountCode: '2110', accountName: 'EPF Payable', debit: 0, credit: empEpf + erEpf }]
        : []),
      ...(erEtf > 0
        ? [{ accountCode: '2120', accountName: 'ETF Payable', debit: 0, credit: erEtf }]
        : []),
      ...(apit > 0
        ? [{ accountCode: '2130', accountName: 'APIT Payable', debit: 0, credit: apit }]
        : []),
      ...(otherDeductions > 0
        ? [{ accountCode: '2190', accountName: 'Other Payroll Deductions Payable', debit: 0, credit: otherDeductions }]
        : []),
    ];

    const journal = await this.financeService.postJournalEntry({
      entryDate: run.paymentDate,
      sourceModule: 'PAYROLL_RUN',
      sourceId: run.id,
      description: `Payroll GL Posting for ${run.runCode}`,
      currency: 'LKR',
      postedById: actorId,
      lines,
    });

    // Lock payroll-mapped statutory rules once payroll journals are posted
    await this.prisma.statutoryRule.updateMany({
      where: { isPayrollMapped: true, isLocked: false },
      data: { isLocked: true, lockedAt: new Date() },
    });

    return journal;
  }
}
