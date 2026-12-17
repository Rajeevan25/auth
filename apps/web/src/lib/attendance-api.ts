import { apiClient } from './api';

export type AttendanceStatus =
  | 'PRESENT'
  | 'LATE'
  | 'HALF_DAY'
  | 'ON_LEAVE'
  | 'ABSENT'
  | 'HOLIDAY'
  | 'WEEKEND';

export type BreakType = 'LUNCH' | 'SHORT' | 'OTHER';

export type ShiftType =
  | 'FIXED'
  | 'NIGHT'
  | 'ROTATING'
  | 'FLEXIBLE'
  | 'SPLIT'
  | 'ON_CALL'
  | 'WEEKEND'
  | 'HOLIDAY';

export interface ShiftPolicyDto {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  standardBreakMinutes: number;
  overtimeThresholdMinutes: number;
  trackLateArrival: boolean;
  trackOvertime: boolean;
  shiftType?: ShiftType;
  clockOutUndoMinutes?: number;
  allowMultipleSessions?: boolean;
  maxSessionGapMinutes?: number;
  maxOpenShiftHours?: number | null;
  scheduledHours?: number;
}

export interface AttendanceSessionDto {
  id: string;
  attendanceId: string;
  userId: string;
  clockInAt: string;
  clockOutAt: string | null;
  durationMinutes: number;
  autoClosedReason: string | null;
  notes: string | null;
}

export interface AttendanceBreakDto {
  id: string;
  attendanceId: string;
  startAt: string;
  endAt: string | null;
  durationMinutes: number;
  breakType: BreakType;
}

export interface AttendanceRecordDto {
  id: string;
  userId: string;
  workDate: string;
  clockInAt: string | null;
  clockOutAt: string | null;
  status: AttendanceStatus;
  totalBreakMinutes: number;
  totalWorkingMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  autoClosedReason?: string | null;
  pendingHrApproval?: boolean;
  lastUndoAt?: string | null;
  notes: string | null;
  breaks: AttendanceBreakDto[];
  sessions?: AttendanceSessionDto[];
}

export interface ApprovedLeaveTodayDto {
  id: string;
  durationType: 'FULL_DAY' | 'HALF_DAY_FIRST' | 'HALF_DAY_SECOND' | 'HOURLY';
  leaveTypeName: string;
}

export type AttendanceDayType = 'WORKDAY' | 'WEEKEND' | 'HOLIDAY' | 'ON_LEAVE';
export type AttendanceClockInMode = 'NORMAL' | 'OVERTIME' | 'OVERTIME_APPROVAL' | 'BLOCKED';

export interface TodayAttendanceResponse {
  success: boolean;
  eligible: boolean;
  workDate: string;
  isOvernightActive?: boolean;
  canUndoClockOut?: boolean;
  undoDeadlineAt?: string | null;
  canResumeSession?: boolean;
  resumeBlockedReason?: string | null;
  pendingHrApproval?: boolean;
  shift: ShiftPolicyDto;
  record: AttendanceRecordDto | null;
  approvedLeave: ApprovedLeaveTodayDto | null;
  dayType: AttendanceDayType;
  clockInMode: AttendanceClockInMode;
  holidayName: string | null;
  blockReason: string | null;
  activeBreak: AttendanceBreakDto | null;
  liveMetrics: {
    workingMinutes: number;
    breakMinutes: number;
  };
}

export interface AttendanceHistoryResponse {
  success: boolean;
  eligible: boolean;
  records: AttendanceRecordDto[];
  summary: {
    totalDays: number;
    presentDays: number;
    lateDays: number;
    totalWorkingMinutes: number;
    totalOvertimeMinutes: number;
    totalBreakMinutes: number;
    totalLateMinutes: number;
  };
}

export const getTodayAttendance = () =>
  apiClient.get<TodayAttendanceResponse>('/attendance/me/today');

export const clockInToday = (notes?: string) =>
  apiClient.post<{ success: boolean; record: AttendanceRecordDto }>('/attendance/me/clock-in', {
    notes,
  });

export const clockOutToday = (notes?: string) =>
  apiClient.post<{ success: boolean; record: AttendanceRecordDto }>('/attendance/me/clock-out', {
    notes,
  });

export const undoClockOutToday = () =>
  apiClient.post<{ success: boolean; record: AttendanceRecordDto }>('/attendance/me/undo-clock-out');

export const startAttendanceBreak = (breakType: BreakType = 'SHORT') =>
  apiClient.post<{ success: boolean; break: AttendanceBreakDto }>('/attendance/me/break/start', {
    breakType,
  });

export const endAttendanceBreak = () =>
  apiClient.post<{ success: boolean; break: AttendanceBreakDto }>('/attendance/me/break/end');

export const getAttendanceHistory = (params?: { from?: string; to?: string; limit?: number }) =>
  apiClient.get<AttendanceHistoryResponse>('/attendance/me/history', { params });

export interface AttendanceCorrectionDto {
  id: string;
  userId: string;
  workDate: string;
  requestedClockInAt: string | null;
  requestedClockOutAt: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewComment: string | null;
  createdAt: string;
  reviewer?: { id: string; name: string } | null;
}

export const requestAttendanceCorrection = (payload: {
  workDate: string;
  requestedClockInAt?: string;
  requestedClockOutAt?: string;
  reason: string;
}) =>
  apiClient.post<{ success: boolean; correction: AttendanceCorrectionDto }>(
    '/attendance/me/corrections',
    payload,
  );

export const getMyAttendanceCorrections = () =>
  apiClient.get<{ success: boolean; corrections: AttendanceCorrectionDto[] }>(
    '/attendance/me/corrections',
  );

export interface HrDailyRowDto {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    department?: { id: string; name: string } | null;
    shiftConfig?: { id: string; name: string; startTime: string; endTime: string } | null;
  };
  record: (AttendanceRecordDto & {
    overtimeStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
    approvedOvertimeMinutes?: number;
  }) | null;
  leaveName: string | null;
  holidayName: string | null;
  derivedStatus: AttendanceStatus;
}

export interface HrOverviewResponse {
  success: boolean;
  date: string;
  isWorkday: boolean;
  holidayName: string | null;
  kpis: {
    totalEligible: number;
    presentCount: number;
    lateCount: number;
    onLeaveCount: number;
    absentCount: number;
    avgWorkingMinutes: number;
    totalOvertimeMinutes: number;
  };
  absentEmployees: HrDailyRowDto[];
  lateAndEarly: HrDailyRowDto[];
}

export const getHrAttendanceOverview = (date?: string) =>
  apiClient.get<HrOverviewResponse>('/hr/attendance/overview', {
    params: date ? { date } : undefined,
  });

export const getHrDailyAttendance = (params?: {
  date?: string;
  departmentId?: string;
  status?: string;
  search?: string;
}) =>
  apiClient.get<{
    success: boolean;
    date: string;
    isWorkday: boolean;
    holidayName: string | null;
    rows: HrDailyRowDto[];
  }>('/hr/attendance/daily', { params });

export const getHrMonthlyMatrix = (params?: { month?: string; departmentId?: string }) =>
  apiClient.get<{
    success: boolean;
    month: string;
    daysInMonth: number;
    employees: Array<{
      user: { id: string; name: string; department?: { name: string } | null };
      days: Array<{ date: string; code: string }>;
      summary: {
        presentDays: number;
        lateDays: number;
        absentDays: number;
        totalWorkingMinutes: number;
        totalOvertimeMinutes: number;
      };
    }>;
  }>('/hr/attendance/monthly', { params });

export const getHrAttendanceExceptions = () =>
  apiClient.get<{
    success: boolean;
    corrections: Array<
      AttendanceCorrectionDto & {
        user: { id: string; name: string; email: string; department?: { name: string } | null };
      }
    >;
    overtimeRecords: Array<
      AttendanceRecordDto & {
        overtimeStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
        approvedOvertimeMinutes: number;
        user: { id: string; name: string; department?: { name: string } | null };
      }
    >;
    missedClockOutRecords?: Array<
      AttendanceRecordDto & {
        user: {
          id: string;
          name: string;
          email: string;
          department?: { name: string } | null;
          shiftConfig?: { name: string; startTime: string; endTime: string } | null;
        };
      }
    >;
  }>('/hr/attendance/exceptions');

export const approveMissedClockOut = (
  id: string,
  payload?: { clockOutAt?: string; comment?: string },
) => apiClient.post(`/hr/attendance/missed-clock-out/${id}/approve`, payload ?? {});

export const decideAttendanceCorrection = (
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  comment?: string,
) =>
  apiClient.post(`/hr/attendance/corrections/${id}/decide`, { decision, comment });

export const decideAttendanceOvertime = (
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  approvedMinutes?: number,
) =>
  apiClient.post(`/hr/attendance/overtime/${id}/decide`, { decision, approvedMinutes });

export const getHrShiftsAndUsers = () =>
  apiClient.get<{
    success: boolean;
    shifts: Array<ShiftPolicyDto & { isDefault: boolean }>;
    departments: Array<{ id: string; name: string }>;
    users: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      requiresAttendance: boolean;
      shiftConfigId: string | null;
      department?: { name: string } | null;
    }>;
  }>('/hr/attendance/shifts');

export const createHrShift = (payload: {
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  standardBreakMinutes: number;
  overtimeThresholdMinutes: number;
  trackLateArrival: boolean;
  trackOvertime: boolean;
  shiftType?: ShiftType;
  clockOutUndoMinutes?: number;
  allowMultipleSessions?: boolean;
  maxSessionGapMinutes?: number;
  maxOpenShiftHours?: number | null;
  isDefault: boolean;
}) => apiClient.post('/hr/attendance/shifts', payload);

export const updateHrUserAttendanceConfig = (
  userId: string,
  payload: { requiresAttendance?: boolean; shiftConfigId?: string | null },
) => apiClient.patch(`/hr/attendance/users/${userId}/config`, payload);

export const getHrAttendanceReports = (params?: {
  from?: string;
  to?: string;
  departmentId?: string;
}) =>
  apiClient.get<{
    success: boolean;
    from: string;
    to: string;
    rows: Array<{
      userId: string;
      name: string;
      email: string;
      department: string;
      daysPresent: number;
      lateDays: number;
      totalWorkingMinutes: number;
      totalBreakMinutes: number;
      approvedOvertimeMinutes: number;
    }>;
  }>('/hr/attendance/reports', { params });
