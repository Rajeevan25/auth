import { Injectable } from '@nestjs/common';
import { CustomerInvoiceStatus, ExpenseClaimStatus, VendorInvoiceStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FinanceOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      bankAccounts,
      pettyCashAccounts,
      customerInvoices,
      vendorInvoices,
      companyExpenses,
      expenseClaims,
      budgets,
      recurringExpenses,
      payrollRuns,
    ] = await Promise.all([
      this.prisma.bankAccount.findMany({ where: { isActive: true } }),
      this.prisma.pettyCashAccount.findMany(),
      this.prisma.customerInvoice.findMany({ include: { customer: { select: { name: true } } } }),
      this.prisma.vendorInvoice.findMany({ include: { vendor: { select: { companyName: true } } } }),
      this.prisma.companyExpense.findMany(),
      this.prisma.expenseClaim.findMany(),
      this.prisma.budget.findMany(),
      this.prisma.recurringExpense.findMany({ where: { status: 'ACTIVE' } }),
      this.prisma.payrollRun.findMany({ orderBy: { periodStart: 'desc' }, take: 6 }),
    ]);

    // Cash & Bank
    const totalBankBalance = bankAccounts.reduce((s, b) => s + Number(b.currentBalance), 0);
    const totalPettyCash = pettyCashAccounts.reduce((s, p) => s + Number(p.currentBalance), 0);
    const totalCashAndBank = Number((totalBankBalance + totalPettyCash).toFixed(2));

    // Revenue (Accrual from Customer Invoices) vs Cash Collected
    const totalRevenue = customerInvoices.reduce((s, inv) => s + Number(inv.subtotalAmount), 0);
    const cashCollectedFromCustomers = customerInvoices.reduce(
      (s, inv) => s + Number(inv.paidAmount),
      0,
    );
    const accountsReceivable = customerInvoices
      .filter((inv) => inv.status !== CustomerInvoiceStatus.PAID)
      .reduce((s, inv) => s + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)), 0);

    // Operating Expenses (Accrual: Vendor Invoices + Company Expenses + Approved/Paid Claims + Payroll)
    const vendorSpend = vendorInvoices.reduce((s, v) => s + Number(v.subtotalAmount), 0);
    const companyOpsSpend = companyExpenses.reduce((s, c) => s + Number(c.amount), 0);
    const recognizedClaimStatuses: ExpenseClaimStatus[] = [
      ExpenseClaimStatus.APPROVED,
      ExpenseClaimStatus.PAYMENT_PROCESSING,
      ExpenseClaimStatus.PAID,
    ];
    const employeeReimbursementSpend = expenseClaims
      .filter((c) => recognizedClaimStatuses.includes(c.status))
      .reduce((s, c) => s + Number(c.baseAmount), 0);
    const latestPayroll = payrollRuns[0] ?? null;
    const latestPayrollCost = latestPayroll
      ? Number(latestPayroll.totalGross) + Number(latestPayroll.totalEmployerContributions)
      : 0;

    const totalOperatingExpenses = Number(
      (vendorSpend + companyOpsSpend + employeeReimbursementSpend + latestPayrollCost).toFixed(2),
    );
    const netProfit = Number((totalRevenue - totalOperatingExpenses).toFixed(2));

    // Accounts Payable (Unpaid Vendor Invoices + Unpaid Company Expenses + Unpaid Approved Claims)
    const unpaidVendorInvoices = vendorInvoices.filter(
      (v) => v.status !== VendorInvoiceStatus.PAID,
    );
    const unpaidCompanyExpenses = companyExpenses.filter((c) => c.paymentStatus !== 'PAID');
    const unpaidApprovedClaims = expenseClaims.filter(
      (c) =>
        c.status === ExpenseClaimStatus.APPROVED ||
        c.status === ExpenseClaimStatus.PAYMENT_PROCESSING,
    );

    const accountsPayable = Number(
      (
        unpaidVendorInvoices.reduce(
          (s, v) => s + Math.max(0, Number(v.totalAmount) - Number(v.paidAmount)),
          0,
        ) +
        unpaidCompanyExpenses.reduce((s, c) => s + Number(c.amount), 0) +
        unpaidApprovedClaims.reduce((s, c) => s + Number(c.baseAmount), 0)
      ).toFixed(2),
    );

    // Expense Breakdown by Category
    const categoryMap = new Map<string, number>();
    for (const c of companyExpenses) {
      categoryMap.set(c.category, (categoryMap.get(c.category) ?? 0) + Number(c.amount));
    }
    if (vendorSpend > 0) {
      categoryMap.set('Vendor / Procurement', (categoryMap.get('Vendor / Procurement') ?? 0) + vendorSpend);
    }
    if (employeeReimbursementSpend > 0) {
      categoryMap.set(
        'Employee Reimbursements',
        (categoryMap.get('Employee Reimbursements') ?? 0) + employeeReimbursementSpend,
      );
    }
    if (latestPayrollCost > 0) {
      categoryMap.set('Payroll & Statutory', (categoryMap.get('Payroll & Statutory') ?? 0) + latestPayrollCost);
    }
    const expenseBreakdown = Array.from(categoryMap.entries()).map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
    }));

    // Budget Summary
    const budgetComparison = budgets.map((b) => ({
      code: b.code,
      name: b.name,
      approved: Number(b.approvedAmount),
      actual: Number(b.actualAmount),
      committed: Number(b.committedAmount),
      available: Number(
        (Number(b.approvedAmount) - Number(b.actualAmount) - Number(b.committedAmount)).toFixed(2),
      ),
    }));

    const overspendingBudgets = budgetComparison.filter((b) => b.available < 0);

    const pendingClaimStatuses: ExpenseClaimStatus[] = [
      ExpenseClaimStatus.SUBMITTED,
      ExpenseClaimStatus.MANAGER_REVIEW,
      ExpenseClaimStatus.DEPT_APPROVAL,
      ExpenseClaimStatus.FINANCE_REVIEW,
    ];
    const pendingExpenseApprovalsCount = expenseClaims.filter((c) =>
      pendingClaimStatuses.includes(c.status),
    ).length;

    const monthlyRecurringTotal = recurringExpenses.reduce(
      (s, r) => s + Number(r.expectedAmount),
      0,
    );

    return {
      summary: {
        totalCashAndBank,
        totalRevenue,
        totalOperatingExpenses,
        netProfit,
        accountsReceivable,
        accountsPayable,
        cashCollectedFromCustomers,
        latestPayrollCost,
        monthlyRecurringTotal,
        pendingExpenseApprovalsCount,
        unpaidVendorInvoicesCount: unpaidVendorInvoices.length,
        overspendingCount: overspendingBudgets.length,
      },
      charts: {
        expenseBreakdown,
        budgetComparison,
        payrollTrend: [...payrollRuns].reverse().map((r) => ({
          period: r.runCode,
          gross: Number(r.totalGross),
          employerContrib: Number(r.totalEmployerContributions),
        })),
      },
      upcomingObligations: [
        ...unpaidVendorInvoices.map((v) => ({
          id: v.id,
          type: 'VENDOR_INVOICE',
          title: `${v.vendor.companyName} (${v.invoiceNumber})`,
          dueDate: v.dueDate,
          amount: Number(v.totalAmount) - Number(v.paidAmount),
          status: v.status,
        })),
        ...unpaidCompanyExpenses.map((c) => ({
          id: c.id,
          type: 'COMPANY_EXPENSE',
          title: c.description,
          dueDate: c.dueDate ?? c.invoiceDate,
          amount: Number(c.amount),
          status: c.paymentStatus,
        })),
      ],
    };
  }
}
