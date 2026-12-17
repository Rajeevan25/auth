import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Flag,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import { getSuperAdminDashboard } from '../../lib/super-admin-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

function formatUptime(totalSeconds?: number): string {
  const s = Math.max(0, totalSeconds ?? 0);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const SuperAdminDashboardPage: React.FC = () => {
  const [autoRefresh, setAutoRefresh] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['super-admin-dashboard'],
    queryFn: () => getSuperAdminDashboard().then((r) => r.data),
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  const kpis = data?.kpis;
  const health = data?.health;
  const pendingQueue = data?.pendingQueue;

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              System Owner Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Single-instance infrastructure health, workforce oversight, feature flags, and system operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto 30s
            </label>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/super-admin/users-pulse"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition"
            >
              Workforce Pulse
            </Link>
            <Link
              to="/super-admin/settings?tab=maintenance"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              Maintenance Mode
            </Link>
          </div>
        </div>

        {data?.maintenance?.enabled && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-amber-800 dark:text-amber-200 text-sm">
            <Wrench className="w-5 h-5 shrink-0" />
            <span>
              <strong>Maintenance Mode is ACTIVE:</strong> {data.maintenance.message}
            </span>
          </div>
        )}

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {/* 6 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <Link
                to="/super-admin/ops?tab=infrastructure"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">System Status</p>
                  <p
                    className={`text-2xl font-extrabold mt-1 ${
                      health?.status === 'DEGRADED' ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  >
                    {health?.status ?? 'HEALTHY'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </Link>

              <Link
                to="/super-admin/ops?tab=infrastructure"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">DB Latency</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {health?.dbLatencyMs ?? 0} ms
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-sky-500/10 text-sky-600">
                  <Database className="w-6 h-6" />
                </div>
              </Link>

              <Link
                to="/super-admin/users-pulse"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">Active / Total Users</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {kpis?.activeUsers ?? 0}
                    <span className="text-sm font-semibold text-slate-400">
                      {' '}
                      / {kpis?.totalUsers ?? 0}
                    </span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-brand-500/10 text-brand-600">
                  <Users className="w-6 h-6" />
                </div>
              </Link>

              <Link
                to="/admin/access/sessions"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">Active Sessions</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {kpis?.activeSessions ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-600">
                  <Activity className="w-6 h-6" />
                </div>
              </Link>

              <Link
                to="/admin/access/lockouts"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">Locked Accounts</p>
                  <p
                    className={`text-2xl font-extrabold mt-1 ${
                      (health?.lockedUsers ?? 0) > 0 ? 'text-rose-600' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {health?.lockedUsers ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-600">
                  <Lock className="w-6 h-6" />
                </div>
              </Link>

              <Link
                to="/super-admin/settings?tab=feature-flags"
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 transition flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">Feature Flags</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {kpis?.enabledFeatureFlags ?? 0} / {kpis?.totalFeatureFlags ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600">
                  <Flag className="w-6 h-6" />
                </div>
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Runtime Telemetry */}
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-amber-500" />
                  Runtime & Memory Telemetry
                </h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Process Uptime</p>
                    <p className="font-bold mt-0.5">{formatUptime(health?.uptimeSeconds)}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Node Version</p>
                    <p className="font-bold mt-0.5">{health?.nodeVersion ?? '-'}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Heap Used / Total</p>
                    <p className="font-bold mt-0.5">
                      {health?.memoryMb.heapUsed ?? 0} / {health?.memoryMb.heapTotal ?? 0} MB
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">RSS Memory</p>
                    <p className="font-bold mt-0.5">{health?.memoryMb.rss ?? 0} MB</p>
                  </div>
                </div>
              </div>

              {/* Cross-Company Pending Queue */}
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Cross-Company Pending Queue
                </h2>
                <div className="space-y-2.5 text-xs">
                  <Link
                    to="/leave/manage"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="font-medium">Pending Leave Requests</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {pendingQueue?.leaveRequests ?? 0}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                  <Link
                    to="/timesheet/manage"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="font-medium">Pending Timesheets</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {pendingQueue?.timesheets ?? 0}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                  <Link
                    to="/finance/expenses"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="font-medium">Pending Expense Claims</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {pendingQueue?.expenseClaims ?? 0}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                  <Link
                    to="/super-admin/ops?tab=tickets"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="font-medium">Open Support Tickets</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                      {pendingQueue?.openTickets ?? 0}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </div>
              </div>

              {/* Recent System Events */}
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-amber-500" />
                    Recent System Events
                  </h2>
                  <Link
                    to="/super-admin/audit"
                    className="text-xs text-amber-600 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {!data?.recentSystemLogs.length ? (
                  <p className="text-xs text-slate-500 py-4 flex items-center gap-2">
                    <HardDrive className="w-4 h-4" />
                    No system-level configuration changes recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentSystemLogs.slice(0, 6).map((log) => (
                      <div
                        key={log.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{log.action}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {log.actorEmail ?? 'System'} • {log.entityId ?? log.entityType}
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </SuperAdminLayout>
  );
};
