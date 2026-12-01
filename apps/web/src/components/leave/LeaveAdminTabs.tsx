import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  actOnLeaveApproval,
  activateLeaveYear,
  createHoliday,
  createLeaveYear,
  deleteHoliday,
  getLeavePolicies,
  listPendingApprovals,
  runCarryForward,
  runLeaveAccrual,
  upsertApprovalRule,
} from '../../lib/leave-api';
import { apiClient } from '../../lib/api';
import { LoadingSpinner } from '../common/LoadingSpinner';

// ─── Approvals Tab (Manager / Dept Head / HR / Admin) ─────────────────────────
export const LeaveApprovalsTab: React.FC<{
  onSelectRequest: (id: string) => void;
}> = ({ onSelectRequest }) => {
  const queryClient = useQueryClient();
  const [commentById, setCommentById] = useState<Record<string, string>>({});
  const [invalidNoteIds, setInvalidNoteIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['leave-approvals-pending'],
    queryFn: () => listPendingApprovals().then((r) => r.data),
  });

  const actionMutation = useMutation({
    mutationFn: ({
      requestId,
      action,
      comment,
    }: {
      requestId: string;
      action: 'APPROVE' | 'REJECT' | 'RETURN_FOR_CORRECTION';
      comment?: string;
    }) => actOnLeaveApproval(requestId, { action, comment }),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['leave-approvals-pending'] });
      queryClient.invalidateQueries({ queryKey: ['leave-approvals-count'] });
      queryClient.invalidateQueries({ queryKey: ['leave-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      queryClient.invalidateQueries({ queryKey: ['leave-team-requests'] });
      queryClient.invalidateQueries({ queryKey: ['leave-team-calendar'] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.message || 'Action failed');
    },
  });

  const handleAction = (
    requestId: string,
    action: 'APPROVE' | 'REJECT' | 'RETURN_FOR_CORRECTION',
  ) => {
    const comment = (commentById[requestId] ?? '').trim();
    if (
      (action === 'REJECT' || action === 'RETURN_FOR_CORRECTION') &&
      comment.length < 3
    ) {
      setInvalidNoteIds((prev) => ({ ...prev, [requestId]: true }));
      inputRefs.current[requestId]?.focus();
      return;
    }
    setInvalidNoteIds((prev) => ({ ...prev, [requestId]: false }));
    actionMutation.mutate({
      requestId,
      action,
      comment: comment || undefined,
    });
  };

  if (isLoading) {
    return (
      <div className="py-12 flex justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {!data || data.items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
          No pending leave requests awaiting your review.
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <div
              key={item.stepId}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectRequest(item.requestId)}
                    className="text-sm font-bold text-slate-900 dark:text-white hover:text-brand-600"
                  >
                    {item.employee.name} · {item.requestNumber}
                  </button>
                  <p className="text-xs text-slate-500">
                    {item.leaveType.name} ({item.totalDays}d) · {item.startDate} →{' '}
                    {item.endDate} · Stage:{' '}
                    <span className="font-semibold text-amber-600">
                      {item.stage.replace(/_/g, ' ')}
                    </span>
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                {item.reason}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={(el) => {
                    inputRefs.current[item.requestId] = el;
                  }}
                  type="text"
                  placeholder={
                    invalidNoteIds[item.requestId]
                      ? 'Note is required (min 3 chars) to reject or request changes'
                      : 'Optional note (required for Reject / Return)'
                  }
                  value={commentById[item.requestId] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCommentById((prev) => ({
                      ...prev,
                      [item.requestId]: val,
                    }));
                    if (invalidNoteIds[item.requestId] && val.trim().length >= 3) {
                      setInvalidNoteIds((prev) => ({
                        ...prev,
                        [item.requestId]: false,
                      }));
                    }
                  }}
                  className={`flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border bg-white dark:bg-slate-800 text-xs outline-none transition ${
                    invalidNoteIds[item.requestId]
                      ? 'border-red-500 ring-2 ring-red-500/20 placeholder:text-red-500 dark:placeholder:text-red-400'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-brand-500'
                  }`}
                />
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() => handleAction(item.requestId, 'APPROVE')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() =>
                    handleAction(item.requestId, 'RETURN_FOR_CORRECTION')
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Request Changes
                </button>
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() => handleAction(item.requestId, 'REJECT')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Admin / SuperAdmin Leave Settings Tab ────────────────────────────────────
export const LeaveAdminSettingsTab: React.FC<{ isAdminOrSuperAdmin: boolean }> = ({
  isAdminOrSuperAdmin,
}) => {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentYear = new Date().getUTCFullYear();
  const [newYear, setNewYear] = useState(currentYear + 1);
  const [accrualMonth, setAccrualMonth] = useState(new Date().getUTCMonth() + 1);
  const [deptHeadThreshold, setDeptHeadThreshold] = useState('5');
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');

  const { data: policiesData } = useQuery({
    queryKey: ['leave-policies'],
    queryFn: () => getLeavePolicies().then((r) => r.data),
  });

  const { data: holidaysData } = useQuery({
    queryKey: ['leave-admin-holidays'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; holidays: Array<{ id: string; name: string; date: string }> }>(
          '/leave/admin/holidays',
        )
        .then((r) => r.data),
  });

  const refresh = (msg: string) => {
    setFeedback(msg);
    queryClient.invalidateQueries({ queryKey: ['leave-policies'] });
    queryClient.invalidateQueries({ queryKey: ['leave-admin-holidays'] });
    queryClient.invalidateQueries({ queryKey: ['leave-dashboard'] });
  };

  const createYearMut = useMutation({
    mutationFn: () =>
      createLeaveYear({
        year: newYear,
        startDate: `${newYear}-01-01`,
        endDate: `${newYear}-12-31`,
        isActive: false,
      }),
    onSuccess: () => refresh(`Created leave year ${newYear}`),
  });

  const activateYearMut = useMutation({
    mutationFn: (y: number) => activateLeaveYear(y),
    onSuccess: (_, y) => refresh(`Activated leave year ${y}`),
  });

  const accrualMut = useMutation({
    mutationFn: () => runLeaveAccrual({ year: currentYear, month: accrualMonth }),
    onSuccess: (r) => refresh(`Accrual complete: ${r.data.creditedCount} balance(s) credited`),
  });

  const carryForwardMut = useMutation({
    mutationFn: () =>
      runCarryForward({ fromYear: currentYear, toYear: currentYear + 1 }),
    onSuccess: (r) =>
      refresh(`Carry-forward complete: ${r.data.carriedRecords} record(s) carried forward`),
  });

  const saveThresholdMut = useMutation({
    mutationFn: () => {
      const existing = policiesData?.approvalRules[0];
      return upsertApprovalRule({
        id: existing?.id,
        name: existing?.name ?? 'Standard Multi-Level Approval',
        requireManagerApproval: true,
        requireDeptHeadAboveDays: Number(deptHeadThreshold) || 5,
        requireHrVerification: true,
      });
    },
    onSuccess: () => refresh('Multi-level approval threshold updated'),
  });

  const addHolidayMut = useMutation({
    mutationFn: () =>
      createHoliday({ name: holidayName, date: holidayDate, isOptional: false }),
    onSuccess: () => {
      setHolidayName('');
      setHolidayDate('');
      refresh('Holiday added');
    },
  });

  const delHolidayMut = useMutation({
    mutationFn: (id: string) => deleteHoliday(id),
    onSuccess: () => refresh('Holiday removed'),
  });

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {isAdminOrSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Leave Year & Carry-Forward */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Leave Year & Carry-Forward (Admin / SuperAdmin)
            </h3>
            <div className="space-y-2 text-xs">
              {policiesData?.leaveYears.map((y) => (
                <div
                  key={y.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"
                >
                  <div>
                    <span className="font-bold">{y.year}</span>{' '}
                    <span className="text-slate-500">
                      ({y.isActive ? 'Active' : y.isClosed ? 'Closed' : 'Inactive'})
                    </span>
                  </div>
                  {!y.isActive && !y.isClosed && (
                    <button
                      type="button"
                      onClick={() => activateYearMut.mutate(y.year)}
                      className="px-2.5 py-1 rounded-lg bg-brand-600 text-white font-semibold"
                    >
                      Activate
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="number"
                value={newYear}
                onChange={(e) => setNewYear(Number(e.target.value))}
                className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={() => createYearMut.mutate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-700 text-white"
              >
                <Plus className="w-3.5 h-3.5" /> Add Leave Year
              </button>
              <button
                type="button"
                onClick={() => carryForwardMut.mutate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white"
              >
                <Play className="w-3.5 h-3.5" /> Run Carry-Forward ({currentYear} → {currentYear + 1})
              </button>
            </div>
          </div>

          {/* Accrual & Multi-Level Approval Thresholds */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Accrual & Multi-Level Approval Thresholds
            </h3>

            <div className="flex items-center gap-2 text-xs">
              <label className="text-slate-600 dark:text-slate-300">Run Monthly Accrual:</label>
              <input
                type="number"
                min={1}
                max={12}
                value={accrualMonth}
                onChange={(e) => setAccrualMonth(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => accrualMut.mutate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-600 text-white font-semibold"
              >
                <Play className="w-3.5 h-3.5" /> Run Accrual
              </button>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300">
                Require Department Head Review (Stage 3) when leave days &ge;
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={deptHeadThreshold}
                  onChange={(e) => setDeptHeadThreshold(e.target.value)}
                  className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => saveThresholdMut.mutate()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold"
                >
                  Save Threshold
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Holiday Management (Admin / SuperAdmin / HR) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Company Holidays
        </h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            placeholder="Holiday name"
            value={holidayName}
            onChange={(e) => setHolidayName(e.target.value)}
            className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="date"
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <button
            type="button"
            disabled={!holidayName || !holidayDate}
            onClick={() => addHolidayMut.mutate()}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-brand-600 text-white font-semibold disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Add Holiday
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {holidaysData?.holidays.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{h.name}</p>
                <p className="text-[11px] text-slate-500">{h.date}</p>
              </div>
              <button
                type="button"
                onClick={() => delHolidayMut.mutate(h.id)}
                className="p-1.5 text-slate-400 hover:text-red-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
