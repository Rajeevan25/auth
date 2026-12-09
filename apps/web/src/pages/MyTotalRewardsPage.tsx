import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { DollarSign } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface TotalRewards {
  id: string;
  year: number;
  currency: string;
  baseSalaryAnnual: string;
  allowancesAnnual: string;
  bonusActual: string;
  employerBenefitsValue: string;
  retirementContrib: string;
  notes?: string | null;
}

export const MyTotalRewardsPage: React.FC = () => {
  const { data: statements = [] } = useQuery<TotalRewards[]>({
    queryKey: ['my-total-rewards'],
    queryFn: () => api.get('/compensation/me/total-rewards').then((r) => r.data.data ?? []),
  });

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Total Rewards Statement
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Breakdown of your annual cash compensation, bonuses, and employer-paid benefits.
          </p>
        </div>

        {statements.map((st) => {
          const total =
            Number(st.baseSalaryAnnual) +
            Number(st.allowancesAnnual) +
            Number(st.bonusActual) +
            Number(st.employerBenefitsValue) +
            Number(st.retirementContrib);

          return (
            <div
              key={st.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 font-bold text-base">
                  <DollarSign className="w-5 h-5 text-emerald-600" />
                  {st.year} Total Rewards
                </div>
                <div className="text-lg font-bold text-emerald-600">
                  {st.currency} {total.toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[
                  { label: 'Annual Base Salary (Cash)', value: st.baseSalaryAnnual },
                  { label: 'Allowances (Cash)', value: st.allowancesAnnual },
                  { label: 'Performance Bonus', value: st.bonusActual },
                  { label: 'Employer Benefits (Non-Cash)', value: st.employerBenefitsValue },
                  { label: 'Retirement Contributions', value: st.retirementContrib },
                ].map((item) => (
                  <div key={item.label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-[11px] text-slate-500">{item.label}</div>
                    <div className="text-sm font-bold mt-1">
                      {st.currency} {Number(item.value).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
              {st.notes && <div className="text-[11px] text-slate-500">{st.notes}</div>}
            </div>
          );
        })}

        {statements.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
            No total rewards statement generated yet.
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
