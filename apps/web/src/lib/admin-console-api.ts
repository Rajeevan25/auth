import { apiClient } from './api';

export interface AdminDashboardResponse {
  kpis: {
    totalUsers: number;
    activeRoles: number;
    activeWorkflows: number;
    systemAlerts: number;
  };
  userStatus: {
    active: number;
    inactive: number;
    locked: number;
    mustChangePassword: number;
    activeSessions: number;
  };
  pendingApprovals: {
    leaveRequests: number;
    expenseClaims: number;
    total: number;
  };
  pendingInvites: Array<{
    id: string;
    email: string;
    name: string | null;
    roleCode: string;
    expiresAt: string;
    createdAt: string;
  }>;
  failedLoginUsers: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    failedAttempts: number;
    lockedUntil: string | null;
    isActive: boolean;
  }>;
  recentActivities: AuditLogEntry[];
}

export interface CompanyProfile {
  id: string;
  legalName: string;
  displayName: string;
  registrationNo: string | null;
  taxId: string | null;
  industry: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  logoUrl: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  timezone: string;
  currency: string;
  dateFormat: string;
  fiscalYearStartMonth: number;
}

export interface BranchLocation {
  id: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  phone: string | null;
  isHeadquarters: boolean;
  isActive: boolean;
}

export interface OrgChartNode {
  id: string;
  name: string;
  email: string;
  role: string;
  managerId: string | null;
  department: { id: string; name: string; code: string } | null;
  designation: { id: string; name: string } | null;
}

export type PermissionScope = 'OWN' | 'TEAM' | 'DEPARTMENT' | 'ENTITY' | 'ALL';

export interface RolePermissionAssignment {
  key: string;
  scope: PermissionScope;
}

export interface RoleMemberAssignmentItem {
  assignmentId: string;
  userId: string;
  expiresAt: string | null;
  reason: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    department: { id: string; name: string; code: string } | null;
  };
}

export type RoleCategory =
  | 'CORE'
  | 'HR'
  | 'FINANCE'
  | 'OPERATIONS'
  | 'GOVERNANCE'
  | 'CUSTOM';

export interface IndustryRolePack {
  id: string;
  name: string;
  description: string;
  recommendedRoleCodes: string[];
}

export interface RoleWithPermissions {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string | null;
  isSystem: boolean;
  isCore?: boolean;
  isPreset?: boolean;
  isProtected?: boolean;
  category?: RoleCategory;
  defaultRoute?: string | null;
  level: number;
  isActive: boolean;
  primaryUserCount: number;
  assignedUserCount: number;
  userCount: number;
  permissionKeys: string[];
  permissionAssignments: RolePermissionAssignment[];
  assignedUsers?: RoleMemberAssignmentItem[];
}

export interface PermissionItem {
  id: string;
  key: string;
  module: string;
  description: string | null;
  superAdminOnly?: boolean;
}

export interface UserCustomRoleAssignmentItem {
  id: string;
  roleId: string;
  expiresAt: string | null;
  reason: string | null;
  assignedById: string | null;
  createdAt: string;
  role: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    color: string | null;
    level: number;
    isActive: boolean;
    isSystem: boolean;
    isCore?: boolean;
    isPreset?: boolean;
    isProtected?: boolean;
    category?: RoleCategory;
    defaultRoute?: string | null;
  };
}

export interface DirectoryUserLite {
  id: string;
  name: string;
  email: string;
  role: string;
  department: { id: string; name: string; code: string } | null;
}

export interface AuditLogEntry {
  id: string;
  scope: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeJson: unknown;
  afterJson: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export interface UserGroupItem {
  id: string;
  name: string;
  description: string | null;
  members: Array<{
    userId: string;
    user: { id: string; name: string; email: string; role: string };
  }>;
}

export interface SessionItem {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  user: { id: string; name: string; email: string; role: string };
}

export const getAdminDashboard = () =>
  apiClient.get<AdminDashboardResponse & { success: boolean }>('/admin/dashboard');

export const getCompanyProfile = () =>
  apiClient.get<{ success: boolean; profile: CompanyProfile }>('/admin/company-profile');

export const updateCompanyProfile = (data: Partial<CompanyProfile>) =>
  apiClient.patch<{ success: boolean; profile: CompanyProfile }>('/admin/company-profile', data);

export const listBranches = () =>
  apiClient.get<{ success: boolean; branches: BranchLocation[] }>('/admin/branches');

export const createBranch = (data: Partial<BranchLocation> & { name: string; code: string }) =>
  apiClient.post<{ success: boolean; branch: BranchLocation }>('/admin/branches', data);

export const updateBranch = (id: string, data: Partial<BranchLocation>) =>
  apiClient.patch<{ success: boolean; branch: BranchLocation }>(`/admin/branches/${id}`, data);

export const deleteBranch = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/branches/${id}`);

export const getOrgChart = () =>
  apiClient.get<{ success: boolean; nodes: OrgChartNode[] }>('/admin/org-chart');

export const listInvites = () =>
  apiClient.get<{ success: boolean; invites: AdminDashboardResponse['pendingInvites'] }>('/admin/users/invites');

export const createInvite = (data: {
  email: string;
  name?: string;
  roleCode?: string;
  customRoleIds?: string[];
}) =>
  apiClient.post<{ success: boolean; invite: unknown; inviteToken: string }>('/admin/users/invite', data);

export const listAdminDirectoryUsers = () =>
  apiClient.get<{ success: boolean; users: DirectoryUserLite[] }>('/admin/users/directory');

export const getUserCustomRoles = (userId: string) =>
  apiClient.get<{
    success: boolean;
    user: { id: string; name: string; email: string; role: string };
    assignments: UserCustomRoleAssignmentItem[];
  }>(`/admin/users/${userId}/custom-roles`);

export const setUserCustomRoles = (
  userId: string,
  assignments: Array<{ roleId: string; expiresAt?: string | null; reason?: string | null }>,
) =>
  apiClient.put<{
    success: boolean;
    assignments: UserCustomRoleAssignmentItem[];
  }>(`/admin/users/${userId}/custom-roles`, { assignments });

export const revokeInvite = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/users/invites/${id}`);

export const listLockouts = () =>
  apiClient.get<{ success: boolean; users: AdminDashboardResponse['failedLoginUsers'] }>('/admin/users/lockouts');

export const unlockUserAccount = (id: string) =>
  apiClient.post<{ success: boolean }>(`/admin/users/${id}/unlock`);

export const listSessions = () =>
  apiClient.get<{ success: boolean; sessions: SessionItem[] }>('/admin/sessions');

export const revokeSession = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/sessions/${id}`);

export const listGroups = () =>
  apiClient.get<{ success: boolean; groups: UserGroupItem[] }>('/admin/groups');

export const createGroup = (data: { name: string; description?: string }) =>
  apiClient.post<{ success: boolean; group: UserGroupItem }>('/admin/groups', data);

export const deleteGroup = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/groups/${id}`);

export const listRolesAndPermissions = () =>
  apiClient.get<{
    success: boolean;
    roles: RoleWithPermissions[];
    permissions: PermissionItem[];
    industryPacks?: IndustryRolePack[];
  }>('/admin/roles');

export const getRoleDetail = (roleId: string) =>
  apiClient.get<{ success: boolean; role: RoleWithPermissions }>(`/admin/roles/${roleId}`);

export const createCustomRole = (data: {
  code: string;
  name: string;
  description?: string;
  color?: string;
  level?: number;
  isActive?: boolean;
  isSystem?: boolean;
  isProtected?: boolean;
  category?: RoleCategory;
  defaultRoute?: string | null;
  permissions?: RolePermissionAssignment[];
}) => apiClient.post<{ success: boolean; role: RoleWithPermissions }>('/admin/roles', data);

export const updateRole = (
  roleId: string,
  data: {
    name?: string;
    description?: string | null;
    color?: string | null;
    level?: number;
    isProtected?: boolean;
    category?: RoleCategory;
    defaultRoute?: string | null;
  },
) => apiClient.patch<{ success: boolean; role: RoleWithPermissions }>(`/admin/roles/${roleId}`, data);

export const updateRoleStatus = (roleId: string, isActive: boolean, force = false) =>
  apiClient.patch<{ success: boolean; role: RoleWithPermissions }>(
    `/admin/roles/${roleId}/status`,
    { isActive, force },
  );

export const bulkUpdatePresetStatus = (data: {
  roleIds: string[];
  isActive: boolean;
  force?: boolean;
}) =>
  apiClient.post<{
    success: boolean;
    updatedCount: number;
    roleIds: string[];
    isActive: boolean;
  }>('/admin/roles/presets/status', data);

export const resetPresetRole = (roleId: string) =>
  apiClient.post<{ success: boolean; role: RoleWithPermissions }>(
    `/admin/roles/${roleId}/reset-preset`,
  );

export const updateRolePermissions = (
  roleId: string,
  permissions: RolePermissionAssignment[] | string[],
) => {
  const payload =
    permissions.length > 0 && typeof permissions[0] === 'string'
      ? { permissionKeys: permissions as string[] }
      : { permissions: permissions as RolePermissionAssignment[] };
  return apiClient.put<{
    success: boolean;
    roleId: string;
    permissionKeys: string[];
    permissionAssignments: RolePermissionAssignment[];
  }>(`/admin/roles/${roleId}/permissions`, payload);
};

export const cloneRole = (
  sourceRoleId: string,
  data: { code: string; name: string; description?: string; color?: string; level?: number },
) =>
  apiClient.post<{ success: boolean; role: RoleWithPermissions }>(
    `/admin/roles/${sourceRoleId}/clone`,
    data,
  );

export const setRoleUsers = (
  roleId: string,
  assignments: Array<{ userId: string; expiresAt?: string | null; reason?: string | null }>,
) =>
  apiClient.put<{ success: boolean; role: RoleWithPermissions }>(
    `/admin/roles/${roleId}/users`,
    { assignments },
  );

export const deleteCustomRole = (roleId: string, force = false) =>
  apiClient.delete<{ success: boolean; deleted: boolean; unassignedCount?: number }>(
    `/admin/roles/${roleId}${force ? '?force=true' : ''}`,
  );

export const getAdminAuditLogs = (params?: {
  action?: string;
  entityType?: string;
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
  }>('/admin/audit-logs', { params });

// ── Phase 2: Configuration & Security Management ───────────────────────────

export interface CompanySettingItem {
  key: string;
  scope: string;
  value: Record<string, unknown>;
  updatedAt: string;
}

export interface NumberingSequenceItem {
  id: string;
  entityType: string;
  prefix: string;
  suffix: string | null;
  nextNumber: number;
  padding: number;
  isActive: boolean;
}

export interface CustomFieldItem {
  id: string;
  entityType: string;
  fieldKey: string;
  label: string;
  fieldType: string;
  isRequired: boolean;
  isActive: boolean;
}

export type NonWorkingDayClockInPolicy =
  | 'BLOCK'
  | 'REQUIRE_APPROVAL'
  | 'ALLOW_AS_OVERTIME';

export interface WorkScheduleItem {
  id: string;
  name: string;
  workingDays: number[];
  hoursPerDay: string | number;
  holidayClockInPolicy: NonWorkingDayClockInPolicy;
  weekendClockInPolicy: NonWorkingDayClockInPolicy;
  isDefault: boolean;
}

export interface HolidayItem {
  id: string;
  name: string;
  date: string;
  year: number;
  isOptional: boolean;
  description: string | null;
}

export interface IpRuleItem {
  id: string;
  cidrOrIp: string;
  ruleType: 'ALLOW' | 'BLOCK';
  description: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface SecurityEventItem {
  id: string;
  userId: string | null;
  email: string | null;
  eventType: string;
  ipAddress: string | null;
  createdAt: string;
}

export const listCompanySettings = () =>
  apiClient.get<{ success: boolean; settings: CompanySettingItem[] }>('/admin/settings');

export const updateCompanySetting = (key: string, value: Record<string, unknown>) =>
  apiClient.put<{ success: boolean; setting: CompanySettingItem }>(
    `/admin/settings/${encodeURIComponent(key)}`,
    { value },
  );

export const listSequences = () =>
  apiClient.get<{ success: boolean; sequences: NumberingSequenceItem[] }>('/admin/sequences');

export const upsertSequence = (data: {
  entityType: string;
  prefix: string;
  suffix?: string;
  nextNumber?: number;
  padding?: number;
}) => apiClient.put<{ success: boolean; sequence: NumberingSequenceItem }>('/admin/sequences', data);

export const deleteSequence = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/sequences/${id}`);

export const listCustomFields = () =>
  apiClient.get<{ success: boolean; fields: CustomFieldItem[] }>('/admin/custom-fields');

export const createCustomField = (data: {
  entityType: string;
  fieldKey: string;
  label: string;
  fieldType?: string;
  isRequired?: boolean;
}) => apiClient.post<{ success: boolean; field: CustomFieldItem }>('/admin/custom-fields', data);

export const deleteCustomField = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/custom-fields/${id}`);

export const getWorkingDays = () =>
  apiClient.get<{
    success: boolean;
    schedules: WorkScheduleItem[];
    holidays: HolidayItem[];
  }>('/admin/working-days');

export const updateWorkSchedule = (
  id: string,
  data: {
    workingDays?: number[];
    hoursPerDay?: number;
    holidayClockInPolicy?: NonWorkingDayClockInPolicy;
    weekendClockInPolicy?: NonWorkingDayClockInPolicy;
  },
) => apiClient.patch<{ success: boolean }>(`/admin/working-days/schedules/${id}`, data);

export const createHoliday = (data: {
  name: string;
  date: string;
  isOptional?: boolean;
  description?: string;
}) => apiClient.post<{ success: boolean; holiday: HolidayItem }>('/admin/working-days/holidays', data);

export const deleteHoliday = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/working-days/holidays/${id}`);

export const listIpRules = () =>
  apiClient.get<{ success: boolean; rules: IpRuleItem[] }>('/admin/security/ip-rules');

export const createIpRule = (data: {
  cidrOrIp: string;
  ruleType: 'ALLOW' | 'BLOCK';
  description?: string;
}) => apiClient.post<{ success: boolean; rule: IpRuleItem }>('/admin/security/ip-rules', data);

export const deleteIpRule = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/security/ip-rules/${id}`);

export const listSecurityEvents = (params?: { eventType?: string; limit?: number }) =>
  apiClient.get<{ success: boolean; events: SecurityEventItem[] }>('/admin/security/events', {
    params,
  });

// ── Phase 3: Workflows, Integrations & Data Management ─────────────────────

export interface ApprovalWorkflowItem {
  id: string;
  module: string;
  name: string;
  description: string | null;
  isActive: boolean;
  levels: Array<{
    id: string;
    levelOrder: number;
    approverType: string;
    approverRoleCode: string | null;
    minAmount: string | null;
    maxAmount: string | null;
  }>;
}

export interface DelegationItem {
  id: string;
  delegatorId: string;
  delegateId: string;
  module: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  isActive: boolean;
}

export interface ApiCredentialItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  isActive: boolean;
  createdAt: string;
}

export interface WebhookItem {
  id: string;
  name: string;
  url: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
}

export interface WebhookLogItem {
  id: string;
  webhookId: string;
  event: string;
  statusCode: number | null;
  success: boolean;
  createdAt: string;
  webhook: { name: string; url: string };
}

export interface DataJobItem {
  id: string;
  jobType: string;
  entityType: string;
  status: string;
  fileName: string | null;
  totalRows: number;
  processedRows: number;
  createdAt: string;
}

export const listWorkflows = () =>
  apiClient.get<{ success: boolean; workflows: ApprovalWorkflowItem[] }>('/admin/workflows');

export const createWorkflow = (data: {
  module: string;
  name: string;
  description?: string;
  levels: Array<{
    levelOrder: number;
    approverType: 'MANAGER' | 'ROLE' | 'USER';
    approverRoleCode?: string;
    minAmount?: number;
  }>;
}) => apiClient.post<{ success: boolean; workflow: ApprovalWorkflowItem }>('/admin/workflows', data);

export const deleteWorkflow = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/workflows/${id}`);

export const simulateWorkflow = (
  id: string,
  data: { amount?: number; employeeId?: string },
) =>
  apiClient.post<{
    success: boolean;
    simulation: {
      workflowName: string;
      module: string;
      amount: number;
      steps: Array<{ levelOrder: number; approverType: string; resolvedTarget: string }>;
    };
  }>(`/admin/workflows/${id}/simulate`, data);

export const listDelegations = () =>
  apiClient.get<{ success: boolean; delegations: DelegationItem[] }>('/admin/delegations');

export const createDelegation = (data: {
  delegatorId: string;
  delegateId: string;
  module?: string;
  startDate: string;
  endDate: string;
  reason?: string;
}) => apiClient.post<{ success: boolean; delegation: DelegationItem }>('/admin/delegations', data);

export const deleteDelegation = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/delegations/${id}`);

export const listApiKeys = () =>
  apiClient.get<{ success: boolean; keys: ApiCredentialItem[] }>('/admin/api-keys');

export const createApiKey = (data: { name: string; scopes?: string[] }) =>
  apiClient.post<{ success: boolean; credential: ApiCredentialItem; plaintextKey: string }>(
    '/admin/api-keys',
    data,
  );

export const revokeApiKey = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/api-keys/${id}`);

export const listWebhooks = () =>
  apiClient.get<{ success: boolean; webhooks: WebhookItem[] }>('/admin/webhooks');

export const createWebhook = (data: { name: string; url: string; events?: string[] }) =>
  apiClient.post<{ success: boolean; webhook: WebhookItem; signingSecret: string }>(
    '/admin/webhooks',
    data,
  );

export const deleteWebhook = (id: string) =>
  apiClient.delete<{ success: boolean }>(`/admin/webhooks/${id}`);

export const testWebhook = (id: string) =>
  apiClient.post<{ success: boolean }>(`/admin/webhooks/${id}/test`);

export const listWebhookLogs = () =>
  apiClient.get<{ success: boolean; logs: WebhookLogItem[] }>('/admin/webhooks/logs');

export const listDataJobs = () =>
  apiClient.get<{ success: boolean; jobs: DataJobItem[] }>('/admin/data/jobs');

export const exportData = (entityType: string) =>
  apiClient.post<{ success: boolean; job: DataJobItem; rows: unknown[] }>(
    '/admin/data/export',
    { entityType },
  );

export const importHolidays = (
  rows: Array<{ name: string; date: string; isOptional?: boolean }>,
) => apiClient.post<{ success: boolean; job: DataJobItem }>('/admin/data/import-holidays', { rows });

// ── Phase 4: System Monitoring ─────────────────────────────────────────────

export interface SystemLogItem {
  id: string;
  level: string;
  source: string;
  message: string;
  createdAt: string;
}

export interface BackgroundJobItem {
  id: string;
  jobName: string;
  queueName: string;
  status: string;
  attempts: number;
  lastError: string | null;
  runAt: string;
  createdAt: string;
}

export const listSystemLogs = (params?: { level?: string; source?: string }) =>
  apiClient.get<{ success: boolean; logs: SystemLogItem[] }>('/admin/monitoring/logs', {
    params,
  });

export const listBackgroundJobs = () =>
  apiClient.get<{ success: boolean; jobs: BackgroundJobItem[] }>('/admin/monitoring/jobs');

export const retryBackgroundJob = (id: string) =>
  apiClient.post<{ success: boolean }>(`/admin/monitoring/jobs/${id}/retry`);
