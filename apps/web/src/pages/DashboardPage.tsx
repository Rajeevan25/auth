import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldCheck,
  User,
  Calendar,
  CheckCircle,
  LogIn,
  LogOut,
  Coffee,
  RotateCcw,
  Timer,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  ArrowRight,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAttendancePunch } from '../hooks/useAttendancePunch';
import { BreakType } from '../lib/attendance-api';
import { getWorkspaceDashboard } from '../lib/workspace-api';
import { getDashboardSummary } from '../lib/dashboard-api';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { RoleWidgets, getLeaveQuota } from '../components/dashboard/RoleWidgets';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showEarlyClockOutConfirm, setShowEarlyClockOutConfirm] = useState(false);

  const {
    todayQuery,
    today,
    record,
    approvedLeave,
    dayType,
    clockInMode,
    holidayName,
    blockReason,
    isClockedIn,
    isClockedOut,
    onBreak,
    isOvernightActive,
    pendingHrApproval,
    canUndoClockOut,
    undoRemainingMinutes,
    canResumeSession,
    isEarlyClockOut,
    busy,
    breakType,
    setBreakType,
    actionError,
    setActionError,
    clockInMutation,
    clockOutMutation,
    undoClockOutMutation,
    startBreakMutation,
    endBreakMutation,
  } = useAttendancePunch(() => setShowEarlyClockOutConfirm(false));

  const workspaceQuery = useQuery({
    queryKey: ['workspace-dashboard'],
    queryFn: () => getWorkspaceDashboard().then((r) => r.data),
    enabled: !isSuperAdmin,
    staleTime: 60_000,
  });

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => getDashboardSummary().then((r) => r.data),
    enabled: isSuperAdmin,
    staleTime: 60_000,
  });

  const formattedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Recently';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />

      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 space-y-6 animate-fade-in">
        {/* Welcome Banner */}
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-700 to-cyan-800 text-white shadow-xl shadow-brand-500/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              {isSuperAdmin ? 'System Owner & IT Ops' : 'HR Workspace Active'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name || 'Team Member'}!
            </h1>
            <p className="text-brand-100 text-sm max-w-xl">
              {isSuperAdmin
                ? 'Oversee platform health, user access, and organization operations across the company.'
                : 'Manage your team, track attendance, and handle leave requests from your central HR workspace.'}
            </p>
          </div>

          {isSuperAdmin ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/super-admin/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-bold shadow-sm transition-all"
              >
                <Settings className="w-4 h-4 text-emerald-700" />
                <span>Super Admin Console</span>
              </Link>
              <Link
                to="/users"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold backdrop-blur-md transition-all"
              >
                <Users className="w-4 h-4" />
                <span>Manage Users</span>
              </Link>
            </div>
          ) : todayQuery.isLoading ? (
            <div className="shrink-0 px-3 py-2">
              <LoadingSpinner size="sm" />
            </div>
          ) : (
            today?.eligible && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!record?.clockInAt && clockInMode === 'BLOCKED' && (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold backdrop-blur-md">
                    <span>
                      {dayType === 'ON_LEAVE' && approvedLeave
                        ? `On Approved Leave (${approvedLeave.leaveTypeName})`
                        : dayType === 'HOLIDAY'
                          ? `Enjoy the holiday${holidayName ? ` (${holidayName})` : ''}`
                          : dayType === 'WEEKEND'
                            ? 'Enjoy the weekend'
                            : blockReason || 'Clock-in unavailable'}
                    </span>
                  </div>
                )}

                {!record?.clockInAt && clockInMode !== 'BLOCKED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => clockInMutation.mutate()}
                    title={
                      clockInMode === 'OVERTIME_APPROVAL'
                        ? 'Overtime will require manager approval'
                        : undefined
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 disabled:opacity-60 shadow-sm transition-all focus-ring"
                  >
                    <LogIn className="w-4 h-4 text-emerald-700" />
                    <span>
                      {clockInMode === 'NORMAL' ? 'Clock In' : 'Clock in for overtime'}
                    </span>
                  </button>
                )}

                {isClockedIn && !onBreak && (
                  <>
                    <select
                      aria-label="Break type"
                      value={breakType}
                      onChange={(e) => setBreakType(e.target.value as BreakType)}
                      className="px-3 py-2.5 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-semibold backdrop-blur-md focus-ring [&>option]:text-slate-900"
                    >
                      <option value="SHORT">Short Break</option>
                      <option value="LUNCH">Lunch Break</option>
                      <option value="OTHER">Other Break</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startBreakMutation.mutate()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-bold shadow-sm transition-all focus-ring"
                    >
                      <Coffee className="w-4 h-4" />
                      <span>Start Break</span>
                    </button>
                  </>
                )}

                {isClockedIn && onBreak && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => endBreakMutation.mutate()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 disabled:opacity-60 text-xs font-bold shadow-sm transition-all focus-ring"
                  >
                    <Timer className="w-4 h-4 text-indigo-700" />
                    <span>End Break</span>
                  </button>
                )}

                {isClockedIn && isOvernightActive && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/30 border border-indigo-200/30 text-indigo-100 text-xs font-semibold">
                    <span>Night shift ({today?.workDate})</span>
                  </span>
                )}

                {isClockedIn && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (isEarlyClockOut) {
                        setShowEarlyClockOutConfirm(true);
                      } else {
                        clockOutMutation.mutate(undefined);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-all focus-ring"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Clock Out</span>
                  </button>
                )}

                {isClockedOut && canUndoClockOut && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => undoClockOutMutation.mutate()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-bold shadow-sm transition-all focus-ring"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Undo Clock-Out ({undoRemainingMinutes}m)</span>
                  </button>
                )}

                {isClockedOut && canResumeSession && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => clockInMutation.mutate(undefined)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-slate-950 text-xs font-bold shadow-sm transition-all focus-ring"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Resume Shift</span>
                  </button>
                )}

                {isClockedOut && !canResumeSession && (
                  <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-white text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>{pendingHrApproval ? 'Pending HR Approval' : 'Completed for shift'}</span>
                  </span>
                )}
              </div>
            )
          )}
        </div>

        {showEarlyClockOutConfirm && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                Clocking out early ({Math.floor((today?.liveMetrics.workingMinutes ?? 0) / 60)}h{' '}
                {(today?.liveMetrics.workingMinutes ?? 0) % 60}m worked). Did you mean to start a
                break instead?
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEarlyClockOutConfirm(false)}
                className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-semibold"
              >
                Cancel
              </button>
              {!onBreak && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setShowEarlyClockOutConfirm(false);
                    startBreakMutation.mutate();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                >
                  Start Break
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowEarlyClockOutConfirm(false);
                  clockOutMutation.mutate(undefined);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Yes, Clock Out
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-semibold underline hover:no-underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Profile & Security Details Cards */}
        {isSuperAdmin ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 className="font-bold text-base text-slate-900 dark:text-white">
                  System Owner Account
                </h2>
              </div>
              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Name</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{user?.name}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Email Address</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{user?.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Privilege Scope</dt>
                  <dd className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                    <CheckCircle className="w-3.5 h-3.5" /> Full System & Tenant Control
                  </dd>
                </div>
              </dl>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="font-bold text-base text-slate-900 dark:text-white">
                  Live Workforce Snapshot
                </h2>
              </div>
              <dl className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Active / Total Users</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">
                    {summaryQuery.data?.metrics.activeUsers ?? '—'} /{' '}
                    {summaryQuery.data?.metrics.totalUsers ?? '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Locked Accounts</dt>
                  <dd className="font-bold text-rose-600 dark:text-rose-400">
                    {summaryQuery.data?.metrics.lockedAccounts ?? 0}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Active Departments</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">
                    {summaryQuery.data?.metrics.departmentBreakdown?.length ?? 0}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Active Roles in Use</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">
                    {summaryQuery.data?.metrics.roleBreakdown?.length ?? 0}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Settings className="w-5 h-5" />
                </div>
                <h2 className="font-bold text-base text-slate-900 dark:text-white">
                  Quick Governance Jumps
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs">
                <Link
                  to="/super-admin/roles"
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium transition"
                >
                  <span>Roles & Permissions</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>
                <Link
                  to="/admin/dashboard"
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium transition"
                >
                  <span>Admin Console</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>
                <Link
                  to="/super-admin/audit"
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium transition"
                >
                  <span>System Audit Logs</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: User Identity */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
                <User className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Employee Profile
              </h2>
            </div>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Full Name</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{user?.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Email Address</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{user?.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Employee ID</dt>
                <dd className="font-mono text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">{user?.id}</dd>
              </div>
            </dl>
          </div>

          {/* Card 2: Workforce Status */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Workforce Status
              </h2>
            </div>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Shift Schedule</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {(() => {
                    const activeShift = today?.shift ?? user?.shift;
                    if (!activeShift) return 'Not assigned';
                    return `${activeShift.startTime} – ${activeShift.endTime} (${activeShift.name})`;
                  })()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Department</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {user?.department || 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Role / Level</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {user?.role || 'EMPLOYEE'}
                  {user?.designation ? ` (${user.designation})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Employment Status</dt>
                <dd className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  <CheckCircle className="w-3.5 h-3.5" /> Active
                </dd>
              </div>
            </dl>
          </div>

          {/* Card 3: Employment Details */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Calendar className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Employment Details
              </h2>
            </div>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Joined Date</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{formattedDate}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Leave Balance</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {getLeaveQuota(user?.role, user?.designation)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Work Location</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {user?.workLocation || 'Not assigned'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
        )}

        {/* My Work Snapshot */}
        {!isSuperAdmin && workspaceQuery.data && (
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                  My Work Snapshot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workspaceQuery.data.metrics.totalAssignedTasks} assigned ·{' '}
                  {workspaceQuery.data.metrics.inProgressTasks} in progress ·{' '}
                  {workspaceQuery.data.metrics.overdueTasks} overdue ·{' '}
                  {workspaceQuery.data.metrics.totalAllocationPercent}% project allocation
                </p>
              </div>
            </div>

            <Link
              to="/workspace"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition self-start lg:self-auto"
            >
              Open My Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Role-Specific Workspace Widgets */}
        <RoleWidgets role={user?.role} designation={user?.designation} />
      </main>
      </div>
    </div>
  );
};

