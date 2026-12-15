import { apiClient as api } from './api';

export type PermissionScope = 'OWN' | 'TEAM' | 'DEPARTMENT' | 'ENTITY' | 'ALL';

export interface ApprovalTaskItem {
  id: string;
  instanceId: string;
  levelOrder: number;
  assigneeId: string | null;
  delegatedFromId: string | null;
  status: string;
  dueAt: string | null;
  createdAt: string;
  instance: {
    id: string;
    processKey: string;
    subjectType: string;
    subjectId: string;
    legalEntityId: string | null;
    requesterId: string;
    status: string;
    currentLevel: number;
    contextJson: Record<string, unknown> | null;
    createdAt: string;
  };
}

export interface ApprovalInstanceDetail {
  id: string;
  processKey: string;
  subjectType: string;
  subjectId: string;
  status: string;
  currentLevel: number;
  requesterId: string;
  contextJson: Record<string, unknown> | null;
  tasks: Array<{
    id: string;
    levelOrder: number;
    assigneeId: string | null;
    status: string;
    dueAt: string | null;
    actedAt: string | null;
    comment: string | null;
  }>;
  actions: Array<{
    id: string;
    actorId: string;
    action: string;
    comment: string | null;
    createdAt: string;
  }>;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ActiveCustomRoleBadge {
  assignmentId: string;
  id: string;
  code: string;
  name: string;
  color: string | null;
  level: number;
  expiresAt: string | null;
  reason: string | null;
}

export const getMyPermissions = () =>
  api.get<{
    success: boolean;
    data: {
      permissions: Record<string, PermissionScope>;
      customRoles?: ActiveCustomRoleBadge[];
    };
  }>('/access/my-permissions');

export const getApprovalInbox = () =>
  api.get<{ success: boolean; data: ApprovalTaskItem[] }>('/approvals/inbox');

export const getApprovalInstance = (id: string) =>
  api.get<{ success: boolean; data: ApprovalInstanceDetail }>(`/approvals/instances/${id}`);

export const actOnApprovalTask = (
  taskId: string,
  body: { action: 'APPROVED' | 'REJECTED' | 'RETURNED'; comment?: string },
) => api.post<{ success: boolean; data: ApprovalInstanceDetail }>(`/approvals/tasks/${taskId}/act`, body);

export const withdrawApprovalInstance = (instanceId: string, comment?: string) =>
  api.post<{ success: boolean; data: ApprovalInstanceDetail }>(
    `/approvals/instances/${instanceId}/withdraw`,
    { comment },
  );

export const getNotifications = (unreadOnly = false) =>
  api.get<{ success: boolean; data: { items: NotificationItem[]; unreadCount: number } }>(
    `/notifications?unreadOnly=${unreadOnly}`,
  );

export const markNotificationRead = (id: string) =>
  api.patch(`/notifications/${id}/read`);

export const markAllNotificationsRead = () =>
  api.post('/notifications/read-all');

export const issueFileDownloadLink = (objectId: string, purpose?: string) =>
  api.post<{ success: boolean; data: { token: string; url: string; expiresAt: string } }>(
    `/files/${objectId}/link${purpose ? `?purpose=${encodeURIComponent(purpose)}` : ''}`,
  );

export const getMyPendingSignatures = () =>
  api.get('/esign/my-pending');

export const getSignatureRequest = (id: string) =>
  api.get(`/esign/requests/${id}`);

export const sendSignatureOtp = (id: string) =>
  api.post(`/esign/requests/${id}/otp`);

export const signDocument = (
  id: string,
  body: { consentAccepted: boolean; password?: string; otp?: string },
) => api.post(`/esign/requests/${id}/sign`, body);

export const verifySignatureChain = (id: string) =>
  api.get<{ success: boolean; data: { valid: boolean; count: number } }>(
    `/esign/requests/${id}/verify`,
  );
