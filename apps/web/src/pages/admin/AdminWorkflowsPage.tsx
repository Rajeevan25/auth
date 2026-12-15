import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitMerge, Play, Plus, Trash2, UserCheck } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  createDelegation,
  createWorkflow,
  deleteDelegation,
  deleteWorkflow,
  getOrgChart,
  listDelegations,
  listWorkflows,
  simulateWorkflow,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type WorkflowSection = 'workflows' | 'delegation';

export const AdminWorkflowsPage: React.FC<{ section: WorkflowSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();

  const workflowsQuery = useQuery({
    queryKey: ['admin-workflows'],
    queryFn: () => listWorkflows().then((r) => r.data.workflows),
    enabled: section === 'workflows',
  });

  const [wfForm, setWfForm] = useState({
    module: 'EXPENSE',
    name: '',
    description: '',
    roleCode: 'FINANCE_MANAGER',
    minAmount: 0,
  });
  const createWfMutation = useMutation({
    mutationFn: () =>
      createWorkflow({
        module: wfForm.module,
        name: wfForm.name,
        description: wfForm.description,
        levels: [
          { levelOrder: 1, approverType: 'MANAGER' },
          {
            levelOrder: 2,
            approverType: 'ROLE',
            approverRoleCode: wfForm.roleCode,
            minAmount: wfForm.minAmount > 0 ? wfForm.minAmount : undefined,
          },
        ],
      }),
    onSuccess: () => {
      setWfForm({
        module: 'EXPENSE',
        name: '',
        description: '',
        roleCode: 'FINANCE_MANAGER',
        minAmount: 0,
      });
      qc.invalidateQueries({ queryKey: ['admin-workflows'] });
    },
  });
  const deleteWfMutation = useMutation({
    mutationFn: (id: string) => deleteWorkflow(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-workflows'] }),
  });

  const [simAmount, setSimAmount] = useState(5000);
  const [simResult, setSimResult] = useState<{
    workflowName: string;
    steps: Array<{ levelOrder: number; approverType: string; resolvedTarget: string }>;
  } | null>(null);
  const simMutation = useMutation({
    mutationFn: (id: string) => simulateWorkflow(id, { amount: simAmount }),
    onSuccess: (res) => setSimResult(res.data.simulation),
  });

  // Delegations
  const delegationsQuery = useQuery({
    queryKey: ['admin-delegations'],
    queryFn: () => listDelegations().then((r) => r.data.delegations),
    enabled: section === 'delegation',
  });
  const usersQuery = useQuery({
    queryKey: ['admin-org-chart'],
    queryFn: () => getOrgChart().then((r) => r.data.nodes),
    enabled: section === 'delegation',
  });
  const [delForm, setDelForm] = useState({
    delegatorId: '',
    delegateId: '',
    module: 'ALL',
    startDate: '',
    endDate: '',
    reason: '',
  });
  const createDelMutation = useMutation({
    mutationFn: () => createDelegation(delForm),
    onSuccess: () => {
      setDelForm({
        delegatorId: '',
        delegateId: '',
        module: 'ALL',
        startDate: '',
        endDate: '',
        reason: '',
      });
      qc.invalidateQueries({ queryKey: ['admin-delegations'] });
    },
  });
  const deleteDelMutation = useMutation({
    mutationFn: (id: string) => deleteDelegation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-delegations'] }),
  });

  const userName = (id: string) =>
    usersQuery.data?.find((u) => u.id === id)?.name ?? id;

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {section === 'workflows' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <GitMerge className="w-6 h-6 text-indigo-500" />
                Approval Workflows & Dry-Run Simulator
              </h1>
              <p className="text-sm text-slate-500">
                Define multi-level approval chains and simulate routing before publishing.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createWfMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3"
            >
              <select
                value={wfForm.module}
                onChange={(e) => setWfForm((p) => ({ ...p, module: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="EXPENSE">EXPENSE</option>
                <option value="LEAVE">LEAVE</option>
                <option value="RECRUITMENT">RECRUITMENT</option>
                <option value="PAYROLL">PAYROLL</option>
              </select>
              <input
                required
                placeholder="Workflow Name"
                value={wfForm.name}
                onChange={(e) => setWfForm((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="L2 Role (e.g. FINANCE_MANAGER)"
                value={wfForm.roleCode}
                onChange={(e) => setWfForm((p) => ({ ...p, roleCode: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                type="number"
                min={0}
                placeholder="L2 Min Amount"
                value={wfForm.minAmount}
                onChange={(e) =>
                  setWfForm((p) => ({ ...p, minAmount: Number(e.target.value) }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Create Workflow
              </button>
            </form>

            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold">Dry-Run Test Amount:</span>
              <input
                type="number"
                value={simAmount}
                onChange={(e) => setSimAmount(Number(e.target.value))}
                className="w-36 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              {simResult && (
                <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  {simResult.workflowName}:{' '}
                  {simResult.steps
                    .map((s) => `L${s.levelOrder} (${s.resolvedTarget})`)
                    .join(' → ')}
                </div>
              )}
            </div>

            {workflowsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="space-y-3">
                {(workflowsQuery.data ?? []).map((wf) => (
                  <div
                    key={wf.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600">
                          {wf.module}
                        </span>
                        <h3 className="font-semibold text-sm">{wf.name}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {wf.levels
                          .map(
                            (l) =>
                              `L${l.levelOrder}: ${l.approverType}${
                                l.approverRoleCode ? ` (${l.approverRoleCode})` : ''
                              }`,
                          )
                          .join(' → ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => simMutation.mutate(wf.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Simulate
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWfMutation.mutate(wf.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                {(workflowsQuery.data ?? []).length === 0 && (
                  <p className="text-xs text-slate-500">No workflows created yet.</p>
                )}
              </div>
            )}
          </>
        )}

        {section === 'delegation' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <UserCheck className="w-6 h-6 text-indigo-500" />
                Approval Delegation (Out-of-Office)
              </h1>
              <p className="text-sm text-slate-500">
                Temporarily route approvals to a backup approver during leave or travel.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createDelMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <select
                required
                value={delForm.delegatorId}
                onChange={(e) =>
                  setDelForm((p) => ({ ...p, delegatorId: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select Delegator...</option>
                {(usersQuery.data ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={delForm.delegateId}
                onChange={(e) =>
                  setDelForm((p) => ({ ...p, delegateId: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select Backup Delegate...</option>
                {(usersQuery.data ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <select
                value={delForm.module}
                onChange={(e) => setDelForm((p) => ({ ...p, module: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="ALL">ALL MODULES</option>
                <option value="LEAVE">LEAVE</option>
                <option value="EXPENSE">EXPENSE</option>
              </select>
              <input
                required
                type="date"
                value={delForm.startDate}
                onChange={(e) =>
                  setDelForm((p) => ({ ...p, startDate: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                type="date"
                value={delForm.endDate}
                onChange={(e) => setDelForm((p) => ({ ...p, endDate: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Create Delegation
              </button>
            </form>

            {delegationsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(delegationsQuery.data ?? []).map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {userName(d.delegatorId)} → {userName(d.delegateId)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {d.module} • {new Date(d.startDate).toLocaleDateString()} to{' '}
                        {new Date(d.endDate).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteDelMutation.mutate(d.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {(delegationsQuery.data ?? []).length === 0 && (
                  <p className="p-6 text-xs text-slate-500">No active delegations.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
