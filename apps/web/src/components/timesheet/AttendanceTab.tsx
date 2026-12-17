import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Coffee,
  LogIn,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  Timer,
  ShieldAlert,
  RotateCcw,
  Moon,
} from 'lucide-react';
import {
  BreakType,
  getAttendanceHistory,
  getMyAttendanceCorrections,
  requestAttendanceCorrection,
} from '../../lib/attendance-api';
import { useAttendancePunch } from '../../hooks/useAttendancePunch';

function formatMinutes(totalMins: number): string {
  const mins = Math.max(0, Math.round(totalMins));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

function formatTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

const STATUS_BADGE: Record<string, string> = {
  PRESENT: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  LATE: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  HALF_DAY: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  ON_LEAVE: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  ABSENT: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
};

export const AttendanceTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState('');
  const [showEarlyClockOutModal, setShowEarlyClockOutModal] = useState(false);
  const [showCorrectionForm, setShowCorrectionForm] = useState(false);
  const [corrDate, setCorrDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [corrClockIn, setCorrClockIn] = useState('09:00');
  const [corrClockOut, setCorrClockOut] = useState('18:00');
  const [corrReason, setCorrReason] = useState('');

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
    resumeBlockedReason,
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
  } = useAttendancePunch(() => {
    setNotes('');
    setShowEarlyClockOutModal(false);
  });

  const correctionsQuery = useQuery({
    queryKey: ['attendance-my-corrections'],
    queryFn: () => getMyAttendanceCorrections().then((r) => r.data.corrections),
  });

  const correctionMutation = useMutation({
    mutationFn: () =>
      requestAttendanceCorrection({
        workDate: corrDate,
        requestedClockInAt: corrClockIn ? `${corrDate}T${corrClockIn}:00.000Z` : undefined,
        requestedClockOutAt: corrClockOut ? `${corrDate}T${corrClockOut}:00.000Z` : undefined,
        reason: corrReason.trim(),
      }),
    onSuccess: () => {
      setActionError(null);
      setCorrReason('');
      setShowCorrectionForm(false);
      queryClient.invalidateQueries({ queryKey: ['attendance-my-corrections'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit correction request';
      setActionError(msg);
    },
  });

  const historyQuery = useQuery({
    queryKey: ['attendance-history'],
    queryFn: () => getAttendanceHistory({ limit: 30 }).then((r) => r.data),
  });

  if (todayQuery.isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading attendance status...
      </div>
    );
  }

  if (!today?.eligible) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5 text-slate-500" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Personal Clock-In/Out Not Required
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Your current role or profile is marked as exempt from daily attendance punching. You can
            still record project hours in <strong>My Timesheet</strong> and <strong>Time Entry</strong>.
          </p>
        </div>
      </div>
    );
  }

  const summary = historyQuery.data?.summary;
  const records = historyQuery.data?.records ?? [];

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Live Punch Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {isOvernightActive ? 'Active Overnight Shift' : "Today's Attendance"}
              </h2>
              {isOvernightActive && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800">
                  <Moon className="w-3 h-3" />
                  Shift Date: {today.workDate}
                </span>
              )}
              {pendingHrApproval && (
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                  Pending HR Approval
                </span>
              )}
              {record && (
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                    STATUS_BADGE[record.status] ?? 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {record.status}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Shift: {today.shift.name} ({today.shift.startTime} – {today.shift.endTime}, grace{' '}
              {today.shift.graceMinutes}m)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!record?.clockInAt && clockInMode === 'BLOCKED' && (
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-sm font-medium">
                {dayType === 'ON_LEAVE' && approvedLeave
                  ? `On Approved Leave (${approvedLeave.leaveTypeName})`
                  : dayType === 'HOLIDAY'
                    ? `Enjoy the holiday${holidayName ? ` (${holidayName})` : ''}`
                    : dayType === 'WEEKEND'
                      ? 'Enjoy the weekend'
                      : blockReason || 'Clock-in unavailable'}
              </span>
            )}

            {!record?.clockInAt && clockInMode !== 'BLOCKED' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => clockInMutation.mutate(notes)}
                title={
                  clockInMode === 'OVERTIME_APPROVAL'
                    ? 'Overtime will require manager approval'
                    : undefined
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {clockInMode === 'NORMAL' ? 'Clock In' : 'Clock in for overtime'}
              </button>
            )}

            {isClockedIn && !onBreak && (
              <>
                <select
                  value={breakType}
                  onChange={(e) => setBreakType(e.target.value as BreakType)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200"
                >
                  <option value="SHORT">Short Break</option>
                  <option value="LUNCH">Lunch Break</option>
                  <option value="OTHER">Other Break</option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startBreakMutation.mutate()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  <Coffee className="w-4 h-4" />
                  Start Break
                </button>
              </>
            )}

            {isClockedIn && onBreak && (
              <button
                type="button"
                disabled={busy}
                onClick={() => endBreakMutation.mutate()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                <Timer className="w-4 h-4" />
                End Break
              </button>
            )}

            {isClockedIn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (isEarlyClockOut) {
                    setShowEarlyClockOutModal(true);
                  } else {
                    clockOutMutation.mutate(notes);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Clock Out
              </button>
            )}

            {isClockedOut && canUndoClockOut && (
              <button
                type="button"
                disabled={busy}
                onClick={() => undoClockOutMutation.mutate()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Undo Clock-Out ({undoRemainingMinutes}m left)
              </button>
            )}

            {isClockedOut && canResumeSession && (
              <button
                type="button"
                disabled={busy}
                onClick={() => clockInMutation.mutate(notes)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Resume Shift
              </button>
            )}

            {isClockedOut && !canResumeSession && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                {pendingHrApproval
                  ? 'Auto-closed (Pending HR Approval)'
                  : resumeBlockedReason
                    ? 'Shift ended (Gap limit reached)'
                    : 'Completed for shift'}
              </span>
            )}
          </div>
        </div>

        {/* Today's auto-calculated metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-5">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Clock In</p>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatTime(record?.clockInAt)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Clock Out</p>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatTime(record?.clockOutAt)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Break Duration</p>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatMinutes(today.liveMetrics.breakMinutes)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Working Time</p>
            <p className="text-base font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
              {formatMinutes(
                isClockedOut
                  ? (record?.totalWorkingMinutes ?? 0)
                  : today.liveMetrics.workingMinutes,
              )}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Late Arrival</p>
            <p
              className={`text-base font-semibold mt-0.5 ${
                (record?.lateMinutes ?? 0) > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatMinutes(record?.lateMinutes ?? 0)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Overtime / Early</p>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              {(record?.overtimeMinutes ?? 0) > 0
                ? `+${formatMinutes(record?.overtimeMinutes ?? 0)} OT`
                : (record?.earlyDepartureMinutes ?? 0) > 0
                  ? `-${formatMinutes(record?.earlyDepartureMinutes ?? 0)} Early`
                  : '0h 00m'}
            </p>
          </div>
        </div>

        {(!isClockedOut || canResumeSession) && (
          <div className="mt-4">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional attendance note (e.g., remote work, client visit)..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>
        )}

        {(record?.sessions?.length ?? 0) > 1 && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              Shift Sessions ({record!.sessions!.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {record!.sessions!.map((s, idx) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <span className="font-semibold">#{idx + 1}:</span>
                  <span>
                    {formatTime(s.clockInAt)} – {s.clockOutAt ? formatTime(s.clockOutAt) : 'Active'}
                  </span>
                  {s.clockOutAt && (
                    <span className="text-slate-500">({formatMinutes(s.durationMinutes)})</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Early Clock-Out Confirmation Modal */}
      {showEarlyClockOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Clocking out early?
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  You&apos;ve only worked{' '}
                  <strong>{formatMinutes(today.liveMetrics.workingMinutes)}</strong> so far. Did you
                  mean to <strong>Start a Break</strong> instead, or end your shift?
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEarlyClockOutModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {!onBreak && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setShowEarlyClockOutModal(false);
                    startBreakMutation.mutate();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium"
                >
                  <Coffee className="w-4 h-4" />
                  Start Break Instead
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowEarlyClockOutModal(false);
                  clockOutMutation.mutate(notes);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                Yes, Clock Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Summary KPIs */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Days Present</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {summary.presentDays}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Late Arrivals</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {summary.lateDays}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Worked</p>
            <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {formatMinutes(summary.totalWorkingMinutes)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Overtime</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatMinutes(summary.totalOvertimeMinutes)}
            </p>
          </div>
        </div>
      )}

      {/* Attendance History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Attendance History (Last 30 Records)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowCorrectionForm((v) => !v)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
          >
            {showCorrectionForm ? 'Close Correction Form' : 'Request Correction'}
          </button>
        </div>

        {showCorrectionForm && (
          <div className="p-5 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={corrDate}
                  onChange={(e) => setCorrDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
                  Requested Clock In (UTC)
                </label>
                <input
                  type="time"
                  value={corrClockIn}
                  onChange={(e) => setCorrClockIn(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
                  Requested Clock Out (UTC)
                </label>
                <input
                  type="time"
                  value={corrClockOut}
                  onChange={(e) => setCorrClockOut(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Reason for missed punch or time adjustment..."
                className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={correctionMutation.isPending || corrReason.trim().length < 5}
                onClick={() => correctionMutation.mutate()}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium"
              >
                {correctionMutation.isPending ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
            {(correctionsQuery.data?.length ?? 0) > 0 && (
              <div className="pt-2 text-xs text-slate-500 space-y-1">
                {correctionsQuery.data!.slice(0, 3).map((c) => (
                  <div key={c.id} className="flex justify-between">
                    <span>
                      {c.workDate.slice(0, 10)}: {c.reason}
                    </span>
                    <span className="font-semibold">{c.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Clock In</th>
                <th className="px-4 py-3">Clock Out</th>
                <th className="px-4 py-3">Breaks</th>
                <th className="px-4 py-3">Working Time</th>
                <th className="px-4 py-3">Late</th>
                <th className="px-4 py-3">Early Dep.</th>
                <th className="px-4 py-3">Overtime</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No attendance records yet. Click <strong>Clock In</strong> above to start tracking.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {formatDate(rec.workDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatTime(rec.clockInAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatTime(rec.clockOutAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatMinutes(rec.totalBreakMinutes)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {formatMinutes(rec.totalWorkingMinutes)}
                    </td>
                    <td className="px-4 py-3 text-amber-600 dark:text-amber-400">
                      {rec.lateMinutes > 0 ? formatMinutes(rec.lateMinutes) : '—'}
                    </td>
                    <td className="px-4 py-3 text-rose-600 dark:text-rose-400">
                      {rec.earlyDepartureMinutes > 0
                        ? formatMinutes(rec.earlyDepartureMinutes)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                      {rec.overtimeMinutes > 0 ? `+${formatMinutes(rec.overtimeMinutes)}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                          STATUS_BADGE[rec.status] ??
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
