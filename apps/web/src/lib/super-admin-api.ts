import { apiClient } from './api';
import { AuditLogEntry } from './admin-console-api';

export interface SuperAdminDashboardResponse {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    activeSessions: number;
    enabledFeatureFlags: number;
    totalFeatureFlags: number;
  };
  health: {
    status: 'HEALTHY' | 'DEGRADED';
    dbLatencyMs: number;
    uptimeSeconds: number;
    memoryMb: { rss: number; heapUsed: number; heapTotal: number };
    nodeVersion: string;
    lockedUsers: number;
  };
  maintenance: {
    enabled?: boolean;
    message?: string;
  };
  recentSystemLogs: AuditLogEntry[];
}

export interface SystemSettingItem {
  key: string;
  scope: string;
  value: Record<string, unknown>;
  updatedById: string | null;
  updatedAt: string;
}

export const getSuperAdminDashboard = () =>
  apiClient.get<SuperAdminDashboardResponse & { success: boolean }>('/super-admin/dashboard');

export const listSystemSettings = () =>
  apiClient.get<{ success: boolean; settings: SystemSettingItem[] }>('/super-admin/settings');

export const updateSystemSetting = (key: string, value: Record<string, unknown>) =>
  apiClient.put<{ success: boolean; setting: SystemSettingItem }>(
    `/super-admin/settings/${encodeURIComponent(key)}`,
    { value },
  );

export const getSystemAuditLogs = (params?: {
  search?: string;
  page?: number;
  limit?: number;
}) =>
  apiClient.get<{
    success: boolean;
    items: AuditLogEntry[];
    total: number;
    page: number;
    totalPages: number;
  }>('/super-admin/audit-logs', { params });
