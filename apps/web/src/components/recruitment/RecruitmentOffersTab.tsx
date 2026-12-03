import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Send, X } from 'lucide-react';
import {
  advanceOfferStatus,
  createOffer,
  getApplications,
  getOffers,
  sendOffer,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentOffersTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    applicationId: '',
    proposedJoiningDate: '',
    basicSalary: '',
    currency: 'LKR',
    probationMonths: 3,
    leaveQuota: 18,
  });

  const { data: offers = [], isLoading } = useQuery({
    queryKey: ['recruitment-offers'],
    queryFn: async () => (await getOffers()).data.offers,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['recruitment-applications-offers'],
    queryFn: async () => (await getApplications()).data.applications,
    enabled: canManage,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['recruitment-offers'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-positions'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-overview'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createOffer({
        applicationId: form.applicationId,
        proposedJoiningDate: form.proposedJoiningDate,
        basicSalary: Number(form.basicSalary),
        allowances: [],
        currency: form.currency,
        probationMonths: Number(form.probationMonths),
        leaveQuota: Number(form.leaveQuota),
      }),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create offer';
      setErrorMsg(msg);
    },
  });

  const advanceMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'HR_REVIEW' | 'SALARY_APPROVAL' | 'MGMT_APPROVAL' | 'WITHDRAWN';
    }) => advanceOfferStatus(id, status),
    onSuccess: invalidate,
  });

  const sendMutation = useMutation({
    mutationFn: (id: string) => sendOffer(id),
    onSuccess: invalidate,
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Cannot send offer';
      alert(msg);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Draft, approve, negotiate, and send employment offers. Sending an offer reserves 1 headcount slot.
        </p>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              const selectedApp =
                applications.find((a) => a.status === 'SELECTED') ?? applications[0];
              setForm({
                applicationId: selectedApp?.id ?? '',
                proposedJoiningDate: '',
                basicSalary: '',
                currency: 'LKR',
                probationMonths: 3,
                leaveQuota: 18,
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Create Offer
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading offers...
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No offers created yet.
        </div>
      ) : (
        <div className="space-y-3">
          {offers.map((off) => (
            <div
              key={off.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {off.offerNumber}
                    </span>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                      {off.application.candidate.fullName} — {off.application.vacancy.title}
                    </h4>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {off.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Salary: {off.currency} {Number(off.grossSalary).toLocaleString()} / mo ·
                    Joining: {new Date(off.proposedJoiningDate).toLocaleDateString()} ·
                    Probation: {off.probationMonths} mo
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    {off.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() =>
                          advanceMutation.mutate({ id: off.id, status: 'HR_REVIEW' })
                        }
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                      >
                        Move to HR Review
                      </button>
                    )}
                    {['DRAFT', 'HR_REVIEW', 'SALARY_APPROVAL', 'MGMT_APPROVAL'].includes(
                      off.status,
                    ) && (
                      <button
                        type="button"
                        onClick={() => sendMutation.mutate(off.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Offer
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Create Employment Offer
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                  Application *
                </label>
                <select
                  value={form.applicationId}
                  onChange={(e) =>
                    setForm({ ...form, applicationId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select application</option>
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.applicationCode} · {a.candidate.fullName} — {a.vacancy.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Proposed Joining Date *
                  </label>
                  <input
                    type="date"
                    value={form.proposedJoiningDate}
                    onChange={(e) =>
                      setForm({ ...form, proposedJoiningDate: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Basic Salary ({form.currency}) *
                  </label>
                  <input
                    type="number"
                    value={form.basicSalary}
                    onChange={(e) =>
                      setForm({ ...form, basicSalary: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Probation (months)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.probationMonths}
                    onChange={(e) =>
                      setForm({ ...form, probationMonths: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Leave Quota (days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.leaveQuota}
                    onChange={(e) =>
                      setForm({ ...form, leaveQuota: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  createMutation.isPending ||
                  !form.applicationId ||
                  !form.proposedJoiningDate ||
                  !form.basicSalary
                }
                onClick={() => createMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Offer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
