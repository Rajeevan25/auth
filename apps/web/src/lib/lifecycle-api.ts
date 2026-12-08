import { apiClient as api } from './api';

export interface LegalEntityItem {
  id: string;
  code: string;
  legalName: string;
  tradingName: string | null;
  registrationNo: string | null;
  taxId: string | null;
  epfEmployerNo: string | null;
  etfEmployerNo: string | null;
  country: string;
  baseCurrency: string;
  timezone: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface EmployeeCategoryItem {
  id: string;
  code: string;
  name: string;
  legalEntityId: string | null;
  description: string | null;
}

export interface EmploymentRecordItem {
  id: string;
  employeeId: string;
  legalEntityId: string;
  departmentId: string | null;
  designationId: string | null;
  gradeId: string | null;
  managerId: string | null;
  branchId: string | null;
  employmentType: string;
  employeeCategoryId: string | null;
  employmentStatus: string;
  assignmentType: 'PRIMARY' | 'TEMPORARY' | 'SECONDMENT';
  validFrom: string;
  validTo: string | null;
  sourceEventId: string | null;
  legalEntity?: { id: string; code: string; legalName: string };
}

export interface LifecycleEventItem {
  id: string;
  eventNumber: string;
  employeeId: string;
  legalEntityId: string | null;
  eventType: string;
  effectiveDate: string;
  endDate: string | null;
  status: string;
  previousJson: Record<string, unknown> | null;
  proposedJson: Record<string, unknown>;
  reason: string | null;
  approvalInstanceId: string | null;
  serviceContinuity: string | null;
  failureReason: string | null;
  createdAt: string;
  employee?: {
    id: string;
    name: string;
    email: string;
    profile?: { employeeCode: string | null } | null;
  };
  legalEntity?: { id: string; code: string; legalName: string } | null;
}

export const listLegalEntities = (includeInactive = false) =>
  api.get<{ success: boolean; data: LegalEntityItem[] }>(
    `/legal-entities?includeInactive=${includeInactive}`,
  );

export const createLegalEntity = (body: Partial<LegalEntityItem> & { code: string; legalName: string }) =>
  api.post<{ success: boolean; data: LegalEntityItem }>('/legal-entities', body);

export const listEmployeeCategories = () =>
  api.get<{ success: boolean; data: EmployeeCategoryItem[] }>('/legal-entities/categories/list');

export const createEmployeeCategory = (body: { code: string; name: string; legalEntityId?: string }) =>
  api.post<{ success: boolean; data: EmployeeCategoryItem }>('/legal-entities/categories', body);

export const getEmployeeRecords = (employeeId: string, asOf?: string) =>
  api.get<{ success: boolean; data: EmploymentRecordItem[] }>(
    `/lifecycle/employees/${employeeId}/records${asOf ? `?asOf=${encodeURIComponent(asOf)}` : ''}`,
  );

export const getEmployeeTimeline = (employeeId: string) =>
  api.get<{
    success: boolean;
    data: { records: EmploymentRecordItem[]; events: LifecycleEventItem[] };
  }>(`/lifecycle/employees/${employeeId}/timeline`);

export const listLifecycleEvents = (params?: {
  status?: string;
  futureOnly?: boolean;
  legalEntityId?: string;
}) => {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.futureOnly) qs.set('futureOnly', 'true');
  if (params?.legalEntityId) qs.set('legalEntityId', params.legalEntityId);
  return api.get<{ success: boolean; data: LifecycleEventItem[] }>(
    `/lifecycle/events?${qs.toString()}`,
  );
};

export const createLifecycleEvent = (body: {
  employeeId: string;
  eventType: string;
  effectiveDate: string;
  endDate?: string;
  proposed: Record<string, unknown>;
  reason?: string;
  serviceContinuity?: 'CONTINUOUS' | 'NEW_SERVICE';
  settlementMode?: 'NONE' | 'SETTLE_IN_SOURCE_ENTITY';
}) => api.post<{ success: boolean; data: LifecycleEventItem }>('/lifecycle/events', body);

export const submitLifecycleEvent = (id: string) =>
  api.post<{ success: boolean; data: LifecycleEventItem }>(`/lifecycle/events/${id}/submit`);

export const cancelLifecycleEvent = (id: string) =>
  api.post<{ success: boolean; data: LifecycleEventItem }>(`/lifecycle/events/${id}/cancel`);

export const retryApplyLifecycleEvent = (id: string) =>
  api.post<{ success: boolean; data: LifecycleEventItem }>(`/lifecycle/events/${id}/apply`);

// ── Phase 2: Probation, Promotions & Transfers ─────────────────────────────

export interface ProbationReviewItem {
  id: string;
  recordId: string;
  milestoneLabel: string;
  reviewType: string;
  dueDate: string;
  status: string;
  performanceRating: number | null;
  recommendation: string | null;
  managerAssessment: { summary?: string; skills?: string; conduct?: string } | null;
  hrAssessment: { notes?: string } | null;
  employee?: { id: string; name: string; email: string } | null;
}

export interface ProbationRecordItem {
  id: string;
  employeeId: string;
  legalEntityId: string;
  startDate: string;
  originalEndDate: string;
  currentEndDate: string;
  status: string;
  extensionsCount: number;
  finalDecision: string | null;
  decisionNotes: string | null;
  approvalInstanceId: string | null;
  generatedDocumentId: string | null;
  policy?: { id: string; name: string; maxExtensions: number } | null;
  reviews: ProbationReviewItem[];
  employee?: {
    id: string;
    name: string;
    email: string;
    department?: { name: string } | null;
    designation?: { name: string } | null;
    manager?: { name: string } | null;
    profile?: { employeeCode: string | null } | null;
  } | null;
}

export interface ProbationPolicyItem {
  id: string;
  name: string;
  durationMonths: number;
  reviewScheduleDays: number[];
  maxExtensions: number;
  maxExtensionMonths: number;
  isDefault: boolean;
}

export interface SalaryGradeItem {
  id: string;
  code: string;
  name: string;
  rank: number;
  minSalary: string;
  midSalary: string;
  maxSalary: string;
  currency: string;
}

export const getProbationOverview = () =>
  api.get<{
    success: boolean;
    data: { active: number; extended: number; confirmed: number; dueSoon: number; overdueReviews: number };
  }>('/probation/overview');

export const listProbationPolicies = () =>
  api.get<{ success: boolean; data: ProbationPolicyItem[] }>('/probation/policies');

export const createProbationPolicy = (body: {
  name: string;
  durationMonths?: number;
  maxExtensions?: number;
  isDefault?: boolean;
}) => api.post('/probation/policies', body);

export const listProbationRecords = (status?: string) =>
  api.get<{ success: boolean; data: ProbationRecordItem[] }>(
    `/probation/records${status ? `?status=${status}` : ''}`,
  );

export const startProbation = (body: { employeeId: string; startDate?: string; durationMonths?: number }) =>
  api.post('/probation/records/start', body);

export const listUpcomingProbationReviews = (days = 30) =>
  api.get<{ success: boolean; data: ProbationReviewItem[] }>(`/probation/reviews/upcoming?days=${days}`);

export const submitManagerProbationAssessment = (
  reviewId: string,
  body: {
    summary: string;
    skills?: string;
    conduct?: string;
    performanceRating: number;
    recommendation: 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM' | 'OTHER';
    extensionMonths?: number;
  },
) => api.post(`/probation/reviews/${reviewId}/manager-assessment`, body);

export const submitHrProbationReview = (
  reviewId: string,
  body: {
    notes: string;
    recommendation: 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM' | 'OTHER';
    extensionMonths?: number;
  },
) => api.post(`/probation/reviews/${reviewId}/hr-review`, body);

export const decideProbation = (
  recordId: string,
  body: {
    decision: 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM' | 'OTHER';
    notes?: string;
    extensionMonths?: number;
  },
) => api.post(`/probation/records/${recordId}/decide`, body);

export const listSalaryGrades = () =>
  api.get<{ success: boolean; data: SalaryGradeItem[] }>('/promotions-transfers/grades');

export const createPromotionRequest = (body: {
  employeeId: string;
  eventType?: 'PROMOTION' | 'GRADE_CHANGE' | 'DESIGNATION_CHANGE';
  effectiveDate: string;
  proposedDesignationId?: string;
  proposedGradeId?: string;
  proposedManagerId?: string;
  proposedDepartmentId?: string;
  proposedBasicSalary?: number;
  proposedGrossSalary?: number;
  reason: string;
  submitImmediately?: boolean;
}) => api.post('/promotions-transfers/promotions', body);

export const createTransferRequest = (body: {
  employeeId: string;
  eventType:
    | 'DEPARTMENT_TRANSFER'
    | 'BRANCH_TRANSFER'
    | 'MANAGER_CHANGE'
    | 'ENTITY_TRANSFER'
    | 'TEMPORARY_ASSIGNMENT_START'
    | 'SECONDMENT_START';
  effectiveDate: string;
  endDate?: string;
  proposedLegalEntityId?: string;
  proposedDepartmentId?: string;
  proposedManagerId?: string;
  serviceContinuity?: 'CONTINUOUS' | 'NEW_SERVICE';
  reason: string;
  submitImmediately?: boolean;
}) => api.post('/promotions-transfers/transfers', body);

export const listGeneratedLetters = (subjectType?: string) =>
  api.get<{
    success: boolean;
    data: Array<{
      id: string;
      documentNumber: string;
      employeeId: string;
      subjectType: string | null;
      status: string;
      pdfObjectId: string | null;
      createdAt: string;
      templateVersion?: { template?: { name: string; key: string } };
    }>;
  }>(`/templates/generated${subjectType ? `?subjectType=${subjectType}` : ''}`);
