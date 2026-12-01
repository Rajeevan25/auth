import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Send,
} from 'lucide-react';
import {
  getTimesheetHistory,
  getWeekTimesheet,
  submitTimesheet,
} from '../../lib/timesheet-api';
import { TIMESHEET_STATUS_BADGE } from './MyTimesheetTab';

function formatMins(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

export const SubmitTimesheetTab: React.FC<{ weekStart: string }> = ({ weekStart }) => {
  const queryClient = useQueryClient();
  const [comment, setComment] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const weekQuery = useQuery({
    queryKey: ['timesheet-week', weekStart],
    queryFn: () => getWeekTimesheet(weekStart).then((r) => r.data),
  });

  const submitMutation = useMutation({
    mutationFn: (timesheetId: string) =>
      submitTimesheet(timesheetId, comment.trim() || undefined),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg('Timesheet submitted for manager approval.');
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['timesheet-week'] });
      queryClient.invalidateQueries({ queryKey: ['timesheet-history'] });
    },
    onError: (err: unknown) => {
      setSuccessMsg(null);
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to submit timesheet';
      setErrorMsg(msg);
    },
  });

  if (weekQuery.isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading submission summary...
      </div>
    );
  }

  const data = weekQuery.data;
  if (!data) return null;

  const { timesheet, missingDates } = data;
  const canSubmit =
    (timesheet.status === 'DRAFT' ||
      timesheet.status === 'RETURNED' ||
      timesheet.status === 'REJECTED') &&
    timesheet.totalMinutes > 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Submit Weekly Timesheet
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Period: {data.weekStart} to {data.weekEnd}
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1 rounded-full border ${
            TIMESHEET_STATUS_BADGE[timesheet.status]
          }`}
        >
          {timesheet.status}
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {timesheet.returnReason && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-4 text-sm text-amber-800 dark:text-amber-300">
          <strong>Reviewer Note:</strong> {timesheet.returnReason}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
          <p className="text-xs text-slate-500">Total Hours</p>
          <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
            {formatMins(timesheet.totalMinutes)}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
          <p className="text-xs text-slate-500">Billable</p>
          <p className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatMins(timesheet.billableMinutes)}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
          <p className="text-xs text-slate-500">Non-Billable</p>
          <p className="text-base font-bold text-slate-700 dark:text-slate-300 mt-0.5">
            {formatMins(timesheet.nonBillableMinutes)}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
          <p className="text-xs text-slate-500">Missing Days</p>
          <p className="text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {missingDates.length}
          </p>
        </div>
      </div>

      {timesheet.totalMinutes === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          You need at least one time entry in this week before submitting.
        </p>
      )}

      {(timesheet.status === 'DRAFT' ||
        timesheet.status === 'RETURNED' ||
        timesheet.status === 'REJECTED') && (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Submission Note (Optional)
            </label>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add any context for your manager..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!canSubmit || submitMutation.isPending}
              onClick={() => submitMutation.mutate(timesheet.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitMutation.isPending
                ? 'Submitting...'
                : timesheet.status === 'DRAFT'
                  ? 'Submit for Approval'
                  : 'Resubmit Timesheet'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const ApprovalStatusTab: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['timesheet-history', 'approvals-view'],
    queryFn: () => getTimesheetHistory({ limit: 30 }).then((r) => r.data.timesheets),
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading approval status...
      </div>
    );
  }

  const tracked = (data ?? []).filter((ts) => ts.status !== 'DRAFT');

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-2.5">
        <FileCheck2 className="w-5 h-5 text-indigo-500" />
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Approval Status Tracker
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track submitted, approved, rejected, and returned timesheets with reviewer comments.
          </p>
        </div>
      </div>

      {tracked.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
          No submitted timesheets yet.
        </div>
      ) : (
        tracked.map((ts) => (
          <div
            key={ts.id}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {ts.periodStart.slice(0, 10)} → {ts.periodEnd.slice(0, 10)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total: <strong>{formatMins(ts.totalMinutes)}</strong> · Billable:{' '}
                  <strong>{formatMins(ts.billableMinutes)}</strong>
                  {ts.approver ? ` · Reviewer: ${ts.approver.name}` : ''}
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                  TIMESHEET_STATUS_BADGE[ts.status]
                }`}
              >
                {ts.status}
              </span>
            </div>

            {ts.returnReason && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <strong>Feedback:</strong> {ts.returnReason}
              </div>
            )}

            {ts.approvalLogs && ts.approvalLogs.length > 0 && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-1.5">
                {ts.approvalLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400"
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <strong>{log.action}</strong> by {log.actor.name}
                      {log.comment ? ` — "${log.comment}"` : ''}
                    </span>
                    <span>{new Date(log.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};
