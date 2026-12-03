import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, ShieldAlert } from 'lucide-react';
import {
  getApprovalConfig,
  getRetentionConfig,
  runRetentionAnonymization,
  updateApprovalConfig,
  updateRetentionConfig,
  type ApprovalStepConfig,
  type RetentionConfigItem,
} from '../../lib/recruitment-api';

interface Props {
  canConfigure: boolean;
}

export const RecruitmentSettingsTab: React.FC<Props> = ({ canConfigure }) => {
  const queryClient = useQueryClient();
  const [steps, setSteps] = useState<ApprovalStepConfig[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);
  const [retention, setRetention] = useState<RetentionConfigItem>({
    name: 'DEFAULT',
    rejectedRetentionDays: 365,
    withdrawnRetentionDays: 180,
    autoAnonymizeEnabled: false,
  });
  const [anonymizeResult, setAnonymizeResult] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['recruitment-approval-config'],
    queryFn: async () => (await getApprovalConfig()).data.steps,
  });

  const { data: retentionData } = useQuery({
    queryKey: ['recruitment-retention-config'],
    queryFn: async () => (await getRetentionConfig()).data.config,
  });

  useEffect(() => {
    if (data) setSteps(data);
  }, [data]);

  useEffect(() => {
    if (retentionData) setRetention(retentionData);
  }, [retentionData]);

  const retentionMutation = useMutation({
    mutationFn: () => updateRetentionConfig(retention),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-retention-config'] });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    },
  });

  const anonymizeMutation = useMutation({
    mutationFn: () => runRetentionAnonymization(),
    onSuccess: (res) => {
      setAnonymizeResult(`Anonymized ${res.data.anonymizedCount} expired candidate record(s).`);
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => updateApprovalConfig(steps),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-approval-config'] });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    },
  });

  return (
    <div className="space-y-6">
    <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
        Requisition Approval Workflow
      </h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Configure which approval steps are required before a Hiring Requisition is approved.
      </p>

      <div className="mt-4 space-y-2">
        {steps.map((step, idx) => (
          <div
            key={step.stepRole}
            className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-800"
          >
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                {idx + 1}. {step.label}
              </div>
              <div className="font-mono text-xs text-slate-500">{step.stepRole}</div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                disabled={!canConfigure}
                checked={step.required}
                onChange={(e) => {
                  const next = [...steps];
                  next[idx] = { ...step, required: e.target.checked };
                  setSteps(next);
                }}
              />
              Required
            </label>
          </div>
        ))}
      </div>

      {canConfigure && (
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={saveMutation.isPending || steps.every((s) => !s.required)}
            onClick={() => saveMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Workflow'}
          </button>
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Workflow saved.
            </span>
          )}
        </div>
      )}
    </div>

    <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-amber-600" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Candidate Data Retention & Anonymization
        </h3>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Configure retention periods for rejected and withdrawn candidates while preserving anonymized analytics.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Rejected Candidate Retention (days)
          </label>
          <input
            type="number"
            min={30}
            disabled={!canConfigure}
            value={retention.rejectedRetentionDays}
            onChange={(e) =>
              setRetention({ ...retention, rejectedRetentionDays: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Withdrawn Candidate Retention (days)
          </label>
          <input
            type="number"
            min={30}
            disabled={!canConfigure}
            value={retention.withdrawnRetentionDays}
            onChange={(e) =>
              setRetention({ ...retention, withdrawnRetentionDays: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      {canConfigure && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={retentionMutation.isPending}
            onClick={() => retentionMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Save className="h-4 w-4" />
            Save Retention Policy
          </button>
          <button
            type="button"
            disabled={anonymizeMutation.isPending}
            onClick={() => anonymizeMutation.mutate()}
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          >
            {anonymizeMutation.isPending ? 'Running...' : 'Run Anonymization Now'}
          </button>
          {anonymizeResult && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {anonymizeResult}
            </span>
          )}
        </div>
      )}
    </div>
    </div>
  );
};
