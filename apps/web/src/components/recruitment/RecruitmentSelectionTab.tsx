import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import {
  getApplications,
  getSelectionDecisions,
  recordSelectionDecision,
  type SelectionDecisionType,
} from '../../lib/recruitment-api';

interface Props {
  canDecide: boolean;
}

export const RecruitmentSelectionTab: React.FC<Props> = ({ canDecide }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    applicationId: '',
    decision: 'SELECTED' as SelectionDecisionType,
    justification: '',
  });

  const { data: decisions = [], isLoading } = useQuery({
    queryKey: ['recruitment-selection'],
    queryFn: async () => (await getSelectionDecisions()).data.decisions,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['recruitment-applications-selection'],
    queryFn: async () => (await getApplications()).data.applications,
    enabled: canDecide,
  });

  const decideMutation = useMutation({
    mutationFn: () =>
      recordSelectionDecision({
        applicationId: form.applicationId,
        decision: form.decision,
        justification: form.justification.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-selection'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-applications'] });
      setModalOpen(false);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Record final hiring decisions with documented justification.
        </p>
        {canDecide && (
          <button
            type="button"
            onClick={() => {
              setForm({
                applicationId: applications[0]?.id ?? '',
                decision: 'SELECTED',
                justification: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Record Decision
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading selection decisions...
        </div>
      ) : decisions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No selection decisions recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {decisions.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                    {d.application.applicationCode}
                  </span>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {d.application.candidate.fullName} — {d.application.vacancy.title}
                  </h4>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    d.decision === 'SELECTED'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : d.decision === 'REJECTED'
                        ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {d.decision.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {d.justification}
              </p>
              <div className="mt-2 text-xs text-slate-500">
                Decided by {d.decidedBy.name} on{' '}
                {new Date(d.decidedAt).toLocaleDateString()}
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
                Record Selection Decision
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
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
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Decision *
                </label>
                <select
                  value={form.decision}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      decision: e.target.value as SelectionDecisionType,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="SELECTED">Selected</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="HOLD">Hold</option>
                  <option value="ADDITIONAL_INTERVIEW">Additional Interview Required</option>
                  <option value="ALTERNATIVE_POSITION">Alternative Position Recommended</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Justification *
                </label>
                <textarea
                  rows={3}
                  value={form.justification}
                  onChange={(e) =>
                    setForm({ ...form, justification: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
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
                  decideMutation.isPending ||
                  !form.applicationId ||
                  !form.justification.trim()
                }
                onClick={() => decideMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
