import { apiClient as api } from './api';

export interface DocumentCategoryItem {
  id: string;
  code: string;
  name: string;
  sensitivity: 'NORMAL' | 'CONFIDENTIAL' | 'RESTRICTED';
  requiresVerification: boolean;
  trackExpiry: boolean;
}

export interface VaultDocumentItem {
  id: string;
  documentCode: string;
  employeeId: string;
  title: string;
  source: string;
  expiryDate: string | null;
  createdAt: string;
  isMasked?: boolean;
  category: DocumentCategoryItem;
  employee?: { id: string; name: string; email: string } | null;
  versions: Array<{
    id: string;
    versionNumber: number;
    objectId: string;
    verificationStatus: string;
    rejectionReason: string | null;
  }>;
}

export interface DocumentRequestItem {
  id: string;
  employeeId: string;
  title: string;
  dueDate: string | null;
  status: string;
  category: DocumentCategoryItem;
}

export const getDocumentsOverview = () =>
  api.get<{
    success: boolean;
    data: { totalDocuments: number; pendingVerification: number; expiringSoon: number; openRequests: number };
  }>('/documents/overview');

export const listDocumentCategories = () =>
  api.get<{ success: boolean; data: DocumentCategoryItem[] }>('/documents/categories');

export const listVaultDocuments = (params?: { employeeId?: string; pendingOnly?: boolean }) => {
  const qs = new URLSearchParams();
  if (params?.employeeId) qs.set('employeeId', params.employeeId);
  if (params?.pendingOnly) qs.set('pendingOnly', 'true');
  return api.get<{ success: boolean; data: VaultDocumentItem[] }>(`/documents?${qs.toString()}`);
};

export const uploadVaultDocument = (body: {
  employeeId?: string;
  categoryId: string;
  title: string;
  fileName: string;
  base64Content: string;
  expiryDate?: string;
  requestId?: string;
}) => api.post('/documents/upload', body);

export const verifyDocumentVersion = (
  versionId: string,
  body: { status: 'VERIFIED' | 'REJECTED'; reason?: string },
) => api.post(`/documents/versions/${versionId}/verify`, body);

export const issueVaultDownloadLink = (documentId: string) =>
  api.post<{ success: boolean; data: { url: string; expiresAt: string } }>(
    `/documents/${documentId}/download-link`,
  );

export const listDocumentRequests = () =>
  api.get<{ success: boolean; data: DocumentRequestItem[] }>('/documents/requests');

export const createDocumentRequest = (body: {
  employeeId: string;
  categoryId: string;
  title: string;
  dueDate?: string;
}) => api.post('/documents/requests', body);

export const listDocumentAccessLogs = () =>
  api.get<{
    success: boolean;
    data: Array<{
      id: string;
      action: string;
      actorId: string;
      createdAt: string;
      document: { documentCode: string; title: string };
    }>;
  }>('/documents/access-logs');
