import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Receipt, Send, Trash2, X } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorBanner } from '../components/common/ErrorBanner';
import {
  approveExpenseClaim,
  createExpenseClaim,
  getCostCenters,
  getExpenseCategories,
  getMyExpenseClaims,
  getPendingExpenseApprovals,
  rejectExpenseClaim,
  returnExpenseClaim,
  submitExpenseClaim,
} from '../lib/finance-expenses-api';

const formatLkr = (v: string | number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(
    Number(v),
  );

export const MyExpensesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTripRef = searchParams.get('tripReference') ?? '';
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'claims' | 'submit' | 'approvals'>(
    initialTripRef ? 'submit' : 'claims',
  );
  const queryClient = useQueryClient();

  const [purpose, setPurpose] = useState(searchParams.get('purpose') ?? '');
  const [tripReference, setTripReference] = useState(initialTripRef);
  const [costCenterId, setCostCenterId] = useState('');
  const [periodStart, setPeriodStart] = useState(
    searchParams.get('start') ?? new Date().toISOString().slice(0, 10),
  );
  const [periodEnd, setPeriodEnd] = useState(
    searchParams.get('end') ?? new Date().toISOString().slice(0, 10),
  );
  const [items, setItems] = useState([
    {
      categoryId: '',
      description: '',
      transactionDate: new Date().toISOString().slice(0, 10),
      amount: '',
      merchant: '',
      receiptUrl: '',
    },
  ]);

  const claimsQuery = useQuery({ queryKey: ['my-expense-claims'], queryFn: getMyExpenseClaims });
  const approvalsQuery = useQuery({
    queryKey: ['pending-expense-approvals'],
    queryFn: getPendingExpenseApprovals,
  });
  const categoriesQuery = useQuery({ queryKey: ['expense-categories'], queryFn: getExpenseCategories });
  const costCentersQuery = useQuery({ queryKey: ['cost-centers'], queryFn: getCostCenters });

  const createMutation = useMutation({
    mutationFn: createExpenseClaim,
    onSuccess: async (claim) => {
      await submitExpenseClaim(claim.id);
      queryClient.invalidateQueries({ queryKey: ['my-expense-claims'] });
      setPurpose('');
      setTripReference('');
      setItems([
        {
          categoryId: '',
          description: '',
          transactionDate: new Date().toISOString().slice(0, 10),
          amount: '',
          merchant: '',
          receiptUrl: '',
        },
      ]);
      setActiveTab('claims');
    },
  });

  const submitDraftMutation = useMutation({
    mutationFn: (id: string) => submitExpenseClaim(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-expense-claims'] }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveExpenseClaim(id, 'Approved'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pending-expense-approvals'] }),
  });

  const returnMutation = useMutation({
    mutationFn: (id: string) => returnExpenseClaim(id, 'Please attach/verify receipt'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pending-expense-approvals'] }),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => rejectExpenseClaim(id, 'Policy non-compliant'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pending-expense-approvals'] }),
  });

  const totalDraft = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  const myClaims = claimsQuery.data ?? [];
  const pendingApprovals = approvalsQuery.data ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />

      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-6 h-6 text-indigo-500" />
                My Expenses
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Submit business expense claims, track reimbursement status, and review team claims.
              </p>
            </div>

            <div className="flex gap-2">
              <TabButton active={activeTab === 'claims'} onClick={() => setActiveTab('claims')}>
                My Claims ({myClaims.length})
              </TabButton>
              <TabButton active={activeTab === 'submit'} onClick={() => setActiveTab('submit')}>
                Submit Expense
              </TabButton>
              <TabButton active={activeTab === 'approvals'} onClick={() => setActiveTab('approvals')}>
                Pending Approvals ({pendingApprovals.length})
              </TabButton>
            </div>
          </div>

          {createMutation.isError && (
            <ErrorBanner message="Failed to submit expense claim. Check all required fields." />
          )}

          {activeTab === 'claims' && (
            <div className="space-y-4">
              {claimsQuery.isLoading ? (
                <LoadingSpinner />
              ) : myClaims.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
                  No expense claims submitted yet.
                </div>
              ) : (
                myClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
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
                      </div>

                      <div className="text-right">
                        <div className="text-base font-bold text-slate-900 dark:text-white">
                          {formatLkr(claim.totalAmount)}
                        </div>
                        {claim.paymentReference && (
                          <div className="text-xs text-emerald-600 dark:text-emerald-400">
                            Paid Ref: {claim.paymentReference}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-1">
                      {claim.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300"
                        >
                          <span>
                            {item.category.name} — {item.description}
                          </span>
                          <span className="font-medium">{formatLkr(item.amount)}</span>
                        </div>
                      ))}
                    </div>

                    {(claim.status === 'DRAFT' || claim.status === 'RETURNED_FOR_CORRECTION') && (
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => submitDraftMutation.mutate(claim.id)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" /> Submit for Approval
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'submit' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({
                  costCenterId: costCenterId || undefined,
                  tripReference: tripReference || undefined,
                  purpose,
                  expensePeriodStart: periodStart,
                  expensePeriodEnd: periodEnd,
                  items: items.map((it) => ({
                    categoryId: it.categoryId,
                    description: it.description,
                    transactionDate: it.transactionDate,
                    amount: Number(it.amount),
                    merchant: it.merchant || undefined,
                    receiptUrl: it.receiptUrl || undefined,
                  })),
                });
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Claim Purpose *
                  </label>
                  <input
                    required
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g., Jaffna to Colombo Client Meeting"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Cost Centre
                  </label>
                  <select
                    value={costCenterId}
                    onChange={(e) => setCostCenterId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value="">Default Department Cost Centre</option>
                    {costCentersQuery.data?.map((cc) => (
                      <option key={cc.id} value={cc.id}>
                        {cc.code} — {cc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Period Start *
                  </label>
                  <input
                    type="date"
                    required
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Period End *
                  </label>
                  <input
                    type="date"
                    required
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Expense Line Items
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          categoryId: '',
                          description: '',
                          transactionDate: periodStart,
                          amount: '',
                          merchant: '',
                          receiptUrl: '',
                        },
                      ])
                    }
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Item
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <select
                      required
                      value={item.categoryId}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, categoryId: e.target.value } : r)),
                        )
                      }
                      className="md:col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">Select Category *</option>
                      {categoriesQuery.data?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <input
                      required
                      placeholder="Description *"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)),
                        )
                      }
                      className="md:col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />

                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="Amount (LKR) *"
                      value={item.amount}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)),
                        )
                      }
                      className="md:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />

                    <input
                      placeholder="Receipt Ref / URL"
                      value={item.receiptUrl}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, receiptUrl: e.target.value } : r)),
                        )
                      }
                      className="md:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />

                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="md:col-span-1 flex items-center justify-center text-slate-400 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Total Claim: {formatLkr(totalDraft)}
                </div>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Create &amp; Submit Claim
                </button>
              </div>
            </form>
          )}

          {activeTab === 'approvals' && (
            <div className="space-y-3">
              {pendingApprovals.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
                  No expense claims waiting for your approval.
                </div>
              ) : (
                pendingApprovals.map((claim) => (
                  <div
                    key={claim.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {claim.claimNumber} • {claim.status}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {claim.purpose}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {claim.items.length} item(s) • Total: <strong>{formatLkr(claim.totalAmount)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(claim.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => returnMutation.mutate(claim.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      >
                        Return
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectMutation.mutate(claim.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
      active
        ? 'bg-indigo-600 text-white'
        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
    }`}
  >
    {children}
  </button>
);
