import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, UserCheck, X } from 'lucide-react';
import {
  confirmJoinedHandover,
  getHandovers,
  updatePreEmploymentCheck,
  type HandoverItem,
  type PreEmploymentCheckStatus,
  type PreEmploymentCheckType,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentHandoverTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();
  const [joinTarget, setJoinTarget] = useState<HandoverItem | null>(null);
  const [workEmail, setWorkEmail] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: handovers = [], isLoading } = useQuery({
    queryKey: ['recruitment-handovers'],
    queryFn: async () => (await getHandovers()).data.handovers,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['recruitment-handovers'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-positions'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-overview'] });
  };

  const checkMutation = useMutation({
    mutationFn: ({
      applicationId,
      checkType,
      status,
    }: {
      applicationId: string;
      checkType: PreEmploymentCheckType;
      status: PreEmploymentCheckStatus;
    }) => updatePreEmploymentCheck(applicationId, { checkType, status }),
    onSuccess: invalidate,
  });

  const joinMutation = useMutation({
    mutationFn: () =>
      confirmJoinedHandover(joinTarget!.id, {
        workEmail: workEmail.trim(),
        confirmedJoiningDate: joiningDate || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setJoinTarget(null);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Day-1 handover failed';
      setErrorMsg(msg);
    },
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Pre-boarding queue for accepted offers. Confirming Day-1 joining creates the Employee User account, Payroll profile, Salary structure, Leave balance, and sends the welcome invite.
      </p>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading pre-boarding queue...
        </div>
      ) : handovers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No candidates in pre-boarding yet. Candidates appear here automatically when they accept an offer.
        </div>
      ) : (
        <div className="space-y-4">
          {handovers.map((h) => (
            <div
              key={h.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                      {h.offer.offerNumber}
                    </span>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                      {h.application.candidate.fullName} — {h.application.vacancy.title}
                    </h4>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        h.status === 'JOINED'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : h.status === 'READY_TO_JOIN'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {h.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Proposed Joining:{' '}
                    {new Date(h.offer.proposedJoiningDate).toLocaleDateString()} · Personal
                    Email: {h.application.candidate.email}
                  </div>
                </div>

                {canManage && h.status !== 'JOINED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setWorkEmail(h.workEmail || h.application.candidate.email);
                      setJoiningDate(
                        h.offer.proposedJoiningDate.slice(0, 10),
                      );
                      setJoinTarget(h);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <UserCheck className="h-4 w-4" />
                    Confirm Joined (Day-1 Handover)
                  </button>
                )}

                {h.status === 'JOINED' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Employee Created ({h.workEmail})
                  </span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
                {h.application.preEmploymentChecks.map((chk) => (
                  <div
                    key={chk.id}
                    className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="font-medium text-slate-700 dark:text-slate-200">
                      {chk.checkType.replace(/_/g, ' ')}
                    </div>
                    <select
                      disabled={!canManage || h.status === 'JOINED'}
                      value={chk.status}
                      onChange={(e) =>
                        checkMutation.mutate({
                          applicationId: h.applicationId,
                          checkType: chk.checkType,
                          status: e.target.value as PreEmploymentCheckStatus,
                        })
                      }
                      className="mt-1.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLEARED">Cleared</option>
                      <option value="FAILED">Failed</option>
                      <option value="WAIVED">Waived</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {joinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Confirm Day-1 Joining
              </h3>
              <button
                type="button"
                onClick={() => setJoinTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Company Work Email *
                </label>
                <input
                  type="email"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Actual Joining Date
                </label>
                <input
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setJoinTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={joinMutation.isPending || !workEmail.trim()}
                onClick={() => joinMutation.mutate()}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {joinMutation.isPending
                  ? 'Creating Employee...'
                  : 'Create Employee & Send Invite'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
