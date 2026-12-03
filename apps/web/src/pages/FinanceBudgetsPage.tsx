import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, PieChart, Unlock } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { getBudgets, getCostCenters, toggleFreezeBudget } from '../lib/finance-expenses-api';

const formatLkr = (v: number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(
    v,
  );

export const FinanceBudgetsPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const queryClient = useQueryClient();

  const budgetsQuery = useQuery({ queryKey: ['finance-budgets'], queryFn: () => getBudgets() });
  const costCentersQuery = useQuery({ queryKey: ['cost-centers'], queryFn: getCostCenters });

  const freezeMutation = useMutation({
    mutationFn: ({ id, freeze }: { id: string; freeze: boolean }) => toggleFreezeBudget(id, freeze),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-budgets'] }),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-6 h-6 text-indigo-500" />
              Budget &amp; Cost Centre Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track Approved, Actual (posted), Committed (reserved POs), and Available budget balances.
            </p>
          </div>

          {budgetsQuery.isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {budgetsQuery.data?.map((b) => {
                const actualPct = b.approvedAmount > 0 ? (b.actualAmount / b.approvedAmount) * 100 : 0;
                const committedPct =
                  b.approvedAmount > 0 ? (b.committedAmount / b.approvedAmount) * 100 : 0;
                const isFrozen = b.status === 'FROZEN';

                return (
                  <div
                    key={b.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                          {b.code} • FY {b.fiscalYear}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {b.name}
                        </h3>
                        {b.costCenter && (
                          <p className="text-xs text-slate-500">
                            Cost Centre: {b.costCenter.code} ({b.costCenter.name})
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => freezeMutation.mutate({ id: b.id, freeze: !isFrozen })}
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                      >
                        {isFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {isFrozen ? 'Unfreeze' : 'Freeze'}
                      </button>
                    </div>

                    <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                      <div
                        style={{ width: `${Math.min(100, actualPct)}%` }}
                        className="bg-indigo-600 h-full"
                        title="Actual"
                      />
                      <div
                        style={{ width: `${Math.min(100 - actualPct, committedPct)}%` }}
                        className="bg-amber-400 h-full"
                        title="Committed"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-slate-500 block">Approved</span>
                        <strong className="text-slate-900 dark:text-white">{formatLkr(b.approvedAmount)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Actual</span>
                        <strong className="text-indigo-600 dark:text-indigo-400">{formatLkr(b.actualAmount)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Committed</span>
                        <strong className="text-amber-600 dark:text-amber-400">{formatLkr(b.committedAmount)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Available</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">{formatLkr(b.availableAmount)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Active Cost Centres
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {costCentersQuery.data?.map((cc) => (
                <div
                  key={cc.id}
                  className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-xs"
                >
                  <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {cc.code}
                  </div>
                  <div className="font-medium text-slate-900 dark:text-white">{cc.name}</div>
                  {cc.branchLocation && (
                    <div className="text-slate-500 mt-0.5">{cc.branchLocation}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
