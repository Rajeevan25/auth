import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

export const MyBenefitsPage: React.FC = () => {
  const qc = useQueryClient();

  const { data: plans = [] } = useQuery<
    Array<{ id: string; name: string; category: string; employerContribution: string; employeeContribution: string }>
  >({
    queryKey: ['benefit-plans'],
    queryFn: () => api.get('/benefits/plans').then((r) => r.data.data ?? []),
  });

  const { data: enrolments = [] } = useQuery<
    Array<{ id: string; status: string; effectiveFrom: string; plan: { id: string; name: string } }>
  >({
    queryKey: ['my-benefit-enrolments'],
    queryFn: () => api.get('/benefits/enrolments').then((r) => r.data.data ?? []),
  });

  const enrolMutation = useMutation({
    mutationFn: (planId: string) => api.post('/benefits/enrol', { planId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-benefit-enrolments'] }),
  });

  const enrolledPlanIds = new Set(enrolments.map((e) => e.plan.id));

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Benefits
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            View active welfare schemes and enrol in eligible benefit plans.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((p) => {
            const isEnrolled = enrolledPlanIds.has(p.id);
            return (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
              >
                <div className="flex items-center gap-2">
                  <HeartHandshake className="w-4 h-4 text-brand-500" />
                  <span className="font-bold text-sm">{p.name}</span>
                </div>
                <div className="text-slate-500">
                  {p.category} · Employer pays {p.employerContribution} · Your share {p.employeeContribution}
                </div>
                {isEnrolled ? (
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                    Enrolled
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => enrolMutation.mutate(p.id)}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                  >
                    Enrol
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppPageShell>
  );
};
