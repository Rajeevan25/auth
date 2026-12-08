import { apiClient as api } from './api';

export interface LoanProductItem {
  id: string;
  code: string;
  name: string;
  category: string;
  interestMethod: string;
  annualInterestRate: string;
  minAmount: string;
  maxAmount: string;
  maxInstallments: number;
  excludeProbation: boolean;
}

export interface LoanApplicationItem {
  id: string;
  applicationNumber: string;
  employeeId: string;
  requestedAmount: string;
  installments: number;
  purpose: string;
  status: string;
  signatureReqId: string | null;
  createdAt: string;
  product: LoanProductItem;
  employee?: { id: string; name: string; email: string } | null;
}

export interface LoanAccountItem {
  id: string;
  accountNumber: string;
  employeeId: string;
  principal: string;
  monthlyInstallment: string;
  outstandingBalance: string;
  status: string;
  disbursedAt: string | null;
  product: LoanProductItem;
  employee?: { id: string; name: string; email: string } | null;
  schedule: Array<{
    id: string;
    installmentNumber: number;
    dueDate: string;
    principalDue: string;
    interestDue: string;
    totalDue: string;
    amountPaid: string;
    status: string;
  }>;
  ledger: Array<{
    id: string;
    entryType: string;
    amount: string;
    balanceAfter: string;
    note: string | null;
    createdAt: string;
  }>;
}

export const getLoansOverview = () =>
  api.get<{ success: boolean; data: Record<string, number> }>('/loans/overview');

export const listLoanProducts = () =>
  api.get<{ success: boolean; data: LoanProductItem[] }>('/loans/products');

export const createLoanProduct = (body: {
  code: string;
  name: string;
  category: string;
  interestMethod: string;
  annualInterestRate?: number;
  maxAmount: number;
  maxInstallments?: number;
}) => api.post('/loans/products', body);

export const listLoanApplications = () =>
  api.get<{ success: boolean; data: LoanApplicationItem[] }>('/loans/applications');

export const applyForLoan = (body: {
  productId: string;
  requestedAmount: number;
  installments: number;
  purpose: string;
}) => api.post('/loans/applications', body);

export const disburseLoan = (
  applicationId: string,
  body: { disbursementRef: string; firstDueDate: string },
) => api.post(`/loans/applications/${applicationId}/disburse`, body);

export const listLoanAccounts = () =>
  api.get<{ success: boolean; data: LoanAccountItem[] }>('/loans/accounts');

export const generateLoanPayrollDeductions = (periodStart: string, periodEnd: string) =>
  api.post('/loans/generate-payroll-deductions', { periodStart, periodEnd });
