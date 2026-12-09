import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, DollarSign, Plus, X } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Cycle {
  id: string;
  code: string;
  title: string;
  cycleYear: number;
  currency: string;
  totalBudget: string;
  status: string;
  budgetPools: Array<{
    id: string;
    departmentName: string;
    allocatedBudget: string;
    proposedAmount: string;
  }>;
  meritRules: Array<{
    id: string;
    performanceLabel: string;
    minPercent: string;
    maxPercent: string;
  }>;
}

interface Proposal {
  id: string;
  employeeId: string;
  departmentName?: string | null;
  currentSalary: string;
  performanceRating?: string | null;
  proposedIncreasePct: string;
  proposedNewSalary: string;
  proposedBonus: string;
  status: string;
  employee?: { name: string; email: string } | null;
}

export const CompensationPlanningPage: React.FC = () => {
  const qc = useQueryClient();
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [showNew, setShowNew] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [totalBudget, setTotalBudget] = useState('10000000');

  const { data: cycles = [] } = useQuery<Cycle[]>({
    queryKey: ['comp-cycles'],
    queryFn: () => api.get('/compensation/cycles').then((r) => r.data.data ?? []),
  });

  const activeCycleId = selectedCycleId || cycles[0]?.id || '';

  const { data: worksheet } = useQuery<{ cycle: Cycle; proposals: Proposal[] }>({
    queryKey: ['comp-worksheet', activeCycleId],
    queryFn: () =>
      api.get(`/compensation/cycles/${activeCycleId}/worksheet`).then((r) => r.data.data),
    enabled: Boolean(activeCycleId),
  });

  const createCycleMutation = useMutation({
    mutationFn: () =>
      api.post('/compensation/cycles', {
        code,
        title,
        cycleYear: new Date().getFullYear() + 1,
        totalBudget: Number(totalBudget),
        effectiveDate: `${new Date().getFullYear() + 1}-01-01`,
      }),
    onSuccess: (res) => {
      setShowNew(false);
      setCode('');
      setTitle('');
      setSelectedCycleId(res.data.data.id);
      qc.invalidateQueries({ queryKey: ['comp-cycles'] });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/compensation/proposals/${id}/review`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comp-worksheet', activeCycleId] }),
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Compensation Planning
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage annual salary review cycles, department budget pools, merit matrices, and proposals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> New Compensation Cycle
          </button>
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Create Compensation Cycle</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Code (e.g. COMP-2027)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Title (e.g. 2027 Annual Merit Cycle)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="number"
                placeholder="Total Budget"
                value={totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!code.trim() || !title.trim() || createCycleMutation.isPending}
                onClick={() => createCycleMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Create Cycle
              </button>
            </div>
          </div>
        )}

        {cycles.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {cycles.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCycleId(c.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  activeCycleId === c.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                {c.title} ({c.currency} {Number(c.totalBudget).toLocaleString()})
              </button>
            ))}
          </div>
        )}

        {worksheet && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {worksheet.cycle.meritRules.map((mr) => (
                <div
                  key={mr.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                >
                  <div className="text-[11px] text-slate-500">{mr.performanceLabel}</div>
                  <div className="text-base font-bold mt-1">
                    {mr.minPercent}% – {mr.maxPercent}%
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                  <tr>
                    <th className="p-3">Employee</th>
                    <th className="p-3">Current</th>
                    <th className="p-3">Increase</th>
                    <th className="p-3">Proposed New</th>
                    <th className="p-3">Bonus</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {worksheet.proposals.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-semibold">{p.employee?.name ?? p.employeeId}</td>
                      <td className="p-3">{Number(p.currentSalary).toLocaleString()}</td>
                      <td className="p-3">{p.proposedIncreasePct}%</td>
                      <td className="p-3 font-bold">{Number(p.proposedNewSalary).toLocaleString()}</td>
                      <td className="p-3">{Number(p.proposedBonus).toLocaleString()}</td>
                      <td className="p-3">{p.status}</td>
                      <td className="p-3 flex gap-1.5">
                        {p.status !== 'APPROVED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => reviewMutation.mutate({ id: p.id, status: 'APPROVED' })}
                              className="p-1 rounded bg-emerald-600 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewMutation.mutate({ id: p.id, status: 'REJECTED' })}
                              className="p-1 rounded bg-rose-600 text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {worksheet.proposals.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        No compensation proposals in this cycle yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
