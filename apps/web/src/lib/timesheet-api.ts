import { apiClient } from './api';

export type TimesheetStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'RETURNED';

export interface ProjectTaskDto {
  id: string;
  projectId: string;
  name: string;
  isBillable: boolean;
  isActive: boolean;
}

export interface ProjectDto {
  id: string;
  code: string;
  name: string;
  clientName: string | null;
  isBillableDefault: boolean;
  isActive: boolean;
  memberRole: string | null;
  loggedMinutes: number;
  tasks: ProjectTaskDto[];
}

export interface TimeEntryDto {
  id: string;
  timesheetId: string;
  projectId: string;
  taskId: string;
  workDate: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  totalMinutes: number;
  isBillable: boolean;
  description: string | null;
  project: { id: string; code: string; name: string };
  task: { id: string; name: string };
}

export interface TimesheetDayDto {
  date: string;
  isoWeekday: number;
  isWorkday: boolean;
  isHoliday: boolean;
  holidayName: string | null;
  isOnLeave: boolean;
  attendance: {
    workDate: string;
    totalWorkingMinutes: number;
    totalBreakMinutes: number;
    status: string;
  } | null;
  entries: TimeEntryDto[];
  totalMinutes: number;
  billableMinutes: number;
  nonBillableMinutes: number;
  breakMinutes: number;
}

export interface MissingDateDto {
  date: string;
  expectedMinutes: number;
  loggedMinutes: number;
  missingMinutes: number;
}

export interface TimesheetDto {
  id: string;
  userId: string;
  periodType: 'WEEKLY' | 'DAILY';
  periodStart: string;
  periodEnd: string;
  status: TimesheetStatus;
  totalMinutes: number;
  billableMinutes: number;
  nonBillableMinutes: number;
  breakMinutes: number;
  submittedAt: string | null;
  approverId: string | null;
  decidedAt: string | null;
  returnReason: string | null;
  approver?: { id: string; name: string; email: string } | null;
  approvalLogs?: Array<{
    id: string;
    action: string;
    comment: string | null;
    createdAt: string;
    actor: { id: string; name: string };
  }>;
  _count?: { entries: number };
}

export interface WeekTimesheetResponse {
  success: boolean;
  timesheet: TimesheetDto;
  weekStart: string;
  weekEnd: string;
  expectedDailyMinutes: number;
  days: TimesheetDayDto[];
  missingDates: MissingDateDto[];
}

export interface CalendarDayDto {
  date: string;
  isoWeekday: number;
  isWorkday: boolean;
  holidayName: string | null;
  leaveName: string | null;
  loggedMinutes: number;
  billableMinutes: number;
  attendanceMinutes: number;
  attendanceStatus: string | null;
}

export interface CreateTimeEntryPayload {
  projectId: string;
  taskId: string;
  workDate: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  isBillable: boolean;
  description?: string;
}

export const getMyProjects = () =>
  apiClient.get<{ success: boolean; projects: ProjectDto[] }>('/timesheets/me/projects');

export const getWeekTimesheet = (weekStart?: string) =>
  apiClient.get<WeekTimesheetResponse>('/timesheets/me/week', {
    params: weekStart ? { weekStart } : undefined,
  });

export const createTimeEntry = (payload: CreateTimeEntryPayload) =>
  apiClient.post<{ success: boolean; entry: TimeEntryDto; timesheet: TimesheetDto }>(
    '/timesheets/me/entries',
    payload,
  );

export const updateTimeEntry = (id: string, payload: Partial<CreateTimeEntryPayload>) =>
  apiClient.patch<{ success: boolean; entry: TimeEntryDto }>(
    `/timesheets/me/entries/${id}`,
    payload,
  );

export const deleteTimeEntry = (id: string) =>
  apiClient.delete<{ success: boolean; deletedId: string }>(`/timesheets/me/entries/${id}`);

export const getTimesheetCalendar = (month?: string) =>
  apiClient.get<{
    success: boolean;
    month: string;
    expectedDailyMinutes: number;
    days: CalendarDayDto[];
  }>('/timesheets/me/calendar', { params: month ? { month } : undefined });

export const getTimesheetHistory = (params?: {
  status?: TimesheetStatus;
  year?: number;
  limit?: number;
}) =>
  apiClient.get<{ success: boolean; timesheets: TimesheetDto[] }>('/timesheets/me/history', {
    params,
  });

export const submitTimesheet = (timesheetId: string, comment?: string) =>
  apiClient.post<{ success: boolean; timesheet: TimesheetDto }>('/timesheets/me/submit', {
    timesheetId,
    comment,
  });

export interface PendingApprovalTimesheetDto extends TimesheetDto {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    department?: { name: string } | null;
  };
  entries: TimeEntryDto[];
}

export const getPendingTimesheetApprovals = () =>
  apiClient.get<{ success: boolean; timesheets: PendingApprovalTimesheetDto[] }>(
    '/timesheets/approvals/pending',
  );

export const decideTimesheet = (
  id: string,
  decision: 'APPROVED' | 'REJECTED' | 'RETURNED',
  comment?: string,
) =>
  apiClient.post<{ success: boolean; timesheet: TimesheetDto }>(
    `/timesheets/approvals/${id}/decide`,
    { decision, comment },
  );
