import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Plus, X } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface ComplianceOverview {
  activeEmployees: number;
  publishedCount: number;
  exceptionsPending: number;
  policyCompliance: Array<{
    policyId: string;
    code: string;
    title: string;
    category: string;
    versionNumber: string;
    acknowledgedCount: number;
    targetCount: number;
    complianceRate: number;
  }>;
}

interface PolicyRecord {
  id: string;
  code: string;
  title: string;
  category: string;
  status: string;
  requiresAck: boolean;
  versions: Array<{
    id: string;
    versionNumber: string;
    status: string;
    effectiveDate: string;
  }>;
}

interface PolicyExceptionRecord {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
  policy: { code: string; title: string };
}

export const PolicyManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'library' | 'compliance' | 'exceptions'>('library');
  const [showNew, setShowNew] = useState(false);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Code of Conduct');
  const [content, setContent] = useState('');
  const [publishNow, setPublishNow] = useState(true);

  const { data: policies = [] } = useQuery<PolicyRecord[]>({
    queryKey: ['admin-policies'],
    queryFn: () => api.get('/policies').then((r) => r.data.data ?? []),
  });

  const { data: compliance } = useQuery<ComplianceOverview>({
    queryKey: ['policy-compliance-overview'],
    queryFn: () => api.get('/policies/compliance/overview').then((r) => r.data.data),
  });

  const { data: exceptions = [] } = useQuery<PolicyExceptionRecord[]>({
    queryKey: ['policy-exceptions'],
    queryFn: () => api.get('/policies/exceptions').then((r) => r.data.data ?? []),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/policies', {
        code,
        title,
        category,
        content,
        publishNow,
      }),
    onSuccess: () => {
      setShowNew(false);
      setCode('');
      setTitle('');
      setContent('');
      qc.invalidateQueries({ queryKey: ['admin-policies'] });
      qc.invalidateQueries({ queryKey: ['policy-compliance-overview'] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (versionId: string) =>
      api.post(`/policies/versions/${versionId}/publish`, { launchCampaign: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-policies'] });
      qc.invalidateQueries({ queryKey: ['policy-compliance-overview'] });
    },
  });

  const reviewExceptionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/policies/exceptions/${id}/review`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['policy-exceptions'] });
      qc.invalidateQueries({ queryKey: ['policy-compliance-overview'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Policy Management & Compliance
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage versioned company policies, acknowledgment campaigns, and exception approvals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'library', label: 'Policy Library' },
                { id: 'compliance', label: 'Compliance' },
                { id: 'exceptions', label: `Exceptions (${compliance?.exceptionsPending ?? 0})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                  tab === t.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> New Policy
            </button>
          </div>
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>Create Company Policy</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Code (e.g. POL-SEC-01)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Policy Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                {[
                  'Code of Conduct',
                  'Information Security',
                  'Leave Policy',
                  'Remote Work Policy',
                  'Anti-Harassment Policy',
                  'Expense & Travel Policy',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={5}
              placeholder="Full policy text..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={publishNow}
                  onChange={(e) => setPublishNow(e.target.checked)}
                />
                Publish immediately (v1.0)
              </label>
              <button
                type="button"
                disabled={!code.trim() || !title.trim() || !content.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Save Policy
              </button>
            </div>
          </div>
        )}

        {tab === 'library' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map((p) => {
              const latest = p.versions[0];
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {p.code} · {p.category}
                      </div>
                      <h3 className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                        <FileText className="w-4 h-4 text-brand-500" />
                        {p.title}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                      {p.status}
                    </span>
                  </div>
                  {latest && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500">
                        Latest: v{latest.versionNumber} ({latest.status})
                      </span>
                      {latest.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => publishMutation.mutate(latest.id)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                        >
                          Publish & Notify
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'compliance' && compliance && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                <tr>
                  <th className="p-3">Policy</th>
                  <th className="p-3">Version</th>
                  <th className="p-3">Acknowledged</th>
                  <th className="p-3">Compliance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {compliance.policyCompliance.map((row) => (
                  <tr key={row.policyId}>
                    <td className="p-3 font-semibold">{row.title}</td>
                    <td className="p-3 font-mono">v{row.versionNumber}</td>
                    <td className="p-3">
                      {row.acknowledgedCount} / {row.targetCount}
                    </td>
                    <td className="p-3 font-bold text-brand-600">{row.complianceRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'exceptions' && (
          <div className="space-y-3">
            {exceptions.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="font-bold">
                    {ex.policy.code} · {ex.policy.title}
                  </div>
                  <div className="text-slate-500">{ex.reason}</div>
                </div>
                {ex.status === 'PENDING' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => reviewExceptionMutation.mutate({ id: ex.id, status: 'APPROVED' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewExceptionMutation.mutate({ id: ex.id, status: 'REJECTED' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                    {ex.status}
                  </span>
                )}
              </div>
            ))}
            {exceptions.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                No policy exception requests.
              </div>
            )}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
