import { apiClient } from './api';

export interface CostCenterItem {
  id: string;
  code: string;
  name: string;
  departmentId?: string | null;
  projectId?: string | null;
  branchLocation?: string | null;
  isActive: boolean;
}

export interface BudgetItem {
  id: string;
  code: string;
  name: string;
  fiscalYear: number;
  periodType: string;
  scopeType: string;
  currency: string;
  approvedAmount: number;
  actualAmount: number;
  committedAmount: number;
  availableAmount: number;
  utilizationPercent: number;
  status: 'DRAFT' | 'APPROVED' | 'FROZEN' | 'CLOSED';
  costCenter?: { id: string; code: string; name: string } | null;
}

export interface ExpenseCategoryItem {
  id: string;
  code: string;
  name: string;
  glAccountCode: string;
  requiresItApproval: boolean;
}

export interface ExpenseClaimItemRow {
  id: string;
  categoryId: string;
  description: string;
  transactionDate: string;
  amount: string | number;
  taxAmount: string | number;
  merchant?: string | null;
  paymentMethod: string;
  receiptUrl?: string | null;
  policyCompliant: boolean;
  policyNote?: string | null;
  category: { id: string; code: string; name: string };
}

export interface ExpenseClaim {
  id: string;
  claimNumber: string;
  employeeId: string;
  tripReference?: string | null;
  purpose: string;
  justification?: string | null;
  expensePeriodStart: string;
  expensePeriodEnd: string;
  currency: string;
  totalAmount: string | number;
  baseAmount: string | number;
  status: string;
  submittedAt?: string | null;
  approvedAt?: string | null;
  paidAt?: string | null;
  paymentReference?: string | null;
  costCenter?: { id: string; code: string; name: string } | null;
  items: ExpenseClaimItemRow[];
}

export async function getCostCenters(): Promise<CostCenterItem[]> {
  const res = await apiClient.get<{ success: boolean; costCenters: CostCenterItem[] }>(
    '/finance/cost-centers',
  );
  return res.data.costCenters;
}

export async function getBudgets(fiscalYear?: number): Promise<BudgetItem[]> {
  const res = await apiClient.get<{ success: boolean; budgets: BudgetItem[] }>('/finance/budgets', {
    params: fiscalYear ? { fiscalYear } : undefined,
  });
  return res.data.budgets;
}

export async function createBudget(payload: {
  code: string;
  name: string;
  fiscalYear: number;
  costCenterId?: string;
  approvedAmount: number;
}) {
  const res = await apiClient.post('/finance/budgets', payload);
  return res.data;
}

export async function toggleFreezeBudget(id: string, freeze: boolean) {
  const res = await apiClient.post(`/finance/budgets/${id}/freeze`, { freeze });
  return res.data;
}

export async function getExpenseCategories(): Promise<ExpenseCategoryItem[]> {
  const res = await apiClient.get<{ success: boolean; categories: ExpenseCategoryItem[] }>(
    '/expenses/categories',
  );
  return res.data.categories;
}

export async function getMyExpenseClaims(): Promise<ExpenseClaim[]> {
  const res = await apiClient.get<{ success: boolean; claims: ExpenseClaim[] }>(
    '/expenses/my-claims',
  );
  return res.data.claims;
}

export async function getPendingExpenseApprovals(): Promise<ExpenseClaim[]> {
  const res = await apiClient.get<{ success: boolean; claims: ExpenseClaim[] }>(
    '/expenses/pending-approvals',
  );
  return res.data.claims;
}

export async function getFinanceExpenseQueue(): Promise<ExpenseClaim[]> {
  const res = await apiClient.get<{ success: boolean; claims: ExpenseClaim[] }>(
    '/expenses/finance-queue',
  );
  return res.data.claims;
}

export async function createExpenseClaim(payload: {
  costCenterId?: string;
  tripReference?: string;
  purpose: string;
  justification?: string;
  expensePeriodStart: string;
  expensePeriodEnd: string;
  items: Array<{
    categoryId: string;
    description: string;
    transactionDate: string;
    amount: number;
    merchant?: string;
    paymentMethod?: string;
    receiptUrl?: string;
  }>;
}) {
  const res = await apiClient.post<{ success: boolean; claim: ExpenseClaim }>(
    '/expenses/claims',
    payload,
  );
  return res.data.claim;
}

export async function submitExpenseClaim(id: string) {
  const res = await apiClient.post(`/expenses/claims/${id}/submit`);
  return res.data;
}

export async function approveExpenseClaim(id: string, comment?: string) {
  const res = await apiClient.post(`/expenses/claims/${id}/approve`, { comment });
  return res.data;
}

export async function returnExpenseClaim(id: string, comment?: string) {
  const res = await apiClient.post(`/expenses/claims/${id}/return`, { comment });
  return res.data;
}

export async function rejectExpenseClaim(id: string, comment?: string) {
  const res = await apiClient.post(`/expenses/claims/${id}/reject`, { comment });
  return res.data;
}

export async function markExpensePaid(id: string, paymentReference: string) {
  const res = await apiClient.post(`/expenses/claims/${id}/mark-paid`, { paymentReference });
  return res.data;
}
