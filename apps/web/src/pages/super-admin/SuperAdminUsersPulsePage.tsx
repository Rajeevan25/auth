import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FolderKanban,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Unlock,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import {
  getUserQuickInspect,
  getUsersPulse,
  PulseTodayStatus,
  revokeUserSessions,
} from '../../lib/super-admin-api';
import { unlockUserAccount } from '../../lib/admin-console-api';
import { getDepartments, updateUserStatus } from '../../lib/hrm-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

const ROLE_OPTIONS = [
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'HR_EXECUTIVE',
  'RECRUITER',
  'FINANCE_MANAGER',
  'FINANCE_EXECUTIVE',
  'MANAGER',
  'TEAM_LEAD',
  'EMPLOYEE',
];

const TODAY_STATUS_BADGE: Record<
  PulseTodayStatus,
  { label: string; className: string }
> = {
  CLOCKED_IN: {
    label: 'Clocked In',
    className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  ON_BREAK: {
    label: 'On Break',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  CLOCKED_OUT: {
    label: 'Clocked Out',
    className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  ON_LEAVE: {
    label: 'On Leave',
    className: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  NOT_CHECKED_IN: {
    label: 'Not Checked In',
    className: 'bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400',
  },
};

function formatDateTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

function formatTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const SuperAdminUsersPulsePage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [workFilter, setWorkFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const departmentsQuery = useQuery({
    queryKey: ['departments-pulse-filter'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
    staleTime: 120_000,
  });

  const pulseQuery = useQuery({
    queryKey: ['super-admin-users-pulse', search, departmentId, role, status, workFilter, page],
    queryFn: () =>
      getUsersPulse({
        search: search.trim() || undefined,
        departmentId: departmentId || undefined,
        role: role || undefined,
        status: status || undefined,
        workFilter: workFilter || undefined,
        page,
        limit: 25,
      }).then((r) => r.data),
  });

  const inspectQuery = useQuery({
    queryKey: ['super-admin-quick-inspect', selectedUserId],
    queryFn: () => getUserQuickInspect(selectedUserId!).then((r) => r.data),
    enabled: Boolean(selectedUserId),
  });

  const notify = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 3500);
  };

  const unlockMutation = useMutation({
    mutationFn: (id: string) => unlockUserAccount(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-users-pulse'] });
      qc.invalidateQueries({ queryKey: ['super-admin-quick-inspect', selectedUserId] });
      notify('Account unlocked.');
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => revokeUserSessions(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['super-admin-users-pulse'] });
      qc.invalidateQueries({ queryKey: ['super-admin-quick-inspect', selectedUserId] });
      notify(`Revoked ${res.data.revokedCount} active session(s).`);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateUserStatus(id, { isActive }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['super-admin-users-pulse'] });
      qc.invalidateQueries({ queryKey: ['super-admin-quick-inspect', selectedUserId] });
      notify(vars.isActive ? 'User activated.' : 'User deactivated.');
    },
  });

  const summary = pulseQuery.data?.summary;
  const items = pulseQuery.data?.items ?? [];
  const pagination = pulseQuery.data?.pagination;

  const resetFilters = () => {
    setSearch('');
    setDepartmentId('');
    setRole('');
    setStatus('');
    setWorkFilter('');
    setPage(1);
  };

  const hasFilters = Boolean(search || departmentId || role || status || workFilter);

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-6 h-6 text-amber-500" />
              Workforce & User Pulse
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Quick-check all users&apos; live work, tasks, project allocations, attendance, and account security in one view.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => pulseQuery.refetch()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${pulseQuery.isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/users"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition"
            >
              <Users className="w-3.5 h-3.5" />
              Manage Users
            </Link>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => {
              setStatus('');
              setWorkFilter('');
              setPage(1);
            }}
            className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400 transition"
          >
            <p className="text-[11px] font-medium text-slate-500">Active / Total</p>
            <p className="text-xl font-extrabold mt-1 text-slate-900 dark:text-white">
              {summary?.activeUsers ?? 0}
              <span className="text-xs font-semibold text-slate-400"> / {summary?.totalUsers ?? 0}</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkFilter(workFilter === 'clocked_in' ? '' : 'clocked_in');
              setPage(1);
            }}
            className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition ${
              workFilter === 'clocked_in'
                ? 'border-emerald-500 ring-1 ring-emerald-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">Clocked In Now</p>
            <p className="text-xl font-extrabold mt-1 text-emerald-600">
              {summary?.clockedInToday ?? 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkFilter(workFilter === 'on_leave' ? '' : 'on_leave');
              setPage(1);
            }}
            className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition ${
              workFilter === 'on_leave'
                ? 'border-sky-500 ring-1 ring-sky-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-sky-400'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">On Leave Today</p>
            <p className="text-xl font-extrabold mt-1 text-sky-600">
              {summary?.onLeaveToday ?? 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkFilter(workFilter === 'overdue_tasks' ? '' : 'overdue_tasks');
              setPage(1);
            }}
            className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition ${
              workFilter === 'overdue_tasks'
                ? 'border-rose-500 ring-1 ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-rose-400'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">Overdue Tasks</p>
            <p className="text-xl font-extrabold mt-1 text-rose-600">
              {summary?.totalOverdueTasks ?? 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatus(status === 'locked' ? '' : 'locked');
              setPage(1);
            }}
            className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition ${
              status === 'locked'
                ? 'border-amber-500 ring-1 ring-amber-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-amber-400'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">Locked Accounts</p>
            <p className="text-xl font-extrabold mt-1 text-amber-600">
              {summary?.lockedUsers ?? 0}
            </p>
          </button>

          <Link
            to="/leave/manage"
            className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition"
          >
            <p className="text-[11px] font-medium text-slate-500">Pending Approvals</p>
            <p className="text-xl font-extrabold mt-1 text-indigo-600">
              {summary?.pendingApprovals ?? 0}
            </p>
          </Link>
        </div>

        {/* Filters */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or employee code..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">All Departments</option>
            {(departmentsQuery.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">All Roles</option>
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="locked">Locked</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={workFilter}
              onChange={(e) => {
                setWorkFilter(e.target.value);
                setPage(1);
              }}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Work States</option>
              <option value="clocked_in">Clocked In Now</option>
              <option value="on_leave">On Leave Today</option>
              <option value="overdue_tasks">Has Overdue Tasks</option>
              <option value="online">Active Session</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Clear filters"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {pulseQuery.isLoading ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner />
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              No users match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-slate-500">
                    <th className="text-left py-3 px-4 font-semibold">User</th>
                    <th className="text-left py-3 px-4 font-semibold">Dept & Manager</th>
                    <th className="text-left py-3 px-4 font-semibold">Today</th>
                    <th className="text-left py-3 px-4 font-semibold">Tasks</th>
                    <th className="text-left py-3 px-4 font-semibold">Projects / Alloc</th>
                    <th className="text-left py-3 px-4 font-semibold">Security & Sessions</th>
                    <th className="text-right py-3 px-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((row) => {
                    const badge = TODAY_STATUS_BADGE[row.todayStatus];
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedUserId(row.id)}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition ${
                          selectedUserId === row.id ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {row.name}
                            </span>
                            {!row.isActive && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                Inactive
                              </span>
                            )}
                            {row.isLocked && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                Locked
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                            {row.email}
                            {row.employeeCode ? ` · ${row.employeeCode}` : ''}
                          </p>
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {row.role}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {row.department?.name ?? 'Unassigned'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Mgr: {row.manager?.name ?? '—'}
                          </p>
                        </td>

                        <td className="py-3 px-4">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.className}`}>
                            {badge.label}
                          </span>
                          {row.todayClockInAt && (
                            <p className="text-[10px] text-slate-400 mt-1">
                              In: {formatTime(row.todayClockInAt)}
                            </p>
                          )}
                          {row.todayLeaveType && (
                            <p className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                              {row.todayLeaveType}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {row.tasks.inProgress} active
                            </span>
                            <span className="text-slate-400">/ {row.tasks.assigned}</span>
                            {row.tasks.overdue > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                {row.tasks.overdue} overdue
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {row.projectsCount} project{row.projectsCount === 1 ? '' : 's'}
                          </p>
                          <p
                            className={`text-[11px] ${
                              row.allocationPercent > 100
                                ? 'text-rose-600 font-semibold'
                                : 'text-slate-500'
                            }`}
                          >
                            {row.allocationPercent}% allocated
                          </p>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {row.activeSessions} session{row.activeSessions === 1 ? '' : 's'}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {row.lastSessionAt ? `Last: ${formatDateTime(row.lastSessionAt)}` : 'No active session'}
                          </p>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUserId(row.id);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 text-xs font-semibold transition"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} users)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick-Inspect Side Drawer */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSelectedUserId(null)}
          />
          <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {inspectQuery.data?.user.name ?? 'Loading user...'}
                </h2>
                <p className="text-xs text-slate-500">
                  {inspectQuery.data?.user.email}
                  {inspectQuery.data?.user.employeeCode
                    ? ` · ${inspectQuery.data.user.employeeCode}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 flex-1">
              {actionMsg && (
                <div className="px-3 py-2 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                  {actionMsg}
                </div>
              )}

              {inspectQuery.isLoading ? (
                <div className="py-16 flex justify-center">
                  <LoadingSpinner />
                </div>
              ) : inspectQuery.data ? (
                <>
                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/users/${inspectQuery.data.user.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Full Profile
                    </Link>

                    {inspectQuery.data.user.isLocked && (
                      <button
                        type="button"
                        disabled={unlockMutation.isPending}
                        onClick={() => unlockMutation.mutate(inspectQuery.data!.user.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unlock Account
                      </button>
                    )}

                    {inspectQuery.data.sessions.length > 0 && (
                      <button
                        type="button"
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(inspectQuery.data!.user.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Force Logout ({inspectQuery.data.sessions.length})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: inspectQuery.data!.user.id,
                          isActive: !inspectQuery.data!.user.isActive,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      {inspectQuery.data.user.isActive ? (
                        <>
                          <UserX className="w-3.5 h-3.5 text-rose-500" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                          Activate
                        </>
                      )}
                    </button>
                  </div>

                  {/* Core Info + Today */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                      <p className="text-[11px] text-slate-500">Role & Department</p>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {inspectQuery.data.user.role}
                      </p>
                      <p className="text-slate-500">
                        {inspectQuery.data.user.department?.name ?? 'Unassigned'}
                        {inspectQuery.data.user.designation
                          ? ` · ${inspectQuery.data.user.designation.name}`
                          : ''}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Today&apos;s Status
                      </p>
                      {inspectQuery.data.activeLeaveToday ? (
                        <p className="font-semibold text-sky-600">
                          On Leave ({inspectQuery.data.activeLeaveToday.leaveTypeName})
                        </p>
                      ) : inspectQuery.data.todayAttendance?.clockInAt ? (
                        <>
                          <p className="font-semibold text-emerald-600">
                            In at {formatTime(inspectQuery.data.todayAttendance.clockInAt)}
                            {inspectQuery.data.todayAttendance.clockOutAt
                              ? ` · Out ${formatTime(inspectQuery.data.todayAttendance.clockOutAt)}`
                              : ''}
                          </p>
                          <p className="text-slate-500">
                            Worked: {Math.floor(inspectQuery.data.todayAttendance.totalWorkingMinutes / 60)}h{' '}
                            {inspectQuery.data.todayAttendance.totalWorkingMinutes % 60}m
                          </p>
                        </>
                      ) : (
                        <p className="font-semibold text-slate-500">Not checked in today</p>
                      )}
                    </div>
                  </div>

                  {/* Assigned Tasks */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        Assigned Tasks ({inspectQuery.data.taskMetrics.assigned})
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        {inspectQuery.data.taskMetrics.inProgress} in progress ·{' '}
                        <span className={inspectQuery.data.taskMetrics.overdue > 0 ? 'text-rose-600 font-bold' : ''}>
                          {inspectQuery.data.taskMetrics.overdue} overdue
                        </span>
                      </span>
                    </div>
                    {inspectQuery.data.tasks.length === 0 ? (
                      <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        No active tasks assigned.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {inspectQuery.data.tasks.slice(0, 8).map((t) => (
                          <div key={t.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                                  {t.taskCode}
                                </span>
                                {t.name}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {t.project?.name ?? 'No project'}
                                {t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString()}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {t.isOverdue && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold flex items-center gap-0.5">
                                  <AlertTriangle className="w-2.5 h-2.5" /> Overdue
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                                {t.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Projects & Teams */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <FolderKanban className="w-3.5 h-3.5" />
                        Projects & Teams ({inspectQuery.data.projects.length})
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Total Allocation: {inspectQuery.data.totalAllocationPercent}%
                      </span>
                    </div>
                    {inspectQuery.data.projects.length === 0 ? (
                      <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        No active project or team memberships.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {inspectQuery.data.projects.map((p) => (
                          <Link
                            key={p.teamId}
                            to={`/projects/${p.project.id}`}
                            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 transition text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {p.project.name}{' '}
                                <span className="text-[10px] font-mono text-slate-400">
                                  ({p.project.code})
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Team: {p.teamName} · {p.roleInTeam}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                              {p.allocationPercent !== null ? `${p.allocationPercent}%` : 'Lead'}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sessions & Recent Audit */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Recent Activity & Security ({inspectQuery.data.sessions.length} Active Sessions)
                    </h3>
                    {inspectQuery.data.recentAuditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        No recent audit events for this user.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {inspectQuery.data.recentAuditLogs.slice(0, 6).map((log) => (
                          <div key={log.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{log.action}</p>
                              <p className="text-[10px] text-slate-500 truncate">
                                {log.entityType} {log.entityId ? `· ${log.entityId}` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </aside>
        </div>
      )}
    </SuperAdminLayout>
  );
};
