import { apiClient as api } from './api';

export interface ResignationReasonItem {
  id: string;
  code: string;
  name: string;
}

export interface ResignationItem {
  id: string;
  resignationNumber: string;
  employeeId: string;
  submittedAt: string;
  proposedLwd: string;
  description: string;
  contractualNoticeDays: number;
  status: string;
  approvalInstanceId: string | null;
  reason?: { id: string; name: string };
  employee?: { id: string; name: string; email: string; department?: { name: string } | null } | null;
  exitCase?: { id: string; caseNumber: string; status: string } | null;
}

export interface ClearanceItemRow {
  id: string;
  exitCaseId: string;
  department: string;
  title: string;
  dueDate: string;
  status: string;
  comments: string | null;
  waiverReason: string | null;
}

export interface ExitCaseItem {
  id: string;
  caseNumber: string;
  employeeId: string;
  exitType: string;
  status: string;
  approvedLwd: string;
  noSettlementRequired: boolean;
  employee?: {
    id: string;
    name: string;
    email: string;
    department?: { name: string } | null;
    designation?: { name: string } | null;
  } | null;
  noticePeriod?: {
    contractualDays: number;
    requiredDays: number;
    expectedLwd: string;
    approvedLwd: string;
    waivedDays: number;
    shortfallDays: number;
    buyoutType: string;
  } | null;
  clearanceItems: ClearanceItemRow[];
  ktPlan?: {
    items: Array<{ id: string; topic: string; dueDate: string; status: string }>;
  } | null;
  exitInterview?: { id: string; completedAt: string | null; answersJson: Record<string, unknown> | null } | null;
  rehireEligibility?: { status: string; reason: string } | null;
  finalSettlement?: {
    id: string;
    settlementNumber: string;
    status: string;
    currency: string;
    totalEarnings: string;
    totalDeductions: string;
    netPayable: string;
    approvalInstanceId: string | null;
    components?: Array<{
      id: string;
      componentType: string;
      direction: 'EARNING' | 'DEDUCTION';
      description: string;
      amount: string;
      source: string;
      justification: string | null;
      status: string;
    }>;
    payment?: { paymentReference: string; paidAmount: string; paidAt: string } | null;
  } | null;
}

export const getOffboardingOverview = () =>
  api.get<{ success: boolean; data: Record<string, number> }>('/offboarding/overview');

export const listResignationReasons = () =>
  api.get<{ success: boolean; data: ResignationReasonItem[] }>('/offboarding/reasons');

export const listMyResignations = () =>
  api.get<{ success: boolean; data: ResignationItem[] }>('/offboarding/resignations/me');

export const submitResignation = (body: {
  proposedLwd: string;
  reasonId: string;
  description: string;
  employeeConfirmed: boolean;
}) => api.post('/offboarding/resignations', body);

export const withdrawResignation = (id: string, reason?: string) =>
  api.post(`/offboarding/resignations/${id}/withdraw`, { reason });

export const listAllResignations = () =>
  api.get<{ success: boolean; data: ResignationItem[] }>('/offboarding/resignations');

export const listExitCases = () =>
  api.get<{ success: boolean; data: ExitCaseItem[] }>('/offboarding/exit-cases');

export const getExitCaseById = (id: string) =>
  api.get<{ success: boolean; data: ExitCaseItem }>(`/offboarding/exit-cases/${id}`);

export const createExitCase = (body: {
  employeeId: string;
  exitType: string;
  approvedLwd: string;
  contractualDays?: number;
}) => api.post('/offboarding/exit-cases', body);

export const updateNoticePeriod = (
  exitCaseId: string,
  body: { approvedLwd?: string; waivedDays?: number; shortfallDays?: number; buyoutType?: string },
) => api.patch(`/offboarding/exit-cases/${exitCaseId}/notice`, body);

export const updateClearanceItem = (
  itemId: string,
  body: { status: 'IN_PROGRESS' | 'CLEARED' | 'NOT_APPLICABLE'; comments?: string },
) => api.patch(`/offboarding/clearance/${itemId}`, body);

export const waiveClearanceItem = (itemId: string, reason: string) =>
  api.post(`/offboarding/clearance/${itemId}/waive`, { reason });

export const addKtItem = (exitCaseId: string, body: { topic: string; dueDate: string }) =>
  api.post(`/offboarding/exit-cases/${exitCaseId}/kt`, body);

export const completeKtItem = (itemId: string) =>
  api.post(`/offboarding/kt/${itemId}/complete`);

export const submitExitInterview = (exitCaseId: string, answers: Record<string, unknown>) =>
  api.post(`/offboarding/exit-cases/${exitCaseId}/exit-interview`, { answers });

export const setRehireEligibility = (
  exitCaseId: string,
  body: { status: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'REVIEW_REQUIRED'; reason: string },
) => api.post(`/offboarding/exit-cases/${exitCaseId}/rehire-eligibility`, body);

export const closeExitCase = (exitCaseId: string) =>
  api.post(`/offboarding/exit-cases/${exitCaseId}/close`);

// Settlements
export const createOrGetSettlement = (exitCaseId: string) =>
  api.post(`/settlements/exit-case/${exitCaseId}`);

export const addSettlementComponent = (
  settlementId: string,
  body: {
    componentType: string;
    direction: 'EARNING' | 'DEDUCTION';
    description: string;
    amount: number;
    effectiveDate: string;
    legalBasis?: string;
    justification: string;
  },
) => api.post(`/settlements/${settlementId}/components`, body);

export const removeSettlementComponent = (componentId: string) =>
  api.delete(`/settlements/components/${componentId}`);

export const submitSettlementHrReview = (settlementId: string) =>
  api.post(`/settlements/${settlementId}/hr-review`);

export const verifySettlementFinance = (settlementId: string) =>
  api.post(`/settlements/${settlementId}/finance-verify`);

export const recordSettlementPayment = (
  settlementId: string,
  body: { paymentReference: string; paidAmount: number; paidAt: string },
) => api.post(`/settlements/${settlementId}/payment`, body);

export const finalizeSettlement = (settlementId: string) =>
  api.post(`/settlements/${settlementId}/finalize`);
