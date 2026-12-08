import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, XCircle } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { ApprovalPanel } from '../components/common/ApprovalPanel';
import {
  listMyResignations,
  listResignationReasons,
  ResignationItem,
  ResignationReasonItem,
  submitResignation,
  withdrawResignation,
} from '../lib/offboarding-api';

export const MyResignationPage: React.FC = () => {
  const qc = useQueryClient();
  const [proposedLwd, setProposedLwd] = useState('');
  const [reasonId, setReasonId] = useState('');
  const [description, setDescription] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const { data: reasons = [] } = useQuery<ResignationReasonItem[]>({
    queryKey: ['resignation-reasons'],
    queryFn: () => listResignationReasons().then((r) => r.data.data),
  });

  const { data: myResignations = [] } = useQuery<ResignationItem[]>({
    queryKey: ['my-resignations'],
    queryFn: () => listMyResignations().then((r) => r.data.data),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      submitResignation({
        proposedLwd,
        reasonId,
        description,
        employeeConfirmed: confirmed,
      }),
    onSuccess: () => {
      setDescription('');
      setConfirmed(false);
      qc.invalidateQueries({ queryKey: ['my-resignations'] });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => withdrawResignation(id, 'Withdrawn by employee'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-resignations'] }),
  });

  const hasActive = myResignations.some(
    (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW' || r.status === 'APPROVED',
  );

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Resignation & Exit
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Submit a resignation request, track approval progress, and view notice period details.
          </p>
        </div>

        {!hasActive && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <LogOut className="w-4 h-4 text-red-500" /> Submit Resignation
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Proposed Last Working Date</label>
                <input
                  type="date"
                  value={proposedLwd}
                  onChange={(e) => setProposedLwd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Resignation Reason</label>
                <select
                  value={reasonId}
                  onChange={(e) => setReasonId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Select reason...</option>
                  {reasons.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Description / Notes</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              <span>I confirm my decision to resign and understand the contractual notice period (30 days).</span>
            </label>
            <button
              type="button"
              disabled={!proposedLwd || !reasonId || !description.trim() || !confirmed || submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50"
            >
              {submitMutation.isPending ? 'Submitting...' : 'Submit Resignation'}
            </button>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Resignation History</h2>
          {myResignations.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-xs text-slate-500">
              No resignation records.
            </div>
          ) : (
            myResignations.map((res) => (
              <div
                key={res.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {res.resignationNumber} · {res.reason?.name}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      Submitted {res.submittedAt.slice(0, 10)} · Proposed LWD {res.proposedLwd.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800">
                      {res.status}
                    </span>
                    {(res.status === 'SUBMITTED' || res.status === 'UNDER_REVIEW') && (
                      <button
                        type="button"
                        onClick={() => withdrawMutation.mutate(res.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Withdraw
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{res.description}</p>
                {res.approvalInstanceId && <ApprovalPanel instanceId={res.approvalInstanceId} />}
              </div>
            ))
          )}
        </div>
      </div>
    </AppPageShell>
  );
};
