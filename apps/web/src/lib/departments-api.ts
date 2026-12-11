import { apiClient } from './api';
import type {
  DepartmentObjective,
  DepartmentObjectiveStatus,
  DepartmentPerformanceResponse,
  DepartmentProjectsResponse,
  DepartmentReportResponse,
  DepartmentRequest,
  DepartmentRequestStatus,
  DepartmentRequestType,
  DepartmentTreeNode,
  DepartmentWorkloadResponse,
  PendingProjectApprovalItem,
} from '../types';

export const getDepartmentTree = () =>
  apiClient.get<{ success: boolean; tree: DepartmentTreeNode[] }>('/departments/tree');

export const getDepartmentObjectives = (departmentId: string) =>
  apiClient.get<{ success: boolean; objectives: DepartmentObjective[] }>(
    `/departments/${departmentId}/objectives`,
  );

export const createDepartmentObjective = (
  departmentId: string,
  data: {
    title: string;
    description?: string | null;
    status?: DepartmentObjectiveStatus;
    progressPercent?: number;
    targetDate?: string | null;
    ownerId?: string | null;
  },
) =>
  apiClient.post<{ success: boolean; objective: DepartmentObjective }>(
    `/departments/${departmentId}/objectives`,
    data,
  );

export const updateDepartmentObjective = (
  departmentId: string,
  objectiveId: string,
  data: {
    title?: string;
    description?: string | null;
    status?: DepartmentObjectiveStatus;
    progressPercent?: number;
    targetDate?: string | null;
    ownerId?: string | null;
  },
) =>
  apiClient.patch<{ success: boolean; objective: DepartmentObjective }>(
    `/departments/${departmentId}/objectives/${objectiveId}`,
    data,
  );

export const deleteDepartmentObjective = (departmentId: string, objectiveId: string) =>
  apiClient.delete<{ success: boolean; deleted: boolean; id: string }>(
    `/departments/${departmentId}/objectives/${objectiveId}`,
  );

export const getDepartmentProjects = (departmentId: string) =>
  apiClient.get<{ success: boolean } & DepartmentProjectsResponse>(
    `/departments/${departmentId}/projects`,
  );

export const assignDepartmentProjectManager = (
  departmentId: string,
  projectId: string,
  projectManagerId: string,
) =>
  apiClient.patch<{ success: boolean; project: { id: string; projectManagerId: string } }>(
    `/departments/${departmentId}/projects/${projectId}/manager`,
    { projectManagerId },
  );

export const decideDepartmentProjectApproval = (
  departmentId: string,
  projectId: string,
  data: { decision: 'APPROVED' | 'REJECTED'; reason?: string },
) =>
  apiClient.post<{ success: boolean; message: string }>(
    `/departments/${departmentId}/projects/${projectId}/approval`,
    data,
  );

export const getDepartmentWorkload = (departmentId: string) =>
  apiClient.get<{ success: boolean } & DepartmentWorkloadResponse>(
    `/departments/${departmentId}/workload`,
  );

export const getDepartmentPerformance = (departmentId: string) =>
  apiClient.get<{ success: boolean } & DepartmentPerformanceResponse>(
    `/departments/${departmentId}/performance`,
  );

export const getDepartmentRequests = (
  departmentId: string,
  status?: DepartmentRequestStatus,
) =>
  apiClient.get<{
    success: boolean;
    requests: DepartmentRequest[];
    pendingProjectApprovals: PendingProjectApprovalItem[];
  }>(`/departments/${departmentId}/requests`, {
    params: status ? { status } : undefined,
  });

export const createDepartmentRequest = (
  departmentId: string,
  data: {
    projectId?: string | null;
    type?: DepartmentRequestType;
    title: string;
    description?: string | null;
    requestedAmount?: number | null;
  },
) =>
  apiClient.post<{ success: boolean; request: DepartmentRequest }>(
    `/departments/${departmentId}/requests`,
    data,
  );

export const decideDepartmentRequest = (
  requestId: string,
  data: { decision: 'APPROVED' | 'REJECTED'; reviewComment?: string },
) =>
  apiClient.post<{ success: boolean; request: DepartmentRequest }>(
    `/departments/requests/${requestId}/decide`,
    data,
  );

export const getDepartmentReport = (departmentId: string) =>
  apiClient.get<{ success: boolean; report: DepartmentReportResponse }>(
    `/departments/${departmentId}/reports`,
  );

export interface DepartmentDashboardResponse {
  department: { id: string; name: string; code: string; budgetCurrency: string };
  people: {
    totalActiveEmployees: number;
    newJoiners: number;
    onLeaveToday: number;
    vacanciesCount: number;
    overallocatedEmployees: number;
  };
  projects: {
    activeProjects: number;
    onTrackCount: number;
    atRiskCount: number;
    delayedCount: number;
    totalBudget: number;
    spentBudget: number;
  };
  tasks: {
    openTasks: number;
    inProgressTasks: number;
    inReviewTasks: number;
    approvedTasks: number;
    blockedTasks: number;
    overdueTasks: number;
  };
  attention: {
    tasksAwaitingReview: number;
    overdueTasks: number;
    overallocatedEmployees: number;
    pendingRequests: number;
  };
}

export type DepartmentMemberTab =
  | 'all'
  | 'active'
  | 'on_leave'
  | 'new_joiners'
  | 'managers'
  | 'team_leaders'
  | 'unassigned';

export const getMyDepartments = () =>
  apiClient.get<{
    success: boolean;
    departments: Array<{
      id: string;
      name: string;
      code: string;
      description?: string | null;
      headId?: string | null;
    }>;
  }>('/departments/my');

export const getDepartmentDashboard = (departmentId: string) =>
  apiClient.get<{ success: boolean } & DepartmentDashboardResponse>(
    `/departments/${departmentId}/dashboard`,
  );

export const getDepartmentMembers = (
  departmentId: string,
  tab: DepartmentMemberTab = 'all',
) =>
  apiClient.get<{ success: boolean; members: Array<Record<string, unknown>> }>(
    `/departments/${departmentId}/members`,
    { params: { tab } },
  );

export const getDepartmentLeadership = (departmentId: string) =>
  apiClient.get<{
    success: boolean;
    active: Array<Record<string, unknown>>;
    history: Array<Record<string, unknown>>;
  }>(`/departments/${departmentId}/leadership`);

export const getDepartmentCalendar = (
  departmentId: string,
  params?: { from?: string; to?: string },
) =>
  apiClient.get<{
    success: boolean;
    from: string;
    to: string;
    milestones: Array<{
      id: string;
      title: string;
      dueDate: string;
      status: string;
      project: { id: string; code: string; name: string };
    }>;
    tasks: Array<{
      id: string;
      taskCode?: string | null;
      name: string;
      dueDate: string;
      status: string;
      priority: string;
      assignee?: { id: string; name: string } | null;
    }>;
    leaves: Array<{
      id: string;
      startDate: string;
      endDate: string;
      employee: { id: string; name: string };
      leaveType: { name: string };
    }>;
  }>(`/departments/${departmentId}/calendar`, { params });

export interface DepartmentAnnouncementItem {
  id: string;
  departmentId: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  createdBy: { id: string; name: string; email: string };
}

export const getDepartmentAnnouncements = (departmentId: string) =>
  apiClient.get<{ success: boolean; announcements: DepartmentAnnouncementItem[] }>(
    `/departments/${departmentId}/announcements`,
  );

export const createDepartmentAnnouncement = (
  departmentId: string,
  data: { title: string; body: string; isPinned?: boolean },
) =>
  apiClient.post<{ success: boolean; announcement: DepartmentAnnouncementItem }>(
    `/departments/${departmentId}/announcements`,
    data,
  );

export const deleteDepartmentAnnouncement = (
  departmentId: string,
  announcementId: string,
) =>
  apiClient.delete<{ success: boolean; deleted: boolean }>(
    `/departments/${departmentId}/announcements/${announcementId}`,
  );
