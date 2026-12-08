import { apiClient as api } from './api';

export interface OnboardingTaskItem {
  id: string;
  caseId: string;
  title: string;
  description: string | null;
  phase: string;
  ownerRole: string;
  actionType: string;
  dueDate: string;
  status: string;
  requiresReviewer: boolean;
}

export interface OnboardingCaseItem {
  id: string;
  caseNumber: string;
  candidateName: string;
  candidateEmail: string;
  joiningDate: string;
  status: string;
  buddyId: string | null;
  employeeId: string | null;
  tasks: OnboardingTaskItem[];
  policyAcks: Array<{ id: string; policyTitle: string; acknowledgedAt: string }>;
}

export interface OnboardingTemplateItem {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  versions: Array<{
    id: string;
    version: number;
    status: string;
    tasks: Array<{ id: string; title: string; phase: string; ownerRole: string; dueOffsetDays: number }>;
  }>;
}

export const getOnboardingOverview = () =>
  api.get<{ success: boolean; data: Record<string, number> }>('/onboarding/overview');

export const listOnboardingTemplates = () =>
  api.get<{ success: boolean; data: OnboardingTemplateItem[] }>('/onboarding/templates');

export const listOnboardingCases = () =>
  api.get<{ success: boolean; data: OnboardingCaseItem[] }>('/onboarding/cases');

export const createOnboardingCase = (body: {
  candidateName: string;
  candidateEmail: string;
  joiningDate: string;
}) => api.post('/onboarding/cases', body);

export const issuePreboardingLink = (caseId: string) =>
  api.post<{ success: boolean; data: { portalUrl: string; token: string } }>(
    `/onboarding/cases/${caseId}/preboarding-link`,
  );

export const assignOnboardingBuddy = (caseId: string, buddyId: string) =>
  api.post(`/onboarding/cases/${caseId}/buddy`, { buddyId });

export const completeOnboardingTask = (taskId: string, comments?: string) =>
  api.post(`/onboarding/tasks/${taskId}/complete`, { comments });

export const reviewOnboardingTask = (taskId: string, approved: boolean) =>
  api.post(`/onboarding/tasks/${taskId}/review`, { approved });

export const getMyOnboarding = () =>
  api.get<{ success: boolean; data: OnboardingCaseItem | null }>('/onboarding/me');

// Public pre-boarding portal
export const getPreboardingPortal = (token: string) =>
  api.get(`/preboarding/portal?token=${encodeURIComponent(token)}`);

export const savePreboardingProfile = (token: string, body: Record<string, unknown>) =>
  api.patch(`/preboarding/profile?token=${encodeURIComponent(token)}`, body);

export const acknowledgePreboardingPolicy = (token: string, policyTitle: string) =>
  api.post(`/preboarding/acknowledge-policy?token=${encodeURIComponent(token)}`, { policyTitle });
