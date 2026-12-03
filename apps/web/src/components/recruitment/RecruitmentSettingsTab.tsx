import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import {
  getApprovalConfig,
  updateApprovalConfig,
  type ApprovalStepConfig,
} from '../../lib/recruitment-api';

interface Props {
  canConfigure: boolean;
}

export const RecruitmentSettingsTab: React.FC<Props> = ({ canConfigure }) => {
  const queryClient = useQueryClient();
  const [steps, setSteps] = useState<ApprovalStepConfig[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  const { data } = useQuery({
    queryKey: ['recruitment-approval-config'],
    queryFn: async () => (await getApprovalConfig()).data.steps,
  });

  useEffect(() => {
    if (data) setSteps(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () => updateApprovalConfig(steps),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-approval-config'] });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    },
  });

  return (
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
  );
};
