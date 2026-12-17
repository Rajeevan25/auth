import { apiClient } from './api';
import type {
  User,
  Department,
  Designation,
  UserProfile,
  PaginatedResponse,
  RoleMeta,
  UserRole,
} from '../types';

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const changePassword = (data: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) => apiClient.post<{ success: boolean; message: string }>('/auth/change-password', data);

// ─── Users / Me ───────────────────────────────────────────────────────────────
export const getMyProfile = () =>
  apiClient.get<{ success: boolean; user: User }>('/users/me/profile');

export const updateMyProfile = (data: Partial<UserProfile> & { name?: string }) =>
  apiClient.patch<{ success: boolean; user: User }>('/users/me/profile', data);

export interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  departmentId?: string;
  designationId?: string;
  isActive?: boolean;
}

export const getUsers = (params?: ListUsersParams) =>
  apiClient.get<{ success: boolean } & PaginatedResponse<User>>('/users', { params });

export const getUserById = (id: string) =>
  apiClient.get<{ success: boolean; user: User }>(`/users/${id}`);

export interface UserActivitySummary {
  leaveBalances: Array<{
    id: string;
    year: number;
    entitled: string | number;
    carriedForward: string | number;
    accrued: string | number;
    adjusted: string | number;
    used: string | number;
    pending: string | number;
    leaveType: { id: string; name: string; code: string };
  }>;
  leaveRequests: Array<{
    id: string;
    requestNumber: string;
    startDate: string;
    endDate: string;
    totalDays: string | number;
    status: string;
    leaveType: { id: string; name: string; code: string };
  }>;
  attendanceRecords: Array<{
    id: string;
    workDate: string;
    clockInAt?: string | null;
    clockOutAt?: string | null;
    status: string;
    totalWorkingMinutes: number;
    overtimeMinutes: number;
    lateMinutes: number;
  }>;
  timesheets: Array<{
    id: string;
    periodStart: string;
    periodEnd: string;
    status: string;
    totalMinutes: number;
    billableMinutes: number;
    submittedAt?: string | null;
  }>;
}

export const getUserActivitySummary = (id: string) =>
  apiClient.get<{ success: boolean } & UserActivitySummary>(`/users/${id}/activity-summary`);

export const createUser = (data: {
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  departmentId?: string | null;
  designationId?: string | null;
  managerId?: string | null;
  branchId?: string | null;
  shiftConfigId?: string | null;
  profile?: Partial<UserProfile>;
}) =>
  apiClient.post<{
    success: boolean;
    message: string;
    user: User;
    inviteSent: boolean;
    sentTo: string;
    tempPassword: string;
  }>('/users', data);

export const updateUser = (
  id: string,
  data: { name?: string; email?: string; profile?: Partial<UserProfile> },
) => apiClient.patch<{ success: boolean; user: User }>(`/users/${id}`, data);

export const updateUserOrg = (
  id: string,
  data: {
    role?: UserRole;
    departmentId?: string | null;
    designationId?: string | null;
    managerId?: string | null;
  },
) => apiClient.patch<{ success: boolean; user: User }>(`/users/${id}/org`, data);

export const updateUserStatus = (
  id: string,
  data: { isActive?: boolean; unlockAccount?: boolean },
) => apiClient.patch<{ success: boolean; user: User }>(`/users/${id}/status`, data);

// ─── Departments ──────────────────────────────────────────────────────────────
export const getDepartments = (params?: { search?: string; isActive?: boolean; page?: number; limit?: number }) =>
  apiClient.get<{ success: boolean; departments: Department[]; meta: PaginatedResponse<Department>['meta'] }>(
    '/departments',
    { params },
  );

export const getDepartmentById = (id: string) =>
  apiClient.get<{ success: boolean; department: Department }>(`/departments/${id}`);

export interface DepartmentMutationPayload {
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  parentDepartmentId?: string | null;
  budget?: number | null;
  budgetCurrency?: string;
  branchLocation?: string | null;
  costCenter?: string | null;
  objectivesSummary?: string | null;
}

export const createDepartment = (data: DepartmentMutationPayload) =>
  apiClient.post<{ success: boolean; department: Department }>('/departments', data);

export const updateDepartment = (
  id: string,
  data: Partial<DepartmentMutationPayload> & { isActive?: boolean },
) => apiClient.patch<{ success: boolean; department: Department }>(`/departments/${id}`, data);

export const deactivateDepartment = (id: string) =>
  apiClient.delete<{ success: boolean; message: string }>(`/departments/${id}`);

// ─── Designations ─────────────────────────────────────────────────────────────
export const getDesignations = (params?: {
  search?: string;
  isActive?: boolean;
  category?: string;
  track?: string;
  departmentId?: string;
  isPreset?: boolean;
  page?: number;
  limit?: number;
}) =>
  apiClient.get<{
    success: boolean;
    designations: Designation[];
    meta?: PaginatedResponse<Designation>['meta'];
  }>('/designations', { params });

export const getDesignationById = (id: string) =>
  apiClient.get<{ success: boolean; designation: Designation }>(`/designations/${id}`);

export const getDesignationPacks = () =>
  apiClient.get<{
    success: boolean;
    packs: Array<{
      id: string;
      name: string;
      description: string;
      designationCodes: string[];
      designationIds: string[];
      totalCount: number;
      activeCount: number;
      inactiveCount: number;
    }>;
  }>('/designations/packs');

export const updateDesignationPackStatus = (data: {
  packId?: string;
  designationIds?: string[];
  isActive: boolean;
}) =>
  apiClient.post<{
    success: boolean;
    packId: string | null;
    isActive: boolean;
    updatedCount: number;
  }>('/designations/packs/status', data);

export const getUnassignedDesignationUsers = () =>
  apiClient.get<{
    success: boolean;
    count: number;
    users: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      department: { id: string; name: string; code: string } | null;
    }>;
  }>('/designations/unassigned-users');

export const createDesignation = (data: {
  name: string;
  code: string;
  level: number;
  leaveQuota: number;
  description?: string | null;
  category?: string;
  track?: string;
  departmentId?: string | null;
  wfhEligible?: boolean;
  defaultRoleCode?: string | null;
}) => apiClient.post<{ success: boolean; designation: Designation }>('/designations', data);

export const updateDesignation = (
  id: string,
  data: {
    name?: string;
    code?: string;
    level?: number;
    leaveQuota?: number;
    description?: string | null;
    category?: string;
    track?: string;
    departmentId?: string | null;
    wfhEligible?: boolean;
    defaultRoleCode?: string | null;
    isActive?: boolean;
  },
) => apiClient.patch<{ success: boolean; designation: Designation }>(`/designations/${id}`, data);

export const reactivateDesignation = (id: string) =>
  apiClient.patch<{ success: boolean; designation: Designation }>(`/designations/${id}/reactivate`);

export const deactivateDesignation = (id: string) =>
  apiClient.delete<{ success: boolean; message: string }>(`/designations/${id}`);

export interface OrgDirectoryEntry {
  id: string;
  name: string;
  email: string;
  managerId: string | null;
  department: { id: string; name: string; code: string } | null;
  designation: { id: string; name: string; code: string; level: number } | null;
  manager: { id: string; name: string } | null;
}

export const getOrgDirectory = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  designationId?: string;
}) =>
  apiClient.get<{
    success: boolean;
    enabled: boolean;
    entries: OrgDirectoryEntry[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }>('/org/directory', { params });

export const updateOrgDirectoryVisibility = (enabled: boolean) =>
  apiClient.patch<{ success: boolean; enabled: boolean }>('/org/directory/visibility', {
    enabled,
  });

// ─── Roles ────────────────────────────────────────────────────────────────────
export const getRoles = () =>
  apiClient.get<{ success: boolean; roles: RoleMeta[] }>('/roles');

export const getAssignableRoles = () =>
  apiClient.get<{ success: boolean; roles: RoleMeta[] }>('/roles/assignable');

export const LEADERSHIP_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'FINANCE_MANAGER',
  'MANAGER',
]);

export const isLeadershipRole = (role?: UserRole | null): boolean =>
  Boolean(role && LEADERSHIP_ROLES.has(role));
