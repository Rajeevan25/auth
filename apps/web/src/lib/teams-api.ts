import { apiClient } from './api';
import type {
  RagStatus,
  TeamActivityLogItem,
  TeamDetail,
  TeamListItem,
  TeamPerformanceResponse,
  TeamProgressReportItem,
  TeamStatus,
  TeamTimesheetsResponse,
  TeamWorkloadResponse,
} from '../types';

export interface ListTeamsParams {
  projectId?: string;
  status?: TeamStatus;
  scope?: 'all' | 'headed' | 'mine';
  search?: string;
}

export const getTeams = (params?: ListTeamsParams) =>
  apiClient.get<{ success: boolean; teams: TeamListItem[] }>('/teams', { params });

export const getTeamById = (id: string) =>
  apiClient.get<{ success: boolean; team: TeamDetail }>(`/teams/${id}`);

export const createTeam = (data: {
  projectId: string;
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  status?: TeamStatus;
  objectives?: string | null;
  weeklyCapacityHours?: number;
}) => apiClient.post<{ success: boolean; team: TeamListItem }>('/teams', data);

export const updateTeam = (
  id: string,
  data: {
    name?: string;
    code?: string;
    description?: string | null;
    status?: TeamStatus;
    objectives?: string | null;
    weeklyCapacityHours?: number;
  },
) => apiClient.patch<{ success: boolean }>(`/teams/${id}`, data);

export const assignTeamHead = (id: string, headId: string | null) =>
  apiClient.patch<{ success: boolean }>(`/teams/${id}/head`, { headId });

export const addTeamMember = (
  teamId: string,
  data: {
    userId: string;
    roleInTeam?: string;
    allocationPercent?: number;
    weeklyCapacityHours?: number | null;
  },
) =>
  apiClient.post<{
    success: boolean;
    allocationWarning?: { overAllocated: boolean; totalAllocationPercent: number; message: string } | null;
  }>(`/teams/${teamId}/members`, data);

export const updateTeamMember = (
  teamId: string,
  userId: string,
  data: {
    roleInTeam?: string;
    allocationPercent?: number;
    weeklyCapacityHours?: number | null;
  },
) =>
  apiClient.patch<{
    success: boolean;
    allocationWarning?: { overAllocated: boolean; totalAllocationPercent: number; message: string } | null;
  }>(`/teams/${teamId}/members/${userId}`, data);

export const removeTeamMember = (teamId: string, userId: string) =>
  apiClient.delete<{ success: boolean }>(`/teams/${teamId}/members/${userId}`);

export const getTeamWorkload = (teamId: string) =>
  apiClient.get<{ success: boolean } & TeamWorkloadResponse>(`/teams/${teamId}/workload`);

export const getTeamPerformance = (teamId: string) =>
  apiClient.get<{ success: boolean; performance: TeamPerformanceResponse }>(
    `/teams/${teamId}/performance`,
  );

export const getTeamTimesheets = (teamId: string, weekStart?: string) =>
  apiClient.get<{ success: boolean } & TeamTimesheetsResponse>(`/teams/${teamId}/timesheets`, {
    params: weekStart ? { weekStart } : undefined,
  });

export const getTeamProgressReports = (teamId: string) =>
  apiClient.get<{ success: boolean; reports: TeamProgressReportItem[] }>(
    `/teams/${teamId}/reports`,
  );

export const createTeamProgressReport = (
  teamId: string,
  data: {
    periodStart: string;
    periodEnd: string;
    ragStatus: RagStatus;
    summary: string;
    accomplishments?: string | null;
    blockers?: string | null;
    nextSteps?: string | null;
  },
) =>
  apiClient.post<{ success: boolean; report: TeamProgressReportItem }>(
    `/teams/${teamId}/reports`,
    data,
  );

export const acknowledgeTeamProgressReport = (reportId: string) =>
  apiClient.post<{ success: boolean; report: TeamProgressReportItem }>(
    `/teams/reports/${reportId}/acknowledge`,
  );

export const getTeamActivityLogs = (teamId: string) =>
  apiClient.get<{ success: boolean; activityLogs: TeamActivityLogItem[] }>(
    `/teams/${teamId}/activity`,
  );
