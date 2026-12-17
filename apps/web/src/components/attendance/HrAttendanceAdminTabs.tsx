import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Plus, X } from 'lucide-react';
import {
  approveMissedClockOut,
  createHrShift,
  decideAttendanceCorrection,
  decideAttendanceOvertime,
  getHrAttendanceExceptions,
  getHrAttendanceReports,
  getHrShiftsAndUsers,
  ShiftType,
  updateHrUserAttendanceConfig,
} from '../../lib/attendance-api';
import { useAuth } from '../../hooks/useAuth';

function formatMins(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

export const HrExceptionsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['hr-attendance-exceptions'],
    queryFn: () => getHrAttendanceExceptions().then((r) => r.data),
  });

  const corrMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      decideAttendanceCorrection(id, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-exceptions'] });
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-daily'] });
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-overview'] });
    },
  });

  const otMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      approvedMinutes,
    }: {
      id: string;
      decision: 'APPROVED' | 'REJECTED';
      approvedMinutes?: number;
    }) => decideAttendanceOvertime(id, decision, approvedMinutes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-exceptions'] });
    },
  });

  const missedOutMutation = useMutation({
    mutationFn: (id: string) => approveMissedClockOut(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-exceptions'] });
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-daily'] });
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-overview'] });
    },
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading corrections and overtime queue...
      </div>
    );
  }

  const corrections = data?.corrections ?? [];
  const overtimeRecords = data?.overtimeRecords ?? [];
  const missedClockOutRecords = data?.missedClockOutRecords ?? [];

  return (
    <div className="space-y-6">
      {/* Auto-Closed / Missed Clock-Out Approval Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Auto-Closed / Missed Clock-Out Approval ({missedClockOutRecords.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Excluded from payroll until approved or adjusted by HR.
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {missedClockOutRecords.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              No auto-closed shifts pending HR approval.
            </p>
          ) : (
            missedClockOutRecords.map((rec) => (
              <div
                key={rec.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {rec.user.name}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({rec.user.department?.name ?? 'Staff'}) · {rec.workDate.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Clock In: <strong>{rec.clockInAt ? new Date(rec.clockInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</strong> ·
                    Auto-Closed Out: <strong>{rec.clockOutAt ? new Date(rec.clockOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</strong> ·
                    Worked: <strong>{formatMins(rec.totalWorkingMinutes)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={missedOutMutation.isPending}
                  onClick={() => missedOutMutation.mutate(rec.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve for Payroll
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Corrections Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Attendance Corrections Queue ({corrections.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {corrections.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              No pending attendance correction requests.
            </p>
          ) : (
            corrections.map((c) => (
              <div
                key={c.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {c.user.name}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({c.user.department?.name ?? 'Staff'}) · {c.workDate.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Requested In:{' '}
                    <strong>
                      {c.requestedClockInAt ? c.requestedClockInAt.slice(11, 16) : 'Unchanged'}
                    </strong>{' '}
                    · Out:{' '}
                    <strong>
                      {c.requestedClockOutAt ? c.requestedClockOutAt.slice(11, 16) : 'Unchanged'}
                    </strong>
                  </p>
                  <p className="text-xs text-slate-500">Reason: {c.reason}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={corrMutation.isPending}
                    onClick={() => corrMutation.mutate({ id: c.id, decision: 'APPROVED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={corrMutation.isPending}
                    onClick={() => corrMutation.mutate({ id: c.id, decision: 'REJECTED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Overtime Management */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Overtime Management ({overtimeRecords.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Worked</th>
                <th className="px-4 py-3">Detected OT</th>
                <th className="px-4 py-3">Approved OT</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {overtimeRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    No overtime records found.
                  </td>
                </tr>
              ) : (
                overtimeRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {rec.user.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {rec.workDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatMins(rec.totalWorkingMinutes)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-amber-600">
                      +{formatMins(rec.overtimeMinutes)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">
                      {formatMins(rec.approvedOvertimeMinutes)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{rec.overtimeStatus}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {rec.overtimeStatus === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              otMutation.mutate({
                                id: rec.id,
                                decision: 'APPROVED',
                                approvedMinutes: rec.overtimeMinutes,
                              })
                            }
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              otMutation.mutate({ id: rec.id, decision: 'REJECTED' })
                            }
                            className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}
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

export const HrShiftsSettingsTab: React.FC = () => {
  const { user } = useAuth();
  const canEdit = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'].includes(user?.role ?? '');
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [shiftType, setShiftType] = useState<ShiftType>('FIXED');
  const [clockOutUndoMinutes, setClockOutUndoMinutes] = useState(15);
  const [allowMultipleSessions, setAllowMultipleSessions] = useState(false);
  const [maxSessionGapMinutes, setMaxSessionGapMinutes] = useState(360);

  const { data, isLoading } = useQuery({
    queryKey: ['hr-attendance-shifts'],
    queryFn: () => getHrShiftsAndUsers().then((r) => r.data),
  });

  const createShiftMutation = useMutation({
    mutationFn: () =>
      createHrShift({
        name: name.trim(),
        startTime,
        endTime,
        graceMinutes: Number(graceMinutes),
        standardBreakMinutes: 60,
        overtimeThresholdMinutes: 480,
        trackLateArrival: true,
        trackOvertime: true,
        shiftType,
        clockOutUndoMinutes: Number(clockOutUndoMinutes),
        allowMultipleSessions,
        maxSessionGapMinutes: Number(maxSessionGapMinutes),
        isDefault: false,
      }),
    onSuccess: () => {
      setName('');
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-shifts'] });
    },
  });

  const userConfigMutation = useMutation({
    mutationFn: ({
      userId,
      requiresAttendance,
      shiftConfigId,
    }: {
      userId: string;
      requiresAttendance?: boolean;
      shiftConfigId?: string | null;
    }) => updateHrUserAttendanceConfig(userId, { requiresAttendance, shiftConfigId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr-attendance-shifts'] });
    },
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading shifts and attendance policies...
      </div>
    );
  }

  const shifts = data?.shifts ?? [];
  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      {/* Shifts List + Create */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Shift Policies ({shifts.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {shifts.map((s) => (
            <div
              key={s.id}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {s.name} {s.isDefault && <span className="text-xs text-indigo-600">(Default)</span>}
                </p>
                <p className="text-xs text-slate-500">
                  {s.startTime} – {s.endTime} · {s.shiftType ?? 'FIXED'} · Grace {s.graceMinutes}m ·
                  Undo {s.clockOutUndoMinutes ?? 15}m ·{' '}
                  {s.allowMultipleSessions
                    ? `Multi-session (gap ≤ ${Math.round((s.maxSessionGapMinutes ?? 360) / 60)}h)`
                    : 'Single session'}
                </p>
              </div>
            </div>
          ))}
        </div>

        {canEdit && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Shift Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Morning Shift"
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Type</label>
              <select
                value={shiftType}
                onChange={(e) => {
                  const next = e.target.value as ShiftType;
                  setShiftType(next);
                  setAllowMultipleSessions(next === 'SPLIT' || next === 'FLEXIBLE');
                }}
                className="px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="FIXED">Day / Fixed</option>
                <option value="NIGHT">Night</option>
                <option value="SPLIT">Split</option>
                <option value="FLEXIBLE">Flexible</option>
                <option value="ROTATING">Rotating</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Grace (m)</label>
              <input
                type="number"
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(Number(e.target.value))}
                className="w-20 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Undo (m)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={clockOutUndoMinutes}
                onChange={(e) => setClockOutUndoMinutes(Number(e.target.value))}
                className="w-20 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            {allowMultipleSessions && (
              <div>
                <label className="block text-xs text-slate-500 mb-1">Max Gap (m)</label>
                <input
                  type="number"
                  min={30}
                  max={720}
                  value={maxSessionGapMinutes}
                  onChange={(e) => setMaxSessionGapMinutes(Number(e.target.value))}
                  className="w-24 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 pb-2">
              <input
                type="checkbox"
                checked={allowMultipleSessions}
                onChange={(e) => setAllowMultipleSessions(e.target.checked)}
              />
              Multi-session
            </label>
            <button
              type="button"
              disabled={!name.trim() || createShiftMutation.isPending}
              onClick={() => createShiftMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" /> Add Shift
            </button>
          </div>
        )}
      </div>

      {/* Employee Attendance Requirement & Shift Assignment */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Employee Attendance Settings &amp; Shift Assignment
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Role / Dept</th>
                <th className="px-4 py-3">Requires Clock-In</th>
                <th className="px-4 py-3">Assigned Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{u.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {u.role} {u.department ? `· ${u.department.name}` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      disabled={!canEdit || userConfigMutation.isPending}
                      checked={u.requiresAttendance}
                      onChange={(e) =>
                        userConfigMutation.mutate({
                          userId: u.id,
                          requiresAttendance: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      disabled={!canEdit || userConfigMutation.isPending}
                      value={u.shiftConfigId ?? ''}
                      onChange={(e) =>
                        userConfigMutation.mutate({
                          userId: u.id,
                          shiftConfigId: e.target.value || null,
                        })
                      }
                      className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="">Default Shift</option>
                      {shifts.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const HrReportsTab: React.FC = () => {
  const now = new Date();
  const [from, setFrom] = useState(
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`,
  );
  const [to, setTo] = useState(() => now.toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['hr-attendance-reports', from, to],
    queryFn: () => getHrAttendanceReports({ from, to }).then((r) => r.data),
  });

  const rows = data?.rows ?? [];

  const exportCsv = () => {
    const header = [
      'Employee',
      'Email',
      'Department',
      'Days Present',
      'Late Days',
      'Worked Hours',
      'Break Hours',
      'Approved Overtime Hours',
    ];
    const lines = rows.map((r) => [
      `"${r.name}"`,
      r.email,
      `"${r.department}"`,
      r.daysPresent,
      r.lateDays,
      (r.totalWorkingMinutes / 60).toFixed(2),
      (r.totalBreakMinutes / 60).toFixed(2),
      (r.approvedOvertimeMinutes / 60).toFixed(2),
    ]);
    const csv = [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={rows.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium"
        >
          <Download className="w-4 h-4" />
          Export Payroll CSV
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Days Present</th>
              <th className="px-4 py-3">Late Days</th>
              <th className="px-4 py-3">Total Worked</th>
              <th className="px-4 py-3">Approved OT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500">
                  Generating attendance report...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500">
                  No attendance records in this date range.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.userId}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{r.department}</td>
                  <td className="px-4 py-3">{r.daysPresent}</td>
                  <td className="px-4 py-3 text-amber-600">{r.lateDays}</td>
                  <td className="px-4 py-3 font-semibold">{formatMins(r.totalWorkingMinutes)}</td>
                  <td className="px-4 py-3 text-emerald-600 font-semibold">
                    {formatMins(r.approvedOvertimeMinutes)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
