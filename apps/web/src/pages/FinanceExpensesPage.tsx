import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, DollarSign, Receipt } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  approveExpenseClaim,
  getFinanceExpenseQueue,
  markExpensePaid,
} from '../lib/finance-expenses-api';

const formatLkr = (v: string | number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(
    Number(v),
  );

export const FinanceExpensesPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [payRefMap, setPayRefMap] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const queueQuery = useQuery({
    queryKey: ['finance-expense-queue'],
    queryFn: getFinanceExpenseQueue,
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveExpenseClaim(id, 'Finance approved'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-expense-queue'] }),
  });

  const payMutation = useMutation({
    mutationFn: ({ id, ref }: { id: string; ref: string }) => markExpensePaid(id, ref),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-expense-queue'] }),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-6 h-6 text-indigo-500" />
              Finance Expense Queue &amp; Reimbursements
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Final finance review, payment execution, and automatic General Ledger + Budget posting.
            </p>
          </div>

          {queueQuery.isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="space-y-3">
              {queueQuery.data?.map((claim) => (
                <div
                  key={claim.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {claim.claimNumber}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {claim.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {claim.purpose}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Total: <strong>{formatLkr(claim.totalAmount)}</strong> • {claim.items.length} item(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {claim.status === 'FINANCE_REVIEW' && (
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(claim.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Finance Approve
                      </button>
                    )}

                    {(claim.status === 'APPROVED' || claim.status === 'PAYMENT_PROCESSING') && (
                      <>
                        <input
                          placeholder="Payment Ref (e.g. EFT-1001)"
                          value={payRefMap[claim.id] ?? ''}
                          onChange={(e) =>
                            setPayRefMap((prev) => ({ ...prev, [claim.id]: e.target.value }))
                          }
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          disabled={!(payRefMap[claim.id] ?? '').trim()}
                          onClick={() =>
                            payMutation.mutate({ id: claim.id, ref: payRefMap[claim.id].trim() })
                          }
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-1"
                        >
                          <DollarSign className="w-3.5 h-3.5" /> Mark Paid &amp; Post GL
                        </button>
                      </>
                    )}

                    {claim.status === 'PAID' && (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Paid ({claim.paymentReference})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
