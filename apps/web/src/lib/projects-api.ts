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

export interface ProjectRiskItem {
  id: string;
  riskCode: string;
  title: string;
  description?: string | null;
  probability: number;
  impact: number;
  riskScore: number;
  status: string;
  mitigationPlan?: string | null;
  dueDate?: string | null;
  owner?: { id: string; name: string } | null;
}

export interface ProjectIssueItem {
  id: string;
  issueCode: string;
  title: string;
  description?: string | null;
  severity: WorkPriority;
  status: string;
  resolutionPlan?: string | null;
  owner?: { id: string; name: string } | null;
}

export interface ProjectChangeRequestItem {
  id: string;
  changeCode: string;
  type: string;
  title: string;
  description: string;
  impactSummary?: string | null;
  status: string;
  requestedBy: { id: string; name: string };
  reviewer?: { id: string; name: string } | null;
  createdAt: string;
}

export interface ProjectClosureItem {
  id: string;
  deliverablesConfirmed: boolean;
  criticalTasksApproved: boolean;
  issuesResolved: boolean;
  docsArchived: boolean;
  budgetReconciled: boolean;
  finalAcceptanceNote?: string | null;
  lessonsLearned?: string | null;
  confirmedAt?: string | null;
  confirmedBy?: { id: string; name: string } | null;
}

export interface ProjectMeetingItem {
  id: string;
  title: string;
  scheduledAt: string;
  agenda?: string | null;
  minutes?: string | null;
  decisions?: string | null;
  actionItems: Array<{
    id: string;
    title: string;
    status: string;
    taskId?: string | null;
    task?: { id: string; taskCode?: string | null; name: string; status: string } | null;
  }>;
}

export const getProjectDashboard = (projectId: string) =>
  apiClient.get<{
    success: boolean;
    weightedProgressPercent: number;
    governance: {
      openRisks: number;
      openIssues: number;
      pendingChanges: number;
      budget: number | null;
      spentBudget: number;
    };
  }>(`/projects/${projectId}/dashboard`);

export const getProjectRisks = (projectId: string) =>
  apiClient.get<{ success: boolean; risks: ProjectRiskItem[] }>(`/projects/${projectId}/risks`);

export const createProjectRisk = (
  projectId: string,
  data: { title: string; probability?: number; impact?: number; mitigationPlan?: string },
) => apiClient.post<{ success: boolean; risk: ProjectRiskItem }>(`/projects/${projectId}/risks`, data);

export const getProjectIssues = (projectId: string) =>
  apiClient.get<{ success: boolean; issues: ProjectIssueItem[] }>(`/projects/${projectId}/issues`);

export const createProjectIssue = (
  projectId: string,
  data: { title: string; severity?: WorkPriority; resolutionPlan?: string },
) => apiClient.post<{ success: boolean; issue: ProjectIssueItem }>(`/projects/${projectId}/issues`, data);

export const getProjectChangeRequests = (projectId: string) =>
  apiClient.get<{ success: boolean; changeRequests: ProjectChangeRequestItem[] }>(
    `/projects/${projectId}/change-requests`,
  );

export const createProjectChangeRequest = (
  projectId: string,
  data: { type?: string; title: string; description: string; impactSummary?: string },
) =>
  apiClient.post<{ success: boolean; changeRequest: ProjectChangeRequestItem }>(
    `/projects/${projectId}/change-requests`,
    data,
  );

export const decideProjectChangeRequest = (
  projectId: string,
  crId: string,
  data: { decision: 'APPROVED' | 'REJECTED'; reviewComment?: string },
) =>
  apiClient.post<{ success: boolean }>(
    `/projects/${projectId}/change-requests/${crId}/decide`,
    data,
  );

export const getProjectClosure = (projectId: string) =>
  apiClient.get<{ success: boolean; closure: ProjectClosureItem | null }>(
    `/projects/${projectId}/closure`,
  );

export const upsertProjectClosure = (
  projectId: string,
  data: Partial<Omit<ProjectClosureItem, 'id' | 'confirmedAt' | 'confirmedBy'>>,
) => apiClient.put<{ success: boolean; closure: ProjectClosureItem }>(`/projects/${projectId}/closure`, data);

export const confirmProjectClosure = (projectId: string) =>
  apiClient.post<{ success: boolean; closure: ProjectClosureItem }>(
    `/projects/${projectId}/closure/confirm`,
  );

export const getProjectMeetings = (projectId: string) =>
  apiClient.get<{ success: boolean; meetings: ProjectMeetingItem[] }>(
    `/projects/${projectId}/meetings`,
  );

export const createProjectMeeting = (
  projectId: string,
  data: {
    title: string;
    scheduledAt: string;
    agenda?: string;
    decisions?: string;
    actionItems?: Array<{ title: string }>;
  },
) => apiClient.post<{ success: boolean; meeting: ProjectMeetingItem }>(`/projects/${projectId}/meetings`, data);

export const convertMeetingActionItemToTask = (
  projectId: string,
  meetingId: string,
  itemId: string,
) =>
  apiClient.post<{ success: boolean }>(
    `/projects/${projectId}/meetings/${meetingId}/action-items/${itemId}/convert-to-task`,
  );

export interface ProjectSprintItem {
  id: string;
  name: string;
  goal?: string | null;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  velocityPoints?: number | null;
  tasks: Array<{
    id: string;
    taskCode?: string | null;
    name: string;
    status: string;
    storyPoints?: number | null;
  }>;
}

export interface ProjectDeliveryReport {
  plannedHours: number;
  actualHours: number;
  totalTasks: number;
  approvedTasks: number;
  completionRate: number;
  overdueTasksCount: number;
  totalReviewRounds: number;
  reworkRate: number;
  avgReviewTurnaroundHours: number;
  milestoneOnTimeRate: number;
}

export const getProjectSprints = (projectId: string) =>
  apiClient.get<{ success: boolean; sprints: ProjectSprintItem[] }>(
    `/projects/${projectId}/sprints`,
  );

export const createProjectSprint = (
  projectId: string,
  data: { name: string; goal?: string; startDate?: string; endDate?: string },
) =>
  apiClient.post<{ success: boolean; sprint: ProjectSprintItem }>(
    `/projects/${projectId}/sprints`,
    data,
  );

export const updateProjectSprint = (
  projectId: string,
  sprintId: string,
  data: { status?: string; retrospectiveNotes?: string },
) =>
  apiClient.patch<{ success: boolean; sprint: ProjectSprintItem }>(
    `/projects/${projectId}/sprints/${sprintId}`,
    data,
  );

export const getProjectGantt = (projectId: string) =>
  apiClient.get<{
    success: boolean;
    milestones: Array<{ id: string; title: string; dueDate?: string | null; status: string }>;
    tasks: Array<{
      id: string;
      taskCode?: string | null;
      name: string;
      status: string;
      startDate?: string | null;
      dueDate?: string | null;
      progressPercent: number;
      assignee?: { id: string; name: string } | null;
    }>;
  }>(`/projects/${projectId}/gantt`);

export const getProjectDeliveryReport = (projectId: string) =>
  apiClient.get<{ success: boolean; report: ProjectDeliveryReport }>(
    `/projects/${projectId}/reports/delivery`,
  );
