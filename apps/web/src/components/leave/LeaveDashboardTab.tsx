import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  getLeaveDashboard,
  markLeaveNotificationRead,
} from '../../lib/leave-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatShortDate, STATUS_BADGE } from './leave-ui.utils';

interface Props {
  year: number;
  onQuickApply: () => void;
  onOpenCalendar: () => void;
  onSelectRequest: (id: string) => void;
}

export const LeaveDashboardTab: React.FC<Props> = ({
  year,
  onQuickApply,
  onOpenCalendar,
  onSelectRequest,
}) => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['leave-dashboard', year],
    queryFn: () => getLeaveDashboard(year).then((r) => r.data),
  });

  const readNotifMutation = useMutation({
    mutationFn: (id: string) => markLeaveNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave-dashboard', year] }),
  });

  if (isLoading || !data) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Entitlement',
      value: `${data.kpis.totalEntitlement} d`,
      sub: 'Total allocated paid leave',
      icon: Sparkles,
      accent: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400',
    },
    {
      label: 'Used Leave',
      value: `${data.kpis.usedLeave} d`,
      sub: 'Leave already consumed',
      icon: CheckCircle2,
      accent: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
    },
    {
      label: 'Available Leave',
      value: `${data.kpis.availableLeave} d`,
      sub: 'Remaining usable balance',
      icon: CalendarCheck,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400',
    },
    {
      label: 'Pending Requests',
      value: `${data.kpis.pendingRequests.count}`,
      sub: `${data.kpis.pendingRequests.days} day(s) awaiting approval`,
      icon: Clock,
      accent: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400',
    },
    {
      label: 'Upcoming Leave',
      value: `${data.kpis.upcomingLeave.count}`,
      sub: `${data.kpis.upcomingLeave.days} day(s) approved future`,
      icon: Calendar,
      accent: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-400',
    },
    {
      label: 'Rejected Requests',
      value: `${data.kpis.rejectedRequests}`,
      sub: `Rejected in ${data.year}`,
      icon: XCircle,
      accent: 'text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <span className={`p-2 rounded-xl ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {card.value}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {card.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Leave Balance by Leave Type */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Leave Balance by Leave Type
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Entitled, used, pending hold, and available days for {data.year}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickApply}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Quick Apply Leave
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.balancesByType.map((b) => {
            const total = Math.max(b.entitled, 1);
            const usedPct = Math.min(100, (b.used / total) * 100);
            const pendingPct = Math.min(100 - usedPct, (b.pending / total) * 100);

            return (
              <div
                key={b.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {b.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {b.available} d left
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${usedPct}%`, backgroundColor: b.color }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${pendingPct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Entitled: {b.entitled}d</span>
                  <span>Used: {b.used}d</span>
                  <span>Pending: {b.pending}d</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lower Grid: Recent Activity + Upcoming Holidays + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Leave Activity */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Leave Activity
            </h3>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="text-xs font-semibold text-brand-600 hover:underline flex items-center gap-1"
            >
              <Calendar className="w-3.5 h-3.5" /> Open Leave Calendar
            </button>
          </div>

          {data.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No leave requests submitted yet for {data.year}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentActivity.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onSelectRequest(act.id)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: act.leaveTypeColor }}
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {act.requestNumber} · {act.leaveTypeName} ({act.totalDays}d)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {act.startDate} → {act.endDate}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      STATUS_BADGE[act.status].className
                    }`}
                  >
                    {STATUS_BADGE[act.status].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Upcoming Holidays & Manager/HR Notifications */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Upcoming Holidays
            </h3>
            {data.upcomingHolidays.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming holidays.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingHolidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {h.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatShortDate(h.date)}
                      </p>
                    </div>
                    {h.isOptional && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        Optional
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-brand-500" /> Manager & HR Notifications
            </h3>
            {data.notifications.length === 0 ? (
              <p className="text-xs text-slate-500">All caught up!</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {data.notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (!n.isRead) readNotifMutation.mutate(n.id);
                      if (n.requestId) onSelectRequest(n.requestId);
                    }}
                    className={`p-2.5 rounded-xl text-xs cursor-pointer border transition ${
                      n.isRead
                        ? 'border-slate-100 dark:border-slate-800 bg-transparent opacity-75'
                        : 'border-brand-200 dark:border-brand-800 bg-brand-50/50 dark:bg-brand-900/20'
                    }`}
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
