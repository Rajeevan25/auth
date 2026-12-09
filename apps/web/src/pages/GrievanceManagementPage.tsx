import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, ShieldAlert } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { useAuth } from '../hooks/useAuth';
import { apiClient as api } from '../lib/api';

interface GrievanceItem {
  id: string;
  caseNumber: string;
  caseType: string;
  severity: string;
  title: string;
  status: string;
  isAnonymous?: boolean;
  createdAt: string;
}

export const GrievanceManagementPage: React.FC<{ mode?: 'employee' | 'restricted' }> = ({
  mode = 'employee',
}) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [caseType, setCaseType] = useState('GRIEVANCE');
  const [severity, setSeverity] = useState('MEDIUM');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const isRestrictedView =
    mode === 'restricted' &&
    ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(user?.role ?? '');

  const { data: cases = [] } = useQuery<GrievanceItem[]>({
    queryKey: ['grievances', isRestrictedView ? 'restricted' : 'mine'],
    queryFn: () =>
      api
        .get('/grievances', {
          params: { scope: isRestrictedView ? 'restricted' : 'mine' },
        })
        .then((r) => r.data.data ?? []),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post('/grievances', {
        title,
        caseType,
        severity,
        description,
        isAnonymous,
      }),
    onSuccess: () => {
      setShowNew(false);
      setTitle('');
      setDescription('');
      setIsAnonymous(false);
      qc.invalidateQueries({ queryKey: ['grievances'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Lock className="w-5 h-5 text-amber-500" />
              {isRestrictedView
                ? 'Restricted Grievance & Disciplinary Desk'
                : 'Confidential Grievance & Ethics Hotline'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isRestrictedView
                ? 'Protected by ethical walls. Only assigned investigation team members can open case details.'
                : 'Report workplace grievances or ethics concerns confidentially or anonymously.'}
            </p>
          </div>
          {!isRestrictedView && (
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Report Grievance
            </button>
          )}
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Submit Confidential Report</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={caseType}
                onChange={(e) => setCaseType(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="GRIEVANCE">Workplace Grievance</option>
                <option value="HARASSMENT">Harassment / Discrimination</option>
                <option value="MISCONDUCT">Misconduct</option>
                <option value="WHISTLEBLOW">Ethics / Whistleblowing</option>
              </select>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="LOW">Low Severity</option>
                <option value="MEDIUM">Medium Severity</option>
                <option value="HIGH">High Severity</option>
                <option value="CRITICAL">Critical</option>
              </select>
              <label className="inline-flex items-center gap-2 px-2">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                />
                Submit anonymously (do not store my ID)
              </label>
            </div>
            <input
              type="text"
              placeholder="Summary title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <textarea
              rows={4}
              placeholder="Describe the incident, dates, and context..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!title.trim() || !description.trim() || submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Submit Confidentially
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {cases.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-mono text-[10px] text-slate-500">
                  {c.caseNumber} · {c.caseType} · {c.severity}
                </div>
                <div className="font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  {c.title}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                {c.status}
              </span>
            </div>
          ))}
          {cases.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No grievance cases visible under your access scope.
            </div>
          )}
        </div>
      </div>
    </AppPageShell>
  );
};
