import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckSquare, RotateCcw, X } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import {
  decideTimesheet,
  getPendingTimesheetApprovals,
  PendingApprovalTimesheetDto,
} from '../lib/timesheet-api';

function formatMins(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

export const TimesheetManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['timesheet-approvals-pending'],
    queryFn: () => getPendingTimesheetApprovals().then((r) => r.data.timesheets),
  });

  const decideMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      comment,
    }: {
      id: string;
      decision: 'APPROVED' | 'REJECTED' | 'RETURNED';
      comment?: string;
    }) => decideTimesheet(id, decision, comment),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['timesheet-approvals-pending'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to process timesheet decision';
      setErrorMsg(msg);
    },
  });

  const handleDecision = (
    ts: PendingApprovalTimesheetDto,
    decision: 'APPROVED' | 'REJECTED' | 'RETURNED',
  ) => {
    const comment = comments[ts.id]?.trim();
    if (decision !== 'APPROVED' && !comment) {
      setErrorMsg('Please enter a comment before returning or rejecting a timesheet.');
      return;
    }
    decideMutation.mutate({ id: ts.id, decision, comment });
  };

  const pending = pendingQuery.data ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex items-center gap-3">
              <CheckSquare className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Timesheet Approvals
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Review submitted team timesheets, verify logged hours, and approve or return for correction.
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            {pendingQuery.isLoading ? (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                Loading pending timesheets...
              </div>
            ) : pending.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                No pending timesheets awaiting your approval.
              </div>
            ) : (
              <div className="space-y-4">
                {pending.map((ts) => (
                  <div
                    key={ts.id}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          {ts.user.name}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({ts.user.department?.name ?? ts.user.role})
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Week: {ts.periodStart.slice(0, 10)} → {ts.periodEnd.slice(0, 10)} ·{' '}
                          {ts._count?.entries ?? ts.entries.length} entries
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-sm">
                        <span>
                          Total: <strong>{formatMins(ts.totalMinutes)}</strong>
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Billable: <strong>{formatMins(ts.billableMinutes)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={comments[ts.id] ?? ''}
                        onChange={(e) =>
                          setComments((prev) => ({ ...prev, [ts.id]: e.target.value }))
                        }
                        placeholder="Reviewer comment (required for Return / Reject)..."
                        className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={decideMutation.isPending}
                          onClick={() => handleDecision(ts, 'APPROVED')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={decideMutation.isPending}
                          onClick={() => handleDecision(ts, 'RETURNED')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-medium"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Return
                        </button>
                        <button
                          type="button"
                          disabled={decideMutation.isPending}
                          onClick={() => handleDecision(ts, 'REJECTED')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
