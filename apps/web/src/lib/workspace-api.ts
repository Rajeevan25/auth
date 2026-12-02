import { apiClient } from './api';
import type {
  TaskListItem,
  TaskStatus,
  WorkspaceDashboardResponse,
  WorkspaceProjectItem,
  WorkspaceSubtaskItem,
  WorkspaceTeamItem,
} from '../types';

export const getWorkspaceDashboard = () =>
  apiClient.get<{ success: boolean } & WorkspaceDashboardResponse>('/workspace/dashboard');

export const getMyWorkspaceTasks = (params?: {
  scope?: 'assigned' | 'collaborating' | 'watching' | 'reviewing';
  status?: TaskStatus;
}) =>
  apiClient.get<{ success: boolean; tasks: TaskListItem[] }>('/workspace/my-tasks', { params });

export const getMyWorkspaceSubtasks = () =>
  apiClient.get<{ success: boolean; subtasks: WorkspaceSubtaskItem[] }>('/workspace/my-subtasks');

export const getMyWorkspaceProjects = () =>
  apiClient.get<{ success: boolean; projects: WorkspaceProjectItem[] }>('/workspace/my-projects');

export const getMyWorkspaceTeams = () =>
  apiClient.get<{ success: boolean; teams: WorkspaceTeamItem[] }>('/workspace/my-teams');
