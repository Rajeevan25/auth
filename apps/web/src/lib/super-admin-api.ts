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
  pendingQueue?: {
    leaveRequests: number;
    timesheets: number;
    expenseClaims: number;
    openTickets: number;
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
  action?: string;
  entityType?: string;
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

// ── Phase 2: Workforce & User Pulse + Quick-Inspect ────────────────────────

export type PulseTodayStatus =
  | 'CLOCKED_IN'
  | 'ON_BREAK'
  | 'CLOCKED_OUT'
  | 'ON_LEAVE'
  | 'NOT_CHECKED_IN';

export interface UserPulseItem {
  id: string;
  name: string;
  email: string;
  employeeCode: string | null;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  isLocked: boolean;
  department: { id: string; name: string; code: string } | null;
  designation: { id: string; name: string } | null;
  manager: { id: string; name: string } | null;
  todayStatus: PulseTodayStatus;
  todayClockInAt: string | null;
  todayLeaveType: string | null;
  tasks: {
    assigned: number;
    inProgress: number;
    overdue: number;
    completed: number;
  };
  projectsCount: number;
  allocationPercent: number;
  activeSessions: number;
  lastSessionAt: string | null;
}

export interface UsersPulseResponse {
  success: boolean;
  summary: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    lockedUsers: number;
    clockedInToday: number;
    onLeaveToday: number;
    onlineUsers: number;
    totalOverdueTasks: number;
    pendingApprovals: number;
  };
  items: UserPulseItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface UserQuickInspectResponse {
  success: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    mustChangePassword: boolean;
    failedAttempts: number;
    lockedUntil: string | null;
    isLocked: boolean;
    createdAt: string;
    employeeCode: string | null;
    phone: string | null;
    workLocation: string | null;
    department: { id: string; name: string; code: string } | null;
    designation: { id: string; name: string } | null;
    manager: { id: string; name: string; email: string } | null;
  };
  todayAttendance: {
    id: string;
    clockInAt: string | null;
    clockOutAt: string | null;
    status: string;
    totalWorkingMinutes: number;
    lateMinutes: number;
    breaks: Array<{ id: string; startAt: string; endAt: string | null; breakType: string }>;
  } | null;
  activeLeaveToday: {
    id: string;
    leaveTypeName: string;
    startDate: string;
    endDate: string;
  } | null;
  taskMetrics: {
    assigned: number;
    inProgress: number;
    overdue: number;
    completed: number;
  };
  tasks: Array<{
    id: string;
    taskCode: string;
    name: string;
    status: string;
    priority: string;
    dueDate: string | null;
    isOverdue: boolean;
    project: { id: string; code: string; name: string } | null;
    team: { id: string; code: string; name: string } | null;
  }>;
  totalAllocationPercent: number;
  projects: Array<{
    teamId: string;
    teamCode: string;
    teamName: string;
    roleInTeam: string;
    allocationPercent: number | null;
    isHead: boolean;
    project: { id: string; code: string; name: string; status: string };
  }>;
  sessions: Array<{
    id: string;
    createdAt: string;
    expiresAt: string;
  }>;
  recentAuditLogs: AuditLogEntry[];
}

export const getUsersPulse = (params?: {
  search?: string;
  departmentId?: string;
  role?: string;
  status?: string;
  workFilter?: string;
  page?: number;
  limit?: number;
}) => apiClient.get<UsersPulseResponse>('/super-admin/users-pulse', { params });

export const getUserQuickInspect = (id: string) =>
  apiClient.get<UserQuickInspectResponse>(`/super-admin/users/${id}/quick-inspect`);

export const revokeUserSessions = (id: string) =>
  apiClient.post<{ success: boolean; revokedCount: number }>(
    `/super-admin/users/${id}/revoke-sessions`,
  );
