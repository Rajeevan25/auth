import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, ShieldAlert } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface MyPolicyItem {
  policyId: string;
  code: string;
  title: string;
  category: string;
  description?: string | null;
  requiresAck: boolean;
  acknowledged: boolean;
  acknowledgment?: { acknowledgedAt: string } | null;
  latestVersion: {
    id: string;
    versionNumber: string;
    content: string;
    changeSummary?: string | null;
    effectiveDate: string;
  };
  campaign?: { id: string; dueDate?: string | null } | null;
}

export const MyPoliciesPage: React.FC = () => {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<MyPolicyItem | null>(null);
  const [exceptionReason, setExceptionReason] = useState('');
  const [showException, setShowException] = useState(false);

  const { data: policies = [] } = useQuery<MyPolicyItem[]>({
    queryKey: ['my-policies'],
    queryFn: () => api.get('/policies/me').then((r) => r.data.data ?? []),
  });

  const ackMutation = useMutation({
    mutationFn: (item: MyPolicyItem) =>
      api.post(`/policies/versions/${item.latestVersion.id}/acknowledge`, {
        campaignId: item.campaign?.id,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-policies'] });
      setSelected(null);
    },
  });

  const exceptionMutation = useMutation({
    mutationFn: (policyId: string) =>
      api.post('/policies/exceptions', { policyId, reason: exceptionReason }),
    onSuccess: () => {
      setExceptionReason('');
      setShowException(false);
    },
  });

  const pendingCount = policies.filter((p) => p.requiresAck && !p.acknowledged).length;

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Company Policies & Handbook
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Review active company policies, version changes, and complete mandatory acknowledgments.
            </p>
          </div>
          {pendingCount > 0 && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
              <ShieldAlert className="w-4 h-4" />
              {pendingCount} pending acknowledgment{pendingCount > 1 ? 's' : ''}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {policies.map((p) => (
            <div
              key={p.policyId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {p.code} · v{p.latestVersion.versionNumber} · {p.category}
                  </span>
                  <h3 className="text-sm font-bold mt-0.5">{p.title}</h3>
                </div>
                {p.acknowledged ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                  </span>
                ) : p.requiresAck ? (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                    Action Required
                  </span>
                ) : null}
              </div>

              {p.description && <p className="text-slate-500">{p.description}</p>}

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  Effective {new Date(p.latestVersion.effectiveDate).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(p);
                    setShowException(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold"
                >
                  <FileCheck2 className="w-3.5 h-3.5" /> Read Policy
                </button>
              </div>
            </div>
          ))}
          {policies.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No published policies yet.
            </div>
          )}
        </div>

        {selected && (
          <div className="rounded-xl border border-brand-300 dark:border-brand-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-mono text-slate-500">
                  {selected.code} · Version {selected.latestVersion.versionNumber}
                </div>
                <h2 className="text-base font-bold">{selected.title}</h2>
                {selected.latestVersion.changeSummary && (
                  <div className="text-[11px] text-brand-600 mt-1">
                    What changed: {selected.latestVersion.changeSummary}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed">
              {selected.latestVersion.content}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setShowException((v) => !v)}
                className="text-slate-500 hover:text-slate-700 underline"
              >
                Request Policy Exception
              </button>
              {!selected.acknowledged && selected.requiresAck && (
                <button
                  type="button"
                  disabled={ackMutation.isPending}
                  onClick={() => ackMutation.mutate(selected)}
                  className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
                >
                  {ackMutation.isPending
                    ? 'Recording...'
                    : 'I Have Read & Acknowledge This Policy'}
                </button>
              )}
            </div>

            {showException && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <textarea
                  rows={2}
                  placeholder="Business justification for policy exception..."
                  value={exceptionReason}
                  onChange={(e) => setExceptionReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
                />
                <button
                  type="button"
                  disabled={!exceptionReason.trim() || exceptionMutation.isPending}
                  onClick={() => exceptionMutation.mutate(selected.policyId)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold disabled:opacity-50"
                >
                  Submit Exception Request
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
