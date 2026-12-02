import { apiClient } from './api';

export type PayrollFrequency = 'MONTHLY' | 'WEEKLY' | 'BIWEEKLY';
export type PayrollPaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'MANUAL_CHEQUE';
export type PayrollRunStatus =
  | 'DRAFT'
  | 'CALCULATING'
  | 'UNDER_REVIEW'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PAYMENT_PROCESSING'
  | 'PAID'
  | 'FINALIZED'
  | 'CANCELLED';
export type PayslipPaymentStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';
export type SalaryComponentCategory = 'EARNING' | 'DEDUCTION' | 'EMPLOYER_CONTRIBUTION';

export interface PayslipLineItemDto {
  id: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  amount: string | number;
  notes?: string | null;
}

export interface PayslipDto {
  id: string;
  payrollRunId: string;
  userId: string;
  payslipNumber: string;
  version: number;
  parentPayslipId?: string | null;
  isLatestVersion: boolean;
  reissueReason?: string | null;
  employeeCode?: string | null;
  employeeName: string;
  designationName?: string | null;
  departmentName?: string | null;
  branchName?: string | null;
  employmentType?: string | null;
  joiningDate?: string | null;
  maskedBankAccount?: string | null;
  workingDays: string | number;
  paidLeaveDays: string | number;
  unpaidLeaveDays: string | number;
  absentDays: string | number;
  approvedOvertimeMinutes: number;
  basicSalary: string | number;
  totalAllowances: string | number;
  overtimePay: string | number;
  bonusPay: string | number;
  grossEarnings: string | number;
  totalDeductions: string | number;
  netSalary: string | number;
  employerContributions: string | number;
  paymentStatus: PayslipPaymentStatus;
  isPublished: boolean;
  publishedAt?: string | null;
  createdAt: string;
  payrollRun?: {
    id: string;
    runCode: string;
    frequency: PayrollFrequency;
    periodStart: string;
    periodEnd: string;
    paymentDate: string;
    status: PayrollRunStatus;
  };
  lineItems: PayslipLineItemDto[];
}

export interface MyPayrollOverviewDto {
  currentMonthlyGross: number;
  latestNetSalary: number;
  totalAllowances: number;
  totalDeductions: number;
  latestPaymentDate: string | null;
  currentPayrollStatus: PayrollRunStatus | null;
  latestPayslip: PayslipDto | null;
  ytdEarnings: number;
  ytdDeductions: number;
  ytdNet: number;
}

export interface AnnualSalarySummaryDto {
  year: number;
  monthsCount: number;
  totalBasic: number;
  totalAllowances: number;
  totalOvertime: number;
  totalBonus: number;
  totalGross: number;
  totalEmployeeEpf: number;
  totalApitTax: number;
  totalUnpaidLeave: number;
  totalDeductions: number;
  totalNet: number;
  totalEmployerContributions: number;
  monthlyBreakdown: PayslipDto[];
}

export interface SalaryStructureDto {
  id: string;
  userId: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'SUPERSEDED';
  structureType: 'PROBATIONARY' | 'PERMANENT' | 'CONTRACT';
  basicSalary: string | number;
  grossSalary: string | number;
  currency: string;
  revisionReason: string;
  notes?: string | null;
  grade?: { id: string; code: string; name: string } | null;
  band?: { id: string; name: string; minAmount?: string | number; maxAmount?: string | number } | null;
  user?: {
    id: string;
    name: string;
    email: string;
    department?: { id: string; name: string } | null;
    designation?: { id: string; name: string; code: string } | null;
    profile?: { employeeCode?: string | null; employmentType?: string | null } | null;
  };
  items: Array<{
    id: string;
    componentId: string;
    amount: string | number;
    component: {
      id: string;
      code: string;
      name: string;
      category: SalaryComponentCategory;
      isTaxable: boolean;
      isEpfEtfLiable: boolean;
    };
  }>;
}

export interface EmployeePayrollProfileDto {
  id: string;
  userId: string;
  bankName?: string | null;
  bankBranch?: string | null;
  accountHolderName?: string | null;
  accountNumberMasked?: string | null;
  taxIdentificationNumber?: string | null;
  statutoryNumber?: string | null;
  taxStatus: string;
  paymentMethod: PayrollPaymentMethod;
  payFrequency: PayrollFrequency;
  isProbationary: boolean;
  probationEndDate?: string | null;
}

export const formatLkr = (amount: string | number | undefined | null): string => {
  const num = Number(amount ?? 0);
  return `LKR ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// ── Employee My Space APIs ───────────────────────────────────────────────────

export async function getMyPayrollOverview(): Promise<MyPayrollOverviewDto> {
  const { data } = await apiClient.get('/payroll/payslips/my/overview');
  return data.overview;
}

export async function listMyPayslips(params?: {
  year?: number;
  month?: number;
  paymentStatus?: PayslipPaymentStatus;
  search?: string;
  includeHistory?: boolean;
}): Promise<PayslipDto[]> {
  const { data } = await apiClient.get('/payroll/payslips/my', { params });
  return data.payslips;
}

export async function getMyPayslipDetail(id: string): Promise<{
  payslip: PayslipDto;
  versions: Array<{
    id: string;
    version: number;
    isLatestVersion: boolean;
    reissueReason?: string | null;
    netSalary: string | number;
    createdAt: string;
  }>;
}> {
  const { data } = await apiClient.get(`/payroll/payslips/my/${id}`);
  return data;
}

export async function getMyAnnualSummary(year: number): Promise<AnnualSalarySummaryDto> {
  const { data } = await apiClient.get(`/payroll/payslips/my/annual/${year}`);
  return data.summary;
}

export async function getMySalaryBreakdown(): Promise<{
  structure: SalaryStructureDto | null;
  profile: EmployeePayrollProfileDto | null;
}> {
  const { data } = await apiClient.get('/payroll/salaries/my');
  return data;
}

// ── HR & Finance Payroll APIs ────────────────────────────────────────────────

export async function getPayrollConfig() {
  const { data } = await apiClient.get('/payroll/config');
  return data.config;
}

export async function updatePayrollConfig(payload: Record<string, unknown>) {
  const { data } = await apiClient.patch('/payroll/config', payload);
  return data.config;
}

export async function listSalaryComponents(includeInactive = false) {
  const { data } = await apiClient.get('/payroll/config/components', {
    params: { includeInactive },
  });
  return data.components;
}

export async function upsertSalaryComponent(payload: Record<string, unknown>) {
  const { data } = await apiClient.post('/payroll/config/components', payload);
  return data.component;
}

export async function listSalaryGrades() {
  const { data } = await apiClient.get('/payroll/config/grades');
  return data.grades;
}

export async function listTaxSlabSets() {
  const { data } = await apiClient.get('/payroll/config/tax-slabs');
  return data.taxSlabSets;
}

export async function listEmployeeSalaries(status?: string): Promise<SalaryStructureDto[]> {
  const { data } = await apiClient.get('/payroll/salaries', { params: { status } });
  return data.structures;
}

export async function getUserSalaryHistory(userId: string): Promise<SalaryStructureDto[]> {
  const { data } = await apiClient.get(`/payroll/salaries/${userId}/history`);
  return data.history ?? data.structures ?? [];
}

export async function createSalaryStructure(payload: Record<string, unknown>) {
  const { data } = await apiClient.post('/payroll/salaries', payload);
  return data.structure;
}

export async function listPayrollRuns(status?: PayrollRunStatus) {
  const { data } = await apiClient.get('/payroll/runs', { params: { status } });
  return data.runs;
}

export async function getPayrollRunDetail(id: string) {
  const { data } = await apiClient.get(`/payroll/runs/${id}`);
  return data.run;
}

export async function createPayrollRun(payload: {
  frequency: PayrollFrequency;
  periodStart: string;
  periodEnd: string;
  leaveCutoffDate: string;
  paymentDate: string;
  notes?: string;
}) {
  const { data } = await apiClient.post('/payroll/runs', payload);
  return data.run;
}

export async function transitionPayrollRun(
  id: string,
  action:
    | 'calculate'
    | 'submit-approval'
    | 'return'
    | 'approve'
    | 'initiate-payment'
    | 'mark-paid'
    | 'finalize'
    | 'cancel',
  comment?: string,
) {
  const { data } = await apiClient.post(`/payroll/runs/${id}/${action}`, { comment });
  return data.run;
}

export async function listHrPayslips(params?: { runId?: string; userId?: string }): Promise<PayslipDto[]> {
  const { data } = await apiClient.get('/payroll/payslips', { params });
  return data.payslips;
}

export async function publishRunPayslips(runId: string) {
  const { data } = await apiClient.post(`/payroll/payslips/run/${runId}/publish`);
  return data;
}

export async function reissuePayslip(
  payslipId: string,
  payload: {
    reissueReason: string;
    publishImmediately: boolean;
    lineItems: Array<{
      code: string;
      name: string;
      category: SalaryComponentCategory;
      amount: number;
      notes?: string | null;
    }>;
  },
) {
  const { data } = await apiClient.post(`/payroll/payslips/${payslipId}/reissue`, payload);
  return data.payslip;
}

export async function getIntegrationSummary(params: {
  periodStart: string;
  periodEnd: string;
  leaveCutoffDate?: string;
}) {
  const { data } = await apiClient.get('/payroll/integration/summary', { params });
  return data;
}

export async function getManagerVerificationSummary(params: {
  periodStart: string;
  periodEnd: string;
  leaveCutoffDate?: string;
}) {
  const { data } = await apiClient.get('/payroll/integration/manager/verification', { params });
  return data;
}

export async function listPayrollAdjustments() {
  const { data } = await apiClient.get('/payroll/integration/adjustments');
  return data.adjustments;
}

export async function createPayrollAdjustment(payload: Record<string, unknown>) {
  const { data } = await apiClient.post('/payroll/integration/adjustments', payload);
  return data.adjustment;
}

// ── Payment Batches & Reports APIs ───────────────────────────────────────────

export async function listPaymentBatches(runId?: string) {
  const { data } = await apiClient.get('/payroll/payments/batches', { params: { runId } });
  return data.batches;
}

export async function createPaymentBatch(runId: string, paymentMethod: PayrollPaymentMethod) {
  const { data } = await apiClient.post(`/payroll/payments/runs/${runId}/batches`, {
    paymentMethod,
  });
  return data.batch;
}

export async function exportPaymentBatchCsv(batchId: string): Promise<{
  filename: string;
  csv: string;
}> {
  const { data } = await apiClient.get(`/payroll/payments/batches/${batchId}/export-csv`);
  return { filename: data.filename, csv: data.csv };
}

export async function reconcilePaymentBatch(batchId: string) {
  const { data } = await apiClient.post(`/payroll/payments/batches/${batchId}/reconcile`);
  return data.batch;
}

export async function getPayrollSummaryReport(year?: number) {
  const { data } = await apiClient.get('/payroll/reports/summary', { params: { year } });
  return data;
}

export async function getDepartmentCostReport(runId?: string) {
  const { data } = await apiClient.get('/payroll/reports/departments', { params: { runId } });
  return data;
}

export async function getStatutoryFilingReport(runId: string) {
  const { data } = await apiClient.get(`/payroll/reports/statutory/${runId}`);
  return data;
}

