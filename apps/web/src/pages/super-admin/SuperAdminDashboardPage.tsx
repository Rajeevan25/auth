import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Cpu,
  Database,
  Flag,
  HardDrive,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import { getSuperAdminDashboard } from '../../lib/super-admin-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

export const SuperAdminDashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['super-admin-dashboard'],
    queryFn: () => getSuperAdminDashboard().then((r) => r.data),
  });

  const kpis = data?.kpis;
  const health = data?.health;

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              System Owner Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Single-instance infrastructure health, feature flags, and system operations.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/super-admin/feature-flags"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition"
            >
              Feature Flags
            </Link>
            <Link
              to="/super-admin/maintenance"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">System Status</p>
                  <p className="text-2xl font-extrabold mt-1 text-emerald-600">
                    {health?.status ?? 'HEALTHY'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">DB Latency</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {health?.dbLatencyMs ?? 0} ms
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-sky-500/10 text-sky-600">
                  <Database className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Active Sessions</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {kpis?.activeSessions ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-600">
                  <Users className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Feature Flags</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {kpis?.enabledFeatureFlags ?? 0} / {kpis?.totalFeatureFlags ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600">
                  <Flag className="w-6 h-6" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-amber-500" />
                  Runtime & Memory Telemetry
                </h2>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Process Uptime</p>
                    <p className="font-bold mt-0.5">{health?.uptimeSeconds ?? 0}s</p>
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
                    {data.recentSystemLogs.map((log) => (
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
