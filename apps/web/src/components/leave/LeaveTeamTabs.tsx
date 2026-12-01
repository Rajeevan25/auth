import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react';
import {
  getTeamLeaveAnalytics,
  getTeamLeaveCalendar,
  listTeamLeaveRequests,
  type LeaveScope,
} from '../../lib/leave-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { STATUS_BADGE } from './leave-ui.utils';
import { LeaveTypeBreakdown, MonthlyUsageChart } from './LeaveSecondaryTabs';

const ScopeBadge: React.FC<{ scope?: LeaveScope }> = ({ scope }) =>
  scope ? (
    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
      {scope === 'ORGANIZATION' ? 'Whole organization' : 'My team'}
    </span>
  ) : null;

// ─── Team Requests ────────────────────────────────────────────────────────────
export const TeamRequestsTab: React.FC<{
  year: number;
  onSelectRequest: (id: string) => void;
}> = ({ year, onSelectRequest }) => {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['leave-team-requests', year, status, search, page],
    queryFn: () =>
      listTeamLeaveRequests({
        year,
        status: status || undefined,
        search: search.trim() || undefined,
        page,
        limit,
      }).then((r) => r.data),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Team Leave Requests ({data?.total ?? 0})
          </h3>
          <ScopeBadge scope={data?.scope} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search employee or request #"
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-56"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="RETURNED_FOR_CORRECTION">Returned for Correction</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="WITHDRAWN">Withdrawn</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : !data || data.requests.length === 0 ? (
          <p className="text-xs text-slate-500 py-10 text-center">
            No team leave requests found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.requests.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onSelectRequest(r.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {r.employee.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {r.employee.department?.name ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {r.requestNumber}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: r.leaveType.color }}
                        />
                        {r.leaveType.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {r.startDate} → {r.endDate}
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.totalDays}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {r.currentStage.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[r.status].className}`}
                      >
                        {STATUS_BADGE[r.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 text-brand-600 font-semibold">
                        <Eye className="w-3.5 h-3.5" /> Timeline
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data && totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-slate-600 dark:text-slate-300">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

// ─── Team Calendar ────────────────────────────────────────────────────────────
export const TeamCalendarTab: React.FC<{ onSelectRequest: (id: string) => void }> = ({
  onSelectRequest,
}) => {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  });

  const y = cursor.getUTCFullYear();
  const m = cursor.getUTCMonth();
  const from = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const to = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);

  const { data, isLoading } = useQuery({
    queryKey: ['leave-team-calendar', from, to],
    queryFn: () => getTeamLeaveCalendar(from, to).then((r) => r.data),
  });

  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const monthLabel = cursor.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Team Calendar — {monthLabel}
          </h3>
          <ScopeBadge scope={data?.scope} />
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-brand-500" /> Approved
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded border-2 border-dashed border-amber-500" /> Pending
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-indigo-200" /> Holiday
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCursor(new Date(Date.UTC(y, m - 1, 1)))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(Date.UTC(y, m + 1, 1)))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="py-12 flex justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 pb-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[92px] rounded-xl bg-slate-50/40 dark:bg-slate-800/20" />
            ))}
            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const holiday = data.holidays.find((h) => h.date === dateStr);
              const dayLeaves = data.leaves.filter(
                (l) => dateStr >= l.startDate && dateStr <= l.endDate,
              );

              return (
                <div
                  key={dateStr}
                  className="min-h-[92px] p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-[10px] space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{day}</span>
                    {dayLeaves.length > 0 && (
                      <span className="text-[9px] font-bold text-slate-500">
                        {dayLeaves.length} off
                      </span>
                    )}
                  </div>
                  {holiday && (
                    <div className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 truncate font-medium">
                      {holiday.name}
                    </div>
                  )}
                  {dayLeaves.slice(0, 3).map((l) => {
                    const isApproved = l.status === 'APPROVED';
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => onSelectRequest(l.id)}
                        title={`${l.employeeName} — ${l.leaveTypeName} (${STATUS_BADGE[l.status].label})`}
                        className={`w-full text-left px-1.5 py-0.5 rounded truncate font-medium ${
                          isApproved
                            ? 'text-white'
                            : 'border border-dashed border-amber-500 text-amber-700 dark:text-amber-300'
                        }`}
                        style={isApproved ? { backgroundColor: l.color } : undefined}
                      >
                        {l.employeeName}
                      </button>
                    );
                  })}
                  {dayLeaves.length > 3 && (
                    <div className="text-[9px] text-slate-500">+{dayLeaves.length - 3} more</div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

// ─── Team / Organization Reports ──────────────────────────────────────────────
export const TeamReportsTab: React.FC<{ year: number }> = ({ year }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['leave-team-analytics', year],
    queryFn: () => getTeamLeaveAnalytics(year).then((r) => r.data),
  });

  if (isLoading || !data) {
    return (
      <div className="py-12 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const label = data.scope === 'ORGANIZATION' ? 'Organization' : 'Team';
  const cards = [
    { label: 'Approved Requests', value: data.summary.approvedRequests },
    { label: 'Approved Days', value: data.summary.approvedDays },
    { label: 'Pending Requests', value: data.summary.pendingRequests },
    { label: 'Rejected Requests', value: data.summary.rejectedRequests },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {label} Leave Report ({data.year})
        </h3>
        <ScopeBadge scope={data.scope} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <p className="text-xs font-semibold text-slate-500">{c.label}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <MonthlyUsageChart
        title={`${label} Monthly Approved Leave`}
        monthlyUsage={data.monthlyUsage}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LeaveTypeBreakdown title={`${label} Leave by Type`} byType={data.byType} />

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Leave Usage by Department
          </h3>
          {data.departmentSummary.length === 0 ? (
            <p className="text-xs text-slate-500">No approved leave yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {data.departmentSummary.map((d) => (
                <div key={d.departmentName} className="py-2.5 flex justify-between">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {d.departmentName}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {d.requestsCount} request(s) · <strong>{d.totalDays} days</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
