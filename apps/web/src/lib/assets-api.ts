import { apiClient as api } from './api';

export interface AssetCategoryItem {
  id: string;
  code: string;
  name: string;
  requiresSerial: boolean;
  isReturnable: boolean;
}

export interface AssetItem {
  id: string;
  assetNumber: string;
  model: string;
  manufacturer: string | null;
  serialNumber: string | null;
  condition: string;
  status: string;
  purchaseCost: string | null;
  currency: string;
  category: AssetCategoryItem;
  holder?: { id: string; name: string; email: string } | null;
}

export interface AssetAssignmentItem {
  id: string;
  assetId: string;
  employeeId: string;
  assignedAt: string;
  returnedAt: string | null;
  conditionAtIssue: string;
  conditionAtReturn: string | null;
  signatureReqId: string | null;
  asset: AssetItem;
  employee?: { id: string; name: string; email: string } | null;
}

export interface AssetRequestItem {
  id: string;
  requestNumber: string;
  employeeId: string;
  categoryId?: string | null;
  title: string;
  justification?: string | null;
  source: string;
  status: string;
  fulfilledAssetId?: string | null;
  createdAt: string;
  employee?: { id: string; name: string; email: string } | null;
  category?: { id: string; name: string; code: string } | null;
  fulfilledAsset?: { id: string; assetNumber: string; model: string } | null;
}

export interface AssetAssignmentPolicy {
  allowDirectAssignment: boolean;
  hasDirectAssignPermission: boolean;
  canDirectAssign: boolean;
}

export const getAssetsOverview = () =>
  api.get<{ success: boolean; data: Record<string, number> }>('/assets/overview');

export const getAssetAssignmentPolicy = () =>
  api.get<{ success: boolean; data: AssetAssignmentPolicy }>('/assets/assignment-policy');

export const listAssetCategories = () =>
  api.get<{ success: boolean; data: AssetCategoryItem[] }>('/assets/categories');

export const listAssets = () =>
  api.get<{ success: boolean; data: AssetItem[] }>('/assets');

export const registerAsset = (body: {
  categoryId: string;
  manufacturer?: string;
  model: string;
  serialNumber?: string;
  purchaseCost?: number;
}) => api.post('/assets', body);

export const listAssetAssignments = () =>
  api.get<{ success: boolean; data: AssetAssignmentItem[] }>('/assets/assignments');

export const listAssetRequests = () =>
  api.get<{ success: boolean; data: AssetRequestItem[] }>('/assets/requests');

export const createAssetRequest = (body: { categoryId?: string; title: string; justification?: string }) =>
  api.post('/assets/requests', body);

export const assignAsset = (assetId: string, body: { employeeId: string; accessories?: string; requestId?: string }) =>
  api.post(`/assets/${assetId}/assign`, body);

export const returnAsset = (assignmentId: string, body: { conditionAtReturn: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED'; returnNotes?: string }) =>
  api.post(`/assets/assignments/${assignmentId}/return`, body);

export const listMyAssets = () =>
  api.get<{ success: boolean; data: AssetAssignmentItem[] }>('/assets/me');
