import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
  Unlock,
  Users,
  Workflow,
} from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import { getAdminDashboard, unlockUserAccount } from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

export const AdminDashboardPage: React.FC = () => {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => getAdminDashboard().then((r) => r.data),
  });

  const unlockMutation = useMutation({
    mutationFn: (id: string) => unlockUserAccount(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-dashboard'] }),
  });

  const kpis = data?.kpis;
  const userStatus = data?.userStatus;

  return (
    <AdminConsoleLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Admin Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Company-wide governance, user access, and operational health.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/access/invites"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition"
            >
              Invite User
            </Link>
            <Link
              to="/admin/audit"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              View Audit Logs
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Users
                  </p>
                  <p className="text-3xl font-extrabold mt-1">{kpis?.totalUsers ?? 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Users className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Roles
                  </p>
                  <p className="text-3xl font-extrabold mt-1">{kpis?.activeRoles ?? 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <KeyRound className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Workflows
                  </p>
                  <p className="text-3xl font-extrabold mt-1">
                    {kpis?.activeWorkflows ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <Workflow className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Security Alerts
                  </p>
                  <p className="text-3xl font-extrabold mt-1">
                    {kpis?.systemAlerts ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <ShieldAlert className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Middle Grid: User Account Status + Pending Approvals */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-indigo-500" />
                    User Account Status
                  </h2>
                  <Link
                    to="/admin/access/sessions"
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Manage Sessions
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Active</p>
                    <p className="text-lg font-bold text-emerald-600">
                      {userStatus?.active ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Inactive</p>
                    <p className="text-lg font-bold text-slate-600 dark:text-slate-300">
                      {userStatus?.inactive ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Locked</p>
                    <p className="text-lg font-bold text-rose-600">
                      {userStatus?.locked ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Password Reset Req.</p>
                    <p className="text-lg font-bold text-amber-600">
                      {userStatus?.mustChangePassword ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500">Active Sessions</p>
                    <p className="text-lg font-bold text-indigo-600">
                      {userStatus?.activeSessions ?? 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Pending Approvals Queue
                </h2>
                <div className="space-y-3">
                  <Link
                    to="/leave/manage"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="text-sm font-medium">Leave Requests</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      {data?.pendingApprovals.leaveRequests ?? 0}
                    </span>
                  </Link>
                  <Link
                    to="/finance/expenses"
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="text-sm font-medium">Expense Claims</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      {data?.pendingApprovals.expenseClaims ?? 0}
                    </span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Grid: Failed Login Attempts / Lockouts + Recent Activities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Failed Logins & Lockouts
                  </h2>
                  <Link
                    to="/admin/access/lockouts"
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {!data?.failedLoginUsers.length ? (
                  <p className="text-xs text-slate-500 py-4">
                    No failed login attempts or locked accounts.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.failedLoginUsers.map((u) => (
                      <div
                        key={u.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{u.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {u.email} • {u.failedAttempts} failed attempts
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => unlockMutation.mutate(u.id)}
                          disabled={unlockMutation.isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Unlock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4 text-indigo-500" />
                    Recent Administrator Activities
                  </h2>
                  <Link
                    to="/admin/audit"
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Full log
                  </Link>
                </div>
                {!data?.recentActivities.length ? (
                  <p className="text-xs text-slate-500 py-4">
                    No recent administrator activities recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentActivities.map((log) => (
                      <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {log.action}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {log.actorEmail ?? 'System'} • {log.entityType}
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
    </AdminConsoleLayout>
  );
};
