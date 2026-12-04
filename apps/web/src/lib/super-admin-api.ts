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

// ── Phase 4: Infrastructure, Deployment & Support Tickets ──────────────────

export interface InfrastructureStatusResponse {
  database: { status: string; latencyMs: number };
  server: {
    hostname: string;
    platform: string;
    arch: string;
    cpuCount: number;
    loadAvg: number[];
    totalMemoryMb: number;
    freeMemoryMb: number;
    processRssMb: number;
    processHeapUsedMb: number;
    uptimeSeconds: number;
  };
  counts: {
    users: number;
    auditLogs: number;
    systemLogs: number;
    backgroundJobs: number;
    openTickets: number;
  };
}

export interface DeploymentInfoResponse {
  appName: string;
  environment: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  uptimeSeconds: number;
  pid: number;
  startedAt: string;
}

export interface SupportTicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  createdByEmail: string | null;
  createdAt: string;
}

export const getInfrastructureStatus = () =>
  apiClient.get<InfrastructureStatusResponse & { success: boolean }>('/super-admin/infrastructure');

export const getDeploymentInfo = () =>
  apiClient.get<{ success: boolean; deployment: DeploymentInfoResponse }>('/super-admin/deployment');

export const listSupportTickets = () =>
  apiClient.get<{ success: boolean; tickets: SupportTicketItem[] }>('/super-admin/tickets');

export const createSupportTicket = (data: {
  subject: string;
  description: string;
  category?: string;
  priority?: string;
}) => apiClient.post<{ success: boolean; ticket: SupportTicketItem }>('/super-admin/tickets', data);

export const updateSupportTicketStatus = (id: string, status: string) =>
  apiClient.patch<{ success: boolean; ticket: SupportTicketItem }>(
    `/super-admin/tickets/${id}`,
    { status },
  );
