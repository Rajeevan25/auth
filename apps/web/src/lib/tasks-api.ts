import { apiClient } from './api';
import type {
  RecurrenceFrequency,
  TaskDependencyType,
  TaskDetail,
  TaskListItem,
  TaskStatus,
  WorkLabelItem,
  WorkPriority,
} from '../types';

export interface ListTasksParams {
  projectId?: string;
  teamId?: string;
  assigneeId?: string;
  reviewerId?: string;
  status?: TaskStatus;
  priority?: WorkPriority;
  labelId?: string;
  parentOnly?: boolean;
  overdueOnly?: boolean;
  scope?: 'all' | 'assigned' | 'collaborating' | 'watching' | 'reviewing';
  search?: string;
}

export interface CreateTaskPayload {
  projectId: string;
  teamId?: string | null;
  parentTaskId?: string | null;
  name: string;
  description?: string | null;
  assigneeId?: string | null;
  reviewerId?: string | null;
  collaboratorIds?: string[];
  watcherIds?: string[];
  labelIds?: string[];
  priority?: WorkPriority;
  status?: TaskStatus;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedHours?: number | null;
  isBillable?: boolean;
}

export const getTasks = (params?: ListTasksParams) =>
  apiClient.get<{ success: boolean; tasks: TaskListItem[] }>('/tasks', { params });

export const getTaskById = (id: string) =>
  apiClient.get<{ success: boolean; task: TaskDetail }>(`/tasks/${id}`);

export const createTask = (data: CreateTaskPayload) =>
  apiClient.post<{ success: boolean; task: TaskListItem }>('/tasks', data);

export const updateTask = (
  id: string,
  data: {
    teamId?: string | null;
    name?: string;
    description?: string | null;
    priority?: WorkPriority;
    startDate?: string | null;
    dueDate?: string | null;
    estimatedHours?: number | null;
    actualHours?: number;
    progressPercent?: number;
    labelIds?: string[];
    isBillable?: boolean;
  },
) => apiClient.patch<{ success: boolean }>(`/tasks/${id}`, data);

export const assignTask = (
  id: string,
  data: {
    assigneeId?: string | null;
    reviewerId?: string | null;
    collaboratorIds?: string[];
    watcherIds?: string[];
    comment?: string | null;
  },
) => apiClient.post<{ success: boolean }>(`/tasks/${id}/assign`, data);

export const transitionTask = (
  id: string,
  data: { toStatus: TaskStatus; comment?: string | null; isOverride?: boolean },
) => apiClient.post<{ success: boolean }>(`/tasks/${id}/transition`, data);

export const moveTask = (
  id: string,
  data: {
    toStatus?: TaskStatus;
    toColumnId?: string;
    beforeId?: string | null;
    afterId?: string | null;
    version?: number;
    comment?: string | null;
    isOverride?: boolean;
  },
) => apiClient.patch<{ success: boolean; task: TaskListItem }>(`/tasks/${id}/move`, data);

export const requestTaskReview = (
  id: string,
  data: { reviewerId?: string | null; comment?: string | null },
) => apiClient.post<{ success: boolean }>(`/tasks/${id}/review-request`, data);

export const decideTaskReview = (
  id: string,
  data: { decision: 'APPROVE' | 'REWORK'; comment?: string | null },
) => apiClient.post<{ success: boolean }>(`/tasks/${id}/review-decision`, data);

export const createSubtask = (parentTaskId: string, data: CreateTaskPayload) =>
  apiClient.post<{ success: boolean; subtask: TaskListItem }>(
    `/tasks/${parentTaskId}/subtasks`,
    data,
  );

export const addTaskDependency = (
  taskId: string,
  data: { dependsOnTaskId: string; type?: TaskDependencyType },
) => apiClient.post<{ success: boolean }>(`/tasks/${taskId}/dependencies`, data);

export const removeTaskDependency = (taskId: string, dependsOnTaskId: string) =>
  apiClient.delete<{ success: boolean }>(`/tasks/${taskId}/dependencies/${dependsOnTaskId}`);

export const upsertTaskRecurrence = (
  taskId: string,
  data: {
    frequency: RecurrenceFrequency;
    interval?: number;
    endDate?: string | null;
    maxOccurrences?: number | null;
    isActive?: boolean;
  },
) => apiClient.put<{ success: boolean }>(`/tasks/${taskId}/recurrence`, data);

export const generateNextTaskOccurrence = (taskId: string) =>
  apiClient.post<{ success: boolean }>(`/tasks/${taskId}/recurrence/generate`);

export const deleteTaskRecurrence = (taskId: string) =>
  apiClient.delete<{ success: boolean }>(`/tasks/${taskId}/recurrence`);

export const addTaskComment = (
  taskId: string,
  data: { body: string; isReviewNote?: boolean },
) => apiClient.post<{ success: boolean }>(`/tasks/${taskId}/comments`, data);

export const uploadTaskAttachment = (
  taskId: string,
  data: { fileName: string; mimeType: string; contentBase64: string },
) => apiClient.post<{ success: boolean }>(`/tasks/${taskId}/attachments`, data);

export const downloadTaskAttachment = (taskId: string, attachmentId: string) =>
  apiClient.get<Blob>(`/tasks/${taskId}/attachments/${attachmentId}/download`, {
    responseType: 'blob',
  });

export const deleteTaskAttachment = (taskId: string, attachmentId: string) =>
  apiClient.delete<{ success: boolean }>(`/tasks/${taskId}/attachments/${attachmentId}`);

export const getWorkLabels = (projectId?: string) =>
  apiClient.get<{ success: boolean; labels: WorkLabelItem[] }>('/tasks/labels', {
    params: projectId ? { projectId } : undefined,
  });

export const createWorkLabel = (data: {
  projectId?: string | null;
  name: string;
  color?: string;
}) => apiClient.post<{ success: boolean; label: WorkLabelItem }>('/tasks/labels', data);
