import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Calendar, ChevronLeft, ChevronRight, History } from 'lucide-react';
import {
  getMyProjects,
  getTimesheetCalendar,
  getTimesheetHistory,
  TimesheetStatus,
} from '../../lib/timesheet-api';
import { TIMESHEET_STATUS_BADGE } from './MyTimesheetTab';

function formatMins(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

export const ProjectsTasksTab: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['timesheet-projects'],
    queryFn: () => getMyProjects().then((r) => r.data.projects),
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading assigned projects...
      </div>
    );
  }

  const projects = data ?? [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {projects.map((project) => (
        <div
          key={project.id}
          className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {project.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {project.code} {project.clientName ? `· ${project.clientName}` : ''}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {formatMins(project.loggedMinutes)} logged
            </span>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Assigned Tasks
            </p>
            <div className="flex flex-wrap gap-2">
              {project.tasks.map((task) => (
                <span
                  key={task.id}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                >
                  {task.name}
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      task.isBillable ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                    title={task.isBillable ? 'Billable' : 'Non-Billable'}
                  />
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const TimesheetCalendarTab: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`,
  );

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const { data, isLoading } = useQuery({
    queryKey: ['timesheet-calendar', month],
    queryFn: () => getTimesheetCalendar(month).then((r) => r.data),
  });

  const days = data?.days ?? [];
  const firstPad = days.length > 0 ? days[0].isoWeekday - 1 : 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Working Schedule ({month})
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500 py-8 text-center">Loading calendar...</p>
      ) : (
        <div className="grid grid-cols-7 gap-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div
              key={d}
              className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 py-1"
            >
              {d}
            </div>
          ))}
          {Array.from({ length: firstPad }).map((_, i) => (
            <div key={`pad-${i}`} className="h-20 rounded-lg bg-slate-50/40 dark:bg-slate-950/30" />
          ))}
          {days.map((day) => {
            const dayNum = Number(day.date.slice(8, 10));
            return (
              <div
                key={day.date}
                className={`h-20 rounded-lg border p-2 flex flex-col justify-between text-xs ${
                  !day.isWorkday
                    ? 'bg-slate-50 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{dayNum}</span>
                  {day.loggedMinutes > 0 && (
                    <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                      {formatMins(day.loggedMinutes)}
                    </span>
                  )}
                </div>
                <div className="space-y-0.5 truncate">
                  {day.holidayName && (
                    <div className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 truncate">
                      {day.holidayName}
                    </div>
                  )}
                  {day.leaveName && (
                    <div className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 truncate">
                      {day.leaveName}
                    </div>
                  )}
                  {day.attendanceMinutes > 0 && (
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate">
                      Att: {formatMins(day.attendanceMinutes)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const TimesheetHistoryTab: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<TimesheetStatus | ''>('');

  const { data, isLoading } = useQuery({
    queryKey: ['timesheet-history', statusFilter],
    queryFn: () =>
      getTimesheetHistory({
        status: statusFilter || undefined,
      }).then((r) => r.data.timesheets),
  });

  const timesheets = data ?? [];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Previous Timesheets &amp; Approved Records
          </h3>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TimesheetStatus | '')}
          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="RETURNED">Returned</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading history...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Entries</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Billable</th>
                <th className="px-4 py-3">Breaks</th>
                <th className="px-4 py-3">Approver</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {timesheets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No timesheets found for the selected filter.
                  </td>
                </tr>
              ) : (
                timesheets.map((ts) => (
                  <tr key={ts.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {ts.periodStart.slice(0, 10)} → {ts.periodEnd.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {ts._count?.entries ?? 0}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {formatMins(ts.totalMinutes)}
                    </td>
                    <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                      {formatMins(ts.billableMinutes)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatMins(ts.breakMinutes)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {ts.approver?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                          TIMESHEET_STATUS_BADGE[ts.status]
                        }`}
                      >
                        {ts.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
