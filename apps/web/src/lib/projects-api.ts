import { apiClient } from './api';
import type {
  MilestoneStatus,
  ProjectAuditLogItem,
  ProjectDetail,
  ProjectDocumentItem,
  ProjectListItem,
  ProjectMilestoneItem,
  ProjectStatus,
  WorkPriority,
} from '../types';

export interface ListProjectsParams {
  search?: string;
  status?: ProjectStatus;
  priority?: WorkPriority;
  departmentId?: string;
  managerId?: string;
  scope?: 'all' | 'mine' | 'managed' | 'pending_approval';
  includeArchived?: boolean;
}

export interface CreateProjectPayload {
  code: string;
  name: string;
  description?: string | null;
  clientName?: string | null;
  owningDepartmentId: string;
  projectManagerId?: string | null;
  sponsorId?: string | null;
  participatingDepartments?: Array<{ departmentId: string; role?: string }>;
  startDate?: string | null;
  targetDate?: string | null;
  priority?: WorkPriority;
  budget?: number | null;
  isBillableDefault?: boolean;
}

export const getProjects = (params?: ListProjectsParams) =>
  apiClient.get<{ success: boolean; projects: ProjectListItem[] }>('/projects', { params });

export const getProjectById = (id: string) =>
  apiClient.get<{ success: boolean; project: ProjectDetail }>(`/projects/${id}`);

export const createProject = (data: CreateProjectPayload) =>
  apiClient.post<{ success: boolean; project: ProjectListItem }>('/projects', data);

export const updateProject = (
  id: string,
  data: Partial<Omit<CreateProjectPayload, 'code' | 'participatingDepartments'>> & {
    spentBudget?: number;
    isActive?: boolean;
  },
) => apiClient.patch<{ success: boolean; project: ProjectListItem }>(`/projects/${id}`, data);

export const assignProjectManager = (id: string, projectManagerId: string) =>
  apiClient.patch<{ success: boolean }>(`/projects/${id}/manager`, { projectManagerId });

export const transitionProject = (
  id: string,
  data: { toStatus: ProjectStatus; reason?: string | null; forceCompleteWithOpenWork?: boolean },
) => apiClient.post<{ success: boolean; message: string }>(`/projects/${id}/transition`, data);

export const approveProject = (id: string, reason?: string) =>
  apiClient.post<{ success: boolean; message: string }>(`/projects/${id}/approve`, { reason });

export const rejectProject = (id: string, reason: string) =>
  apiClient.post<{ success: boolean; message: string }>(`/projects/${id}/reject`, { reason });

export const cancelProject = (id: string, reason: string) =>
  apiClient.post<{ success: boolean; message: string }>(`/projects/${id}/cancel`, { reason });

export const addParticipatingDepartment = (
  projectId: string,
  data: { departmentId: string; role?: string },
) => apiClient.post<{ success: boolean }>(`/projects/${projectId}/departments`, data);

export const removeParticipatingDepartment = (projectId: string, departmentId: string) =>
  apiClient.delete<{ success: boolean }>(`/projects/${projectId}/departments/${departmentId}`);

export const createProjectMilestone = (
  projectId: string,
  data: {
    title: string;
    description?: string | null;
    dueDate?: string | null;
    status?: MilestoneStatus;
    ownerId?: string | null;
    orderIndex?: number;
  },
) =>
  apiClient.post<{ success: boolean; milestone: ProjectMilestoneItem }>(
    `/projects/${projectId}/milestones`,
    data,
  );

export const updateProjectMilestone = (
  projectId: string,
  milestoneId: string,
  data: {
    title?: string;
    description?: string | null;
    dueDate?: string | null;
    status?: MilestoneStatus;
    ownerId?: string | null;
    orderIndex?: number;
  },
) =>
  apiClient.patch<{ success: boolean; milestone: ProjectMilestoneItem }>(
    `/projects/${projectId}/milestones/${milestoneId}`,
    data,
  );

export const deleteProjectMilestone = (projectId: string, milestoneId: string) =>
  apiClient.delete<{ success: boolean }>(`/projects/${projectId}/milestones/${milestoneId}`);

export const uploadProjectDocument = (
  projectId: string,
  data: {
    title: string;
    fileName: string;
    mimeType: string;
    category?: string | null;
    contentBase64: string;
  },
) =>
  apiClient.post<{ success: boolean; document: ProjectDocumentItem }>(
    `/projects/${projectId}/documents`,
    data,
  );

export const downloadProjectDocument = (projectId: string, docId: string) =>
  apiClient.get<Blob>(`/projects/${projectId}/documents/${docId}/download`, {
    responseType: 'blob',
  });

export const deleteProjectDocument = (projectId: string, docId: string) =>
  apiClient.delete<{ success: boolean }>(`/projects/${projectId}/documents/${docId}`);

export const getProjectAuditLogs = (projectId: string) =>
  apiClient.get<{ success: boolean; auditLogs: ProjectAuditLogItem[] }>(
    `/projects/${projectId}/audit`,
  );
