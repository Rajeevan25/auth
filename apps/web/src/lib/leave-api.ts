import { apiClient } from './api';

export type LeaveDurationType = 'FULL_DAY' | 'HALF_DAY_FIRST' | 'HALF_DAY_SECOND' | 'HOURLY';
export type LeaveRequestStatus =
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'RETURNED_FOR_CORRECTION'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'CANCELLED';

export interface LeaveTypeItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isPaid: boolean;
  allowHalfDay: boolean;
  allowHourly: boolean;
  countsWeekends: boolean;
  countsHolidays: boolean;
  color: string;
  isActive: boolean;
}

export interface LeaveBalanceByType {
  id: string;
  leaveTypeId: string;
  code: string;
  name: string;
  color: string;
  isPaid: boolean;
  entitled: number;
  carriedForward: number;
  accrued: number;
  adjusted: number;
  used: number;
  pending: number;
  available: number;
}

export interface LeaveDashboardData {
  year: number;
  kpis: {
    totalEntitlement: number;
    usedLeave: number;
    availableLeave: number;
    pendingRequests: { count: number; days: number };
    upcomingLeave: { count: number; days: number };
    rejectedRequests: number;
  };
  balancesByType: LeaveBalanceByType[];
  upcomingHolidays: Array<{
    id: string;
    name: string;
    date: string;
    isOptional: boolean;
    description?: string | null;
  }>;
  recentActivity: Array<{
    id: string;
    requestNumber: string;
    leaveTypeName: string;
    leaveTypeColor: string;
    startDate: string;
    endDate: string;
    totalDays: number;
    status: LeaveRequestStatus;
    currentStage: string;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    requestId?: string | null;
    title: string;
    message: string;
    type: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

export interface LeaveRequestItem {
  id: string;
  requestNumber: string;
  employeeId: string;
  leaveTypeId: string;
  leaveType: LeaveTypeItem;
  year: number;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  startTime?: string | null;
  endTime?: string | null;
  totalDays: number;
  reason: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  contactDuringLeave?: string | null;
  handoverEmployeeId?: string | null;
  handoverEmployee?: { id: string; name: string; email?: string } | null;
  emergencyContact?: string | null;
  status: LeaveRequestStatus;
  currentStage: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveTimelineStage {
  stage: string;
  title: string;
  description: string;
  status: string;
  actorName: string | null;
  actedAt: string | null;
  comment: string | null;
}

export interface LeaveRequestDetailResponse {
  request: LeaveRequestItem & {
    employee: { id: string; name: string; email: string };
    revisions: Array<{
      id: string;
      changesJson: Record<string, { from: unknown; to: unknown }>;
      note?: string | null;
      createdAt: string;
      changedBy: { id: string; name: string };
    }>;
  };
  timeline: {
    stages: LeaveTimelineStage[];
    expectedNextAction: string;
    approvedBy: Array<{ stage: string; name: string; actedAt: string | null }>;
    rejectedBy: {
      stage: string;
      name: string;
      actedAt: string | null;
      reason: string | null;
    } | null;
  };
  canEdit: boolean;
  canWithdraw: boolean;
}

export const getLeaveDashboard = (year?: number) =>
  apiClient.get<{ success: boolean } & LeaveDashboardData>('/leave/dashboard', {
    params: year ? { year } : undefined,
  });

export const getLeaveBalances = (year?: number) =>
  apiClient.get<{
    success: boolean;
    year: number;
    balances: Array<{
      id: string;
      leaveTypeId: string;
      leaveType: LeaveTypeItem;
      entitled: number;
      carriedForward: number;
      accrued: number;
      adjusted: number;
      used: number;
      pending: number;
      available: number;
      ledger: Array<{
        id: string;
        changeType: string;
        daysDelta: number;
        balanceAfter: number;
        note: string | null;
        requestNumber: string | null;
        createdByName: string;
        createdAt: string;
      }>;
    }>;
  }>('/leave/balances', { params: year ? { year } : undefined });

export const getLeavePolicies = () =>
  apiClient.get<{
    success: boolean;
    leaveTypes: LeaveTypeItem[];
    policies: Array<{
      id: string;
      leaveTypeId: string;
      leaveType: LeaveTypeItem;
      annualQuota: string;
      accrualType: string;
      carryForwardAllowed: boolean;
      maxCarryForwardDays: string;
      minNoticeDays: number;
      maxConsecutiveDays: number | null;
      requiresDocAfterDays: number | null;
      allowNegativeBalance: boolean;
    }>;
    approvalRules: Array<{
      id: string;
      name: string;
      leaveTypeId: string | null;
      departmentId: string | null;
      requireManagerApproval: boolean;
      requireDeptHeadAboveDays: string | null;
      requireHrVerification: boolean;
      leaveType?: { name: string } | null;
      department?: { name: string } | null;
    }>;
    workSchedule: { workingDaysOfWeek: number[]; hoursPerDay: number };
    leaveYears: Array<{
      id: string;
      year: number;
      startDate: string;
      endDate: string;
      isActive: boolean;
      isClosed: boolean;
      carryForwardProcessedAt: string | null;
    }>;
  }>('/leave/policies');

export const getLeaveCalendar = (from?: string, to?: string) =>
  apiClient.get<{
    success: boolean;
    from: string;
    to: string;
    myLeaves: Array<{
      id: string;
      requestNumber: string;
      leaveTypeName: string;
      color: string;
      startDate: string;
      endDate: string;
      totalDays: number;
      status: LeaveRequestStatus;
    }>;
    holidays: Array<{
      id: string;
      name: string;
      date: string;
      isOptional: boolean;
    }>;
    teamLeaves: Array<{
      id: string;
      employeeName: string;
      leaveTypeName: string;
      color: string;
      startDate: string;
      endDate: string;
    }>;
  }>('/leave/calendar', { params: { from, to } });

export const getHandoverCandidates = () =>
  apiClient.get<{
    success: boolean;
    candidates: Array<{ id: string; name: string; email: string }>;
  }>('/leave/handover-candidates');

export const calculateLeaveDays = (data: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  startTime?: string;
  endTime?: string;
  excludeRequestId?: string;
}) =>
  apiClient.post<{
    success: boolean;
    calendarDays: number;
    workingDays: number;
    excludedWeekends: number;
    excludedHolidays: number;
    totalDays: number;
    availableBalance: number;
    requiresDocument: boolean;
    hasOverlap: boolean;
    conflictingRequestNumber: string | null;
    warnings: string[];
  }>('/leave/calculate-days', data);

export const submitLeaveRequest = (data: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  startTime?: string;
  endTime?: string;
  reason: string;
  attachmentUrl?: string;
  attachmentName?: string;
  contactDuringLeave?: string;
  handoverEmployeeId?: string | null;
  emergencyContact?: string;
  idempotencyKey: string;
}) =>
  apiClient.post<{ success: boolean; message: string; request: LeaveRequestItem }>(
    '/leave/requests',
    data,
  );

export const listMyLeaveRequests = (params?: {
  year?: number;
  status?: string;
  leaveTypeId?: string;
  page?: number;
  limit?: number;
}) =>
  apiClient.get<{
    success: boolean;
    total: number;
    page: number;
    limit: number;
    requests: LeaveRequestItem[];
  }>('/leave/requests', { params });

export const getLeaveRequestDetail = (id: string) =>
  apiClient.get<{ success: boolean } & LeaveRequestDetailResponse>(
    `/leave/requests/${id}`,
  );

export const updateAndResubmitLeaveRequest = (
  id: string,
  data: {
    startDate?: string;
    endDate?: string;
    durationType?: LeaveDurationType;
    reason?: string;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
  },
) =>
  apiClient.patch<{ success: boolean; message: string; request: LeaveRequestItem }>(
    `/leave/requests/${id}`,
    data,
  );

export const withdrawLeaveRequest = (id: string) =>
  apiClient.post<{ success: boolean; message: string; request: LeaveRequestItem }>(
    `/leave/requests/${id}/withdraw`,
  );

export const getLeaveAnalytics = (year?: number) =>
  apiClient.get<{
    success: boolean;
    year: number;
    monthlyUsage: Array<{ month: number; days: number }>;
    byType: Array<{ name: string; color: string; days: number }>;
  }>('/leave/analytics', { params: year ? { year } : undefined });

// ─── Team / Organization (Leave Management) ───────────────────────────────────

export type LeaveScope = 'TEAM' | 'ORGANIZATION';

export const listTeamLeaveRequests = (params?: {
  year?: number;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) =>
  apiClient.get<{
    success: boolean;
    scope: LeaveScope;
    total: number;
    page: number;
    limit: number;
    requests: Array<{
      id: string;
      requestNumber: string;
      employee: {
        id: string;
        name: string;
        email: string;
        department?: { name: string } | null;
      };
      leaveType: LeaveTypeItem;
      startDate: string;
      endDate: string;
      durationType: LeaveDurationType;
      totalDays: number;
      status: LeaveRequestStatus;
      currentStage: string;
      createdAt: string;
    }>;
  }>('/leave/team/requests', { params });

export const getTeamLeaveCalendar = (from?: string, to?: string) =>
  apiClient.get<{
    success: boolean;
    scope: LeaveScope;
    from: string;
    to: string;
    leaves: Array<{
      id: string;
      requestNumber: string;
      employeeName: string;
      leaveTypeName: string;
      color: string;
      startDate: string;
      endDate: string;
      totalDays: number;
      status: LeaveRequestStatus;
    }>;
    holidays: Array<{ id: string; name: string; date: string; isOptional: boolean }>;
  }>('/leave/team/calendar', { params: { from, to } });

export const getTeamLeaveAnalytics = (year?: number) =>
  apiClient.get<{
    success: boolean;
    scope: LeaveScope;
    year: number;
    summary: {
      approvedRequests: number;
      approvedDays: number;
      pendingRequests: number;
      rejectedRequests: number;
    };
    monthlyUsage: Array<{ month: number; days: number }>;
    byType: Array<{ name: string; color: string; days: number }>;
    departmentSummary: Array<{
      departmentName: string;
      totalDays: number;
      requestsCount: number;
    }>;
  }>('/leave/team/analytics', { params: year ? { year } : undefined });

export const getPendingApprovalCount = () =>
  apiClient.get<{ success: boolean; count: number }>('/leave/approvals/pending/count');

export const markLeaveNotificationRead = (id: string) =>
  apiClient.patch(`/leave/notifications/${id}/read`);

// ─── Approvals ────────────────────────────────────────────────────────────────

export const listPendingApprovals = () =>
  apiClient.get<{
    success: boolean;
    items: Array<{
      stepId: string;
      stage: string;
      requestId: string;
      requestNumber: string;
      employee: {
        id: string;
        name: string;
        email: string;
        department?: { name: string } | null;
      };
      leaveType: LeaveTypeItem;
      startDate: string;
      endDate: string;
      durationType: LeaveDurationType;
      totalDays: number;
      reason: string;
      attachmentUrl?: string | null;
      createdAt: string;
    }>;
  }>('/leave/approvals/pending');

export const actOnLeaveApproval = (
  requestId: string,
  data: { action: 'APPROVE' | 'REJECT' | 'RETURN_FOR_CORRECTION'; comment?: string },
) =>
  apiClient.post<{ success: boolean; message: string }>(
    `/leave/approvals/${requestId}/action`,
    data,
  );

// ─── Admin / SuperAdmin ───────────────────────────────────────────────────────

export const createLeaveYear = (data: {
  year: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}) => apiClient.post('/leave/admin/years', data);

export const activateLeaveYear = (year: number) =>
  apiClient.patch(`/leave/admin/years/${year}/activate`);

export const runLeaveAccrual = (data: { year: number; month: number }) =>
  apiClient.post<{ success: boolean; message: string; creditedCount: number }>(
    '/leave/admin/accruals/run',
    data,
  );

export const runCarryForward = (data: { fromYear: number; toYear: number }) =>
  apiClient.post<{ success: boolean; message: string; carriedRecords: number }>(
    '/leave/admin/carry-forward/run',
    data,
  );

export const upsertLeavePolicy = (data: {
  id?: string;
  leaveTypeId: string;
  annualQuota: number;
  accrualType: 'UPFRONT' | 'MONTHLY' | 'QUARTERLY';
  carryForwardAllowed: boolean;
  maxCarryForwardDays: number;
  minNoticeDays: number;
  maxConsecutiveDays?: number | null;
  requiresDocAfterDays?: number | null;
  allowNegativeBalance: boolean;
}) => apiClient.post('/leave/admin/policies', data);

export const upsertApprovalRule = (data: {
  id?: string;
  name: string;
  leaveTypeId?: string | null;
  departmentId?: string | null;
  requireManagerApproval: boolean;
  requireDeptHeadAboveDays?: number | null;
  requireHrVerification: boolean;
}) => apiClient.post('/leave/admin/approval-rules', data);

export const createHoliday = (data: {
  name: string;
  date: string;
  isOptional: boolean;
  description?: string;
}) => apiClient.post('/leave/admin/holidays', data);

export const deleteHoliday = (id: string) =>
  apiClient.delete(`/leave/admin/holidays/${id}`);
