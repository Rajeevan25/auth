import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import {
  createRecruitmentExpense,
  getRecruitmentAnalytics,
  getRecruitmentExpenses,
  type RecruitmentExpenseCategory,
} from '../../lib/recruitment-api';

interface Props {
  canManageExpenses: boolean;
}

export const RecruitmentAnalyticsTab: React.FC<Props> = ({
  canManageExpenses,
}) => {
  const queryClient = useQueryClient();
  const [expenseModal, setExpenseModal] = useState(false);
  const [form, setForm] = useState({
    category: 'JOB_BOARD' as RecruitmentExpenseCategory,
    description: '',
    amount: '',
    currency: 'LKR',
    incurredAt: new Date().toISOString().slice(0, 10),
  });

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['recruitment-analytics'],
    queryFn: async () => (await getRecruitmentAnalytics()).data.analytics,
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ['recruitment-expenses'],
    queryFn: async () => (await getRecruitmentExpenses()).data.expenses,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createRecruitmentExpense({
        category: form.category,
        description: form.description.trim(),
        amount: Number(form.amount),
        currency: form.currency,
        incurredAt: form.incurredAt,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-analytics'] });
      setExpenseModal(false);
    },
  });

  if (isLoading || !analytics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Loading recruitment analytics...
      </div>
    );
  }

  const { kpis } = analytics;
  const kpiCards = [
    { label: 'Open Vacancies', value: kpis.openVacancies },
    { label: 'Applications Received', value: kpis.applicationsReceived },
    { label: 'Shortlisted', value: kpis.shortlistedCount },
    { label: 'Interviews Scheduled / Done', value: `${kpis.interviewsScheduled} / ${kpis.interviewsCompleted}` },
    { label: 'Offers Issued / Accepted', value: `${kpis.offersIssued} / ${kpis.offersAccepted}` },
    { label: 'Offer Acceptance Rate', value: `${kpis.offerAcceptanceRate}%` },
    { label: 'Hiring Rate', value: `${kpis.hiringRate}%` },
    { label: 'Avg Time to Hire (Apply → Accept)', value: `${kpis.avgTimeToHireDays} d` },
    { label: 'Avg Time to Fill (Publish → Accept)', value: `${kpis.avgTimeToFillDays} d` },
    { label: 'Cost Per Hire', value: `LKR ${kpis.costPerHire.toLocaleString()}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {c.label}
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Source Effectiveness
          </h3>
          <table className="min-w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2 text-left">Source</th>
                <th className="py-2 text-right">Apps</th>
                <th className="py-2 text-right">Shortlisted</th>
                <th className="py-2 text-right">Hired</th>
                <th className="py-2 text-right">Conv %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {analytics.sourceEffectiveness.map((s) => (
                <tr key={s.source}>
                  <td className="py-2 font-medium text-slate-800 dark:text-slate-200">
                    {s.source.replace('_', ' ')}
                  </td>
                  <td className="py-2 text-right">{s.applications}</td>
                  <td className="py-2 text-right">{s.shortlisted}</td>
                  <td className="py-2 text-right">{s.hired}</td>
                  <td className="py-2 text-right font-semibold text-emerald-600">
                    {s.hireConversionPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Department Hiring Plan vs Actual
          </h3>
          <table className="min-w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2 text-left">Department</th>
                <th className="py-2 text-right">Approved</th>
                <th className="py-2 text-right">Filled</th>
                <th className="py-2 text-right">Open Vacancies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {analytics.departmentReport.map((d) => (
                <tr key={d.departmentId}>
                  <td className="py-2 font-medium text-slate-800 dark:text-slate-200">
                    {d.departmentName}
                  </td>
                  <td className="py-2 text-right">{d.approvedHeadcount}</td>
                  <td className="py-2 text-right">{d.filledHeadcount}</td>
                  <td className="py-2 text-right">{d.openVacancies}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recruitment Expenses Ledger (Total: LKR {kpis.totalRecruitmentCost.toLocaleString()})
            </h3>
            <p className="text-xs text-slate-500">
              Feeds directly into Cost Per Hire analytics.
            </p>
          </div>
          {canManageExpenses && (
            <button
              type="button"
              onClick={() => {
                setForm({
                  category: 'JOB_BOARD',
                  description: '',
                  amount: '',
                  currency: 'LKR',
                  incurredAt: new Date().toISOString().slice(0, 10),
                });
                setExpenseModal(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Expense
            </button>
          )}
        </div>

        {expenses.length === 0 ? (
          <p className="text-xs text-slate-500">No recruitment expenses recorded yet.</p>
        ) : (
          <table className="min-w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-2 text-left">Code</th>
                <th className="py-2 text-left">Category</th>
                <th className="py-2 text-left">Description</th>
                <th className="py-2 text-left">Date</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="py-2 font-mono text-indigo-600 dark:text-indigo-400">
                    {e.expenseCode}
                  </td>
                  <td className="py-2">{e.category.replace('_', ' ')}</td>
                  <td className="py-2 text-slate-700 dark:text-slate-300">
                    {e.description}
                  </td>
                  <td className="py-2 text-slate-500">
                    {new Date(e.incurredAt).toLocaleDateString()}
                  </td>
                  <td className="py-2 text-right font-semibold">
                    {e.currency} {Number(e.amount).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {expenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Record Recruitment Expense
              </h3>
              <button
                type="button"
                onClick={() => setExpenseModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as RecruitmentExpenseCategory,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="JOB_BOARD">Job Board</option>
                  <option value="AGENCY_FEE">Agency Fee</option>
                  <option value="ASSESSMENT">Assessment Tool</option>
                  <option value="BACKGROUND_CHECK">Background Check</option>
                  <option value="REFERRAL_BONUS">Referral Bonus</option>
                  <option value="ADVERTISING">Advertising</option>
                  <option value="TRAVEL">Candidate Travel</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Description *
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Amount ({form.currency}) *
                  </label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Date *
                  </label>
                  <input
                    type="date"
                    value={form.incurredAt}
                    onChange={(e) =>
                      setForm({ ...form, incurredAt: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExpenseModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  createMutation.isPending ||
                  !form.description.trim() ||
                  !form.amount
                }
                onClick={() => createMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Expense
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
