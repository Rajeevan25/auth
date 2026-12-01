import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  deleteTimeEntry,
  getWeekTimesheet,
  TimesheetStatus,
} from '../../lib/timesheet-api';

function formatMins(totalMins: number): string {
  const m = Math.max(0, Math.round(totalMins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatDayHeader(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export const TIMESHEET_STATUS_BADGE: Record<TimesheetStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  SUBMITTED: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  RETURNED: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
};

interface MyTimesheetTabProps {
  weekStart: string;
  onChangeWeek: (nextWeekStart: string) => void;
  onQuickLogDate: (dateStr: string) => void;
}

export const MyTimesheetTab: React.FC<MyTimesheetTabProps> = ({
  weekStart,
  onChangeWeek,
  onQuickLogDate,
}) => {
  const queryClient = useQueryClient();

  const weekQuery = useQuery({
    queryKey: ['timesheet-week', weekStart],
    queryFn: () => getWeekTimesheet(weekStart).then((r) => r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTimeEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timesheet-week', weekStart] });
      queryClient.invalidateQueries({ queryKey: ['timesheet-projects'] });
    },
  });

  if (weekQuery.isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading weekly timesheet...
      </div>
    );
  }

  const data = weekQuery.data;
  if (!data) return null;

  const { timesheet, days, missingDates } = data;
  const isLocked = timesheet.status === 'SUBMITTED' || timesheet.status === 'APPROVED';

  return (
    <div className="space-y-6">
      {/* Week Selector & Status Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeWeek(addDays(data.weekStart, -7))}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            title="Previous Week"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white">
            {formatDayHeader(data.weekStart)} – {formatDayHeader(data.weekEnd)}
          </div>
          <button
            type="button"
            onClick={() => onChangeWeek(addDays(data.weekStart, 7))}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            title="Next Week"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeWeek(new Date().toISOString().slice(0, 10))}
            className="ml-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            This Week
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full border ${
              TIMESHEET_STATUS_BADGE[timesheet.status]
            }`}
          >
            Status: {timesheet.status}
          </span>
          {!isLocked && (
            <button
              type="button"
              onClick={() => onQuickLogDate(data.weekStart)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Entry
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weekly Total</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {formatMins(timesheet.totalMinutes)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Billable / Non-Billable</p>
          <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">
            <span className="text-emerald-600 dark:text-emerald-400">
              {formatMins(timesheet.billableMinutes)}
            </span>{' '}
            <span className="text-slate-400 font-normal">/</span>{' '}
            <span className="text-slate-600 dark:text-slate-300">
              {formatMins(timesheet.nonBillableMinutes)}
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Break Duration</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatMins(timesheet.breakMinutes)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Missing Time Entries</p>
          <p
            className={`text-2xl font-bold mt-1 ${
              missingDates.length > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {missingDates.length} {missingDates.length === 1 ? 'day' : 'days'}
          </p>
        </div>
      </div>

      {/* Missing Entries Banner */}
      {missingDates.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold">Missing time entries detected:</span>{' '}
              {missingDates.map((m) => formatDayHeader(m.date)).join(', ')}
            </div>
          </div>
          {!isLocked && (
            <button
              type="button"
              onClick={() => onQuickLogDate(missingDates[0].date)}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium shrink-0"
            >
              Log {formatDayHeader(missingDates[0].date)}
            </button>
          )}
        </div>
      )}

      {/* Daily Working Hours Breakdown */}
      <div className="space-y-3">
        {days.map((day) => {
          const isMissing = missingDates.some((m) => m.date === day.date);
          return (
            <div
              key={day.date}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {formatDayHeader(day.date)}
                  </span>
                  {day.isHoliday && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                      Holiday: {day.holidayName}
                    </span>
                  )}
                  {day.isOnLeave && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      On Approved Leave
                    </span>
                  )}
                  {!day.isWorkday && !day.isHoliday && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      Weekend
                    </span>
                  )}
                  {isMissing && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Missing Entry
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  {day.attendance && (
                    <span>
                      Attendance: <strong>{formatMins(day.attendance.totalWorkingMinutes)}</strong>
                    </span>
                  )}
                  <span>
                    Break: <strong>{formatMins(day.breakMinutes)}</strong>
                  </span>
                  <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                    Daily Total: {formatMins(day.totalMinutes)}
                  </span>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => onQuickLogDate(day.date)}
                      className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Log
                    </button>
                  )}
                </div>
              </div>

              {day.entries.length === 0 ? (
                <div className="px-5 py-3 text-xs text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  No time entries logged for this day.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {day.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900 dark:text-white">
                            {entry.project.name}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-700 dark:text-slate-300">
                            {entry.task.name}
                          </span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                              entry.isBillable
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {entry.isBillable ? 'Billable' : 'Non-Billable'}
                          </span>
                        </div>
                        {entry.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {entry.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 shrink-0">
                        <span>
                          {entry.startTime} – {entry.endTime}
                        </span>
                        <span>Break: {entry.breakMinutes}m</span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {formatMins(entry.totalMinutes)}
                        </span>
                        {!isLocked && (
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(entry.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete Entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
