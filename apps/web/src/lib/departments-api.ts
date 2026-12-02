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
