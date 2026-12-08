import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

export const LifecycleReportsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, isLoading } = useQuery<any>({
    queryKey: ['lifecycle-reports-summary'],
    queryFn: () => api.get('/lifecycle/reports/summary').then((r) => r.data.data),
  });

  const cards = data
    ? [
        { label: 'Onboarding Cases', value: `${data.onboarding.completed}/${data.onboarding.total} completed` },
        { label: 'Probation', value: `${data.probation.active} active · ${data.probation.confirmed} confirmed` },
        { label: 'Mobility', value: `${data.mobility.promotions} promotions · ${data.mobility.transfers} transfers` },
        { label: 'Offboarding', value: `${data.offboarding.exitCases} exit cases · LKR ${data.offboarding.totalSettlementNet} settled` },
        { label: 'Assets', value: `${data.assets.assigned}/${data.assets.total} assigned` },
        { label: 'Loans', value: `${data.loans.activeAccounts} active · LKR ${data.loans.totalOutstanding} outstanding` },
        { label: 'Benefits', value: `${data.benefits.activeEnrolments} active enrolments` },
        { label: 'Shift Rostering', value: `${data.rostering.publishedRosters} published rosters` },
      ]
    : [];

  return (
    <AppPageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            HR Reports & Lifecycle Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Cross-module metrics across onboarding, probation, mobility, offboarding, assets, loans, benefits, and rostering.
          </p>
        </div>

        {isLoading ? (
          <div className="text-sm text-slate-500">Loading analytics...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((c) => (
              <div
                key={c.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <div className="text-xs text-slate-500">{c.label}</div>
                <div className="text-base font-bold text-slate-900 dark:text-white mt-2">
                  {c.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
