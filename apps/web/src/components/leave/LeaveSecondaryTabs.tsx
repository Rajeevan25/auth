import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, ShieldCheck } from 'lucide-react';
import {
  getLeaveAnalytics,
  getLeaveBalances,
  getLeaveCalendar,
  getLeavePolicies,
  listMyLeaveRequests,
} from '../../lib/leave-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatDateTime, STATUS_BADGE } from './leave-ui.utils';

// ─── 1. My Requests Tab ───────────────────────────────────────────────────────
export const MyRequestsTab: React.FC<{
  year: number;
  onSelectRequest: (id: string) => void;
}> = ({ year, onSelectRequest }) => {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { data, isLoading } = useQuery({
    queryKey: ['leave-requests', year, statusFilter],
    queryFn: () =>
      listMyLeaveRequests({
        year,
        status: statusFilter || undefined,
      }).then((r) => r.data),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          My Leave Requests ({data?.total ?? 0})
        </h3>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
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

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : !data || data.requests.length === 0 ? (
          <p className="text-xs text-slate-500 py-10 text-center">
            No leave requests found matching your filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Track</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.requests.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onSelectRequest(r.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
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
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          STATUS_BADGE[r.status].className
                        }`}
                      >
                        {STATUS_BADGE[r.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRequest(r.id);
                        }}
                        className="inline-flex items-center gap-1 text-brand-600 hover:underline font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" /> Timeline
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── 2. Leave Balances & Ledger Tab ───────────────────────────────────────────
export const LeaveBalancesTab: React.FC<{ year: number }> = ({ year }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['leave-balances', year],
    queryFn: () => getLeaveBalances(year).then((r) => r.data),
  });

  if (isLoading || !data) {
    return (
      <div className="py-12 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.balances.map((b) => (
          <div
            key={b.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: b.leaveType.color }}
                />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {b.leaveType.name}
                </h4>
              </div>
              <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {b.available} d available
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
              <div>
                <span className="text-[10px] text-slate-500 block">Entitled</span>
                <span className="font-semibold">{b.entitled}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Carried</span>
                <span className="font-semibold">{b.carriedForward}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Accrued</span>
                <span className="font-semibold">{b.accrued}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Adjusted</span>
                <span className="font-semibold">{b.adjusted}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Used</span>
                <span className="font-semibold text-blue-600">{b.used}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Pending</span>
                <span className="font-semibold text-amber-600">{b.pending}</span>
              </div>
            </div>

            {b.ledger.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Recent Balance Ledger
                </p>
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                  {b.ledger.map((l) => (
                    <div key={l.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {l.changeType}
                        </span>
                        {l.requestNumber && (
                          <span className="text-slate-500"> ({l.requestNumber})</span>
                        )}
                        <p className="text-slate-500 truncate max-w-[240px]">{l.note}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-bold ${
                            l.daysDelta > 0
                              ? 'text-emerald-600'
                              : l.daysDelta < 0
                                ? 'text-amber-600'
                                : 'text-slate-500'
                          }`}
                        >
                          {l.daysDelta > 0 ? `+${l.daysDelta}` : l.daysDelta}d
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {formatDateTime(l.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── 3. Leave Calendar Tab ────────────────────────────────────────────────────
export const LeaveCalendarTab: React.FC = () => {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  });

  const y = cursor.getUTCFullYear();
  const m = cursor.getUTCMonth();
  const from = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const to = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);

  const { data, isLoading } = useQuery({
    queryKey: ['leave-calendar', from, to],
    queryFn: () => getLeaveCalendar(from, to).then((r) => r.data),
  });

  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(y, m, 1)).getUTCDay(); // 0=Sun..6=Sat
  const monthLabel = cursor.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const shiftMonth = (delta: number) => {
    setCursor(new Date(Date.UTC(y, m + delta, 1)));
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Leave Calendar — {monthLabel}
        </h3>
        <div className="flex items-center gap-2">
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
              <div key={`empty-${i}`} className="min-h-[78px] rounded-xl bg-slate-50/40 dark:bg-slate-800/20" />
            ))}
            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const holiday = data.holidays.find((h) => h.date === dateStr);
              const myLeaves = data.myLeaves.filter(
                (l) => dateStr >= l.startDate && dateStr <= l.endDate,
              );
              const teamLeaves = data.teamLeaves.filter(
                (l) => dateStr >= l.startDate && dateStr <= l.endDate,
              );

              return (
                <div
                  key={dateStr}
                  className="min-h-[78px] p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[10px] space-y-1"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {day}
                  </span>
                  {holiday && (
                    <div className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 truncate font-medium">
                      {holiday.name}
                    </div>
                  )}
                  {myLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="px-1.5 py-0.5 rounded text-white truncate font-medium"
                      style={{ backgroundColor: l.color }}
                      title={`${l.leaveTypeName} (${l.status})`}
                    >
                      {l.leaveTypeName}
                    </div>
                  ))}
                  {teamLeaves.slice(0, 2).map((tl) => (
                    <div
                      key={tl.id}
                      title={`${tl.employeeName} — ${tl.leaveTypeName}`}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate"
                    >
                      {tl.employeeName} · {tl.leaveTypeName}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

// ─── 4. Leave Policies Tab ────────────────────────────────────────────────────
export const LeavePoliciesTab: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['leave-policies'],
    queryFn: () => getLeavePolicies().then((r) => r.data),
  });

  if (isLoading || !data) {
    return (
      <div className="py-12 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.policies.map((p) => (
          <div
            key={p.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {p.leaveType.name}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                {p.annualQuota} days / year ({p.accrualType})
              </span>
            </div>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1">
              <li>• Minimum advance notice: {p.minNoticeDays} day(s)</li>
              <li>
                • Carry-forward:{' '}
                {p.carryForwardAllowed
                  ? `Up to ${p.maxCarryForwardDays} day(s)`
                  : 'Not allowed'}
              </li>
              <li>
                • Max consecutive days: {p.maxConsecutiveDays ?? 'No limit'}
              </li>
              <li>
                • Document required:{' '}
                {p.requiresDocAfterDays
                  ? `After ${p.requiresDocAfterDays} consecutive day(s)`
                  : 'Optional'}
              </li>
            </ul>
          </div>
        ))}
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-brand-500" /> Multi-Level Approval Thresholds
        </h3>
        <div className="space-y-2 text-xs">
          {data.approvalRules.map((r) => (
            <div
              key={r.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="font-semibold text-slate-900 dark:text-white">
                {r.name}
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                Manager: {r.requireManagerApproval ? 'Yes' : 'No'} · Dept Head:{' '}
                {r.requireDeptHeadAboveDays
                  ? `>= ${r.requireDeptHeadAboveDays} days`
                  : 'Optional'}{' '}
                · HR Verification: {r.requireHrVerification ? 'Yes' : 'No'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── 5. Reports & Analytics Tab ───────────────────────────────────────────────
export const LeaveAnalyticsTab: React.FC<{ year: number }> = ({ year }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['leave-analytics', year],
    queryFn: () => getLeaveAnalytics(year).then((r) => r.data),
  });

  if (isLoading || !data) {
    return (
      <div className="py-12 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <MonthlyUsageChart
        title={`My Monthly Approved Leave (${data.year})`}
        monthlyUsage={data.monthlyUsage}
      />
      <LeaveTypeBreakdown title="My Approved Leave by Type" byType={data.byType} />
    </div>
  );
};

// ─── Shared chart widgets (used by My Leave and Leave Management) ─────────────
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MonthlyUsageChart: React.FC<{
  title: string;
  monthlyUsage: Array<{ month: number; days: number }>;
}> = ({ title, monthlyUsage }) => {
  const maxMonthDays = Math.max(...monthlyUsage.map((m) => m.days), 1);
  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      <div className="grid grid-cols-12 gap-2 items-end h-40 pt-4">
        {monthlyUsage.map((m) => (
          <div key={m.month} className="flex flex-col items-center gap-1 h-full justify-end">
            <span className="text-[10px] text-slate-500">{m.days || ''}</span>
            <div
              className="w-full max-w-[28px] rounded-t-lg bg-brand-500 transition-all"
              style={{
                height: `${Math.max((m.days / maxMonthDays) * 100, m.days > 0 ? 10 : 3)}%`,
                opacity: m.days > 0 ? 1 : 0.2,
              }}
            />
            <span className="text-[10px] text-slate-500">{MONTH_NAMES[m.month - 1]}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const LeaveTypeBreakdown: React.FC<{
  title: string;
  byType: Array<{ name: string; color: string; days: number }>;
}> = ({ title, byType }) => {
  const total = byType.reduce((acc, t) => acc + t.days, 0);
  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      {byType.length === 0 ? (
        <p className="text-xs text-slate-500">No approved leave yet.</p>
      ) : (
        <div className="space-y-2.5">
          {byType.map((t) => (
            <div key={t.name} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{t.name}</span>
                <span className="text-slate-600 dark:text-slate-300">{t.days} d</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${total > 0 ? (t.days / total) * 100 : 0}%`,
                    backgroundColor: t.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
