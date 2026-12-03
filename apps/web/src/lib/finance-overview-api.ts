import { apiClient } from './api';

export interface FinanceOverviewData {
  summary: {
    totalCashAndBank: number;
    totalRevenue: number;
    totalOperatingExpenses: number;
    netProfit: number;
    accountsReceivable: number;
    accountsPayable: number;
    cashCollectedFromCustomers: number;
    latestPayrollCost: number;
    monthlyRecurringTotal: number;
    pendingExpenseApprovalsCount: number;
    unpaidVendorInvoicesCount: number;
    overspendingCount: number;
  };
  charts: {
    expenseBreakdown: Array<{ category: string; amount: number }>;
    budgetComparison: Array<{
      code: string;
      name: string;
      approved: number;
      actual: number;
      committed: number;
      available: number;
    }>;
    payrollTrend: Array<{ period: string; gross: number; employerContrib: number }>;
  };
  upcomingObligations: Array<{
    id: string;
    type: string;
    title: string;
    dueDate: string;
    amount: number;
    status: string;
  }>;
}

export async function getFinanceOverview(): Promise<FinanceOverviewData> {
  const res = await apiClient.get<{ success: boolean; data: FinanceOverviewData }>(
    '/finance/overview',
  );
  return res.data.data;
}

export async function getVendors() {
  const res = await apiClient.get('/finance/ops/vendors');
  return res.data.vendors as any[];
}

export async function getVendorInvoices() {
  const res = await apiClient.get('/finance/ops/vendor-invoices');
  return res.data.vendorInvoices as any[];
}

export async function verifyVendorInvoiceMatch(id: string) {
  const res = await apiClient.post(`/finance/ops/vendor-invoices/${id}/verify-match`);
  return res.data;
}

export async function payVendorInvoice(id: string) {
  const res = await apiClient.post(`/finance/ops/vendor-invoices/${id}/pay`);
  return res.data;
}

export async function getCompanyExpenses() {
  const res = await apiClient.get('/finance/ops/company-expenses');
  return res.data.companyExpenses as any[];
}

export async function getRecurringExpenses() {
  const res = await apiClient.get('/finance/ops/recurring');
  return res.data.recurringExpenses as any[];
}

export async function getCardsAndCash() {
  const res = await apiClient.get('/finance/ops/cards-cash');
  return res.data as { cards: any[]; advances: any[]; pettyCash: any[] };
}

export async function getBankAndReceivables() {
  const res = await apiClient.get('/finance/ops/bank-receivables');
  return res.data as { bankAccounts: any[]; customers: any[]; customerInvoices: any[] };
}

export async function getJournals() {
  const res = await apiClient.get('/finance/journals');
  return res.data.journals as any[];
}
