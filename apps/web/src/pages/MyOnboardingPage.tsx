import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { completeOnboardingTask, getMyOnboarding, OnboardingCaseItem } from '../lib/onboarding-api';

export const MyOnboardingPage: React.FC = () => {
  const qc = useQueryClient();

  const { data: myCase, isLoading } = useQuery<OnboardingCaseItem | null>({
    queryKey: ['my-onboarding'],
    queryFn: () => getMyOnboarding().then((r) => r.data.data),
  });

  const completeMutation = useMutation({
    mutationFn: (taskId: string) => completeOnboardingTask(taskId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-onboarding'] }),
  });

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Onboarding
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track your Day 1, Week 1, and Day 30/60/90 onboarding checklist.
          </p>
        </div>

        {isLoading ? (
          <div className="text-sm text-slate-500">Loading onboarding...</div>
        ) : !myCase ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
            <ClipboardCheck className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            No active onboarding checklist assigned to your account.
          </div>
        ) : (
          <div className="space-y-3">
            {myCase.tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                  <div className="text-slate-500">
                    {t.phase} · Due {t.dueDate.slice(0, 10)} · {t.status}
                  </div>
                </div>
                {t.status !== 'COMPLETED' && t.ownerRole === 'EMPLOYEE' && (
                  <button
                    type="button"
                    onClick={() => completeMutation.mutate(t.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Done
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
