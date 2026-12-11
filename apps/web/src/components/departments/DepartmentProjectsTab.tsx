import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, FolderKanban, UserCog, X } from 'lucide-react';
import {
  assignDepartmentProjectManager,
  getDepartmentProjects,
} from '../../lib/departments-api';
import { getUsers } from '../../lib/hrm-api';
import type { DepartmentProjectItem } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import {
  formatMoney,
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
  PROJECT_STATUS_STYLE,
} from './department-ui.utils';

interface DepartmentProjectsTabProps {
  departmentId: string;
  canAssignManager: boolean;
}

export const DepartmentProjectsTab: React.FC<DepartmentProjectsTabProps> = ({
  departmentId,
  canAssignManager,
}) => {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'OWNING' | 'PARTICIPATING'>('ALL');
  const [pmTarget, setPmTarget] = useState<DepartmentProjectItem | null>(null);
  const [selectedPmId, setSelectedPmId] = useState('');

  const projectsQuery = useQuery({
    queryKey: ['department-projects', departmentId],
    queryFn: () => getDepartmentProjects(departmentId).then((r) => r.data),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
    enabled: Boolean(pmTarget),
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      assignDepartmentProjectManager(departmentId, pmTarget!.id, selectedPmId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['department-projects', departmentId] });
      qc.invalidateQueries({ queryKey: ['department-report', departmentId] });
      setPmTarget(null);
    },
  });

  if (projectsQuery.isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const data = projectsQuery.data;
  const currency = data?.budgetSummary.budgetCurrency ?? 'LKR';
  const projects = (data?.projects ?? []).filter((p) =>
    filter === 'ALL' ? true : p.relationship === filter,
  );

  return (
    <div className="space-y-5">
      {/* Budget Summary Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Department Budget</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {formatMoney(data.budgetSummary.departmentBudget, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Allocated (Owned Projects)</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {formatMoney(data.budgetSummary.allocatedToOwnedProjects, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Spent Across Projects</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {formatMoney(data.budgetSummary.spentAcrossOwnedProjects, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Unallocated Headroom</div>
            <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatMoney(data.budgetSummary.unallocatedBudget, currency)}
            </div>
          </div>
        </div>
      )}

      {/* Relationship Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['ALL', 'OWNING', 'PARTICIPATING'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              filter === tab
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab === 'ALL'
              ? `All (${data?.projects.length ?? 0})`
              : tab === 'OWNING'
                ? `Owned (${data?.ownedProjects.length ?? 0})`
                : `Participating (${data?.participatingProjects.length ?? 0})`}
          </button>
        ))}
      </div>

      {/* Projects List */}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 text-center text-sm text-slate-500">
          No projects found for this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FolderKanban className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {p.code}
                    </span>
                    <Link
                      to={`/projects/${p.id}`}
                      className="text-sm font-bold text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400 hover:underline transition"
                    >
                      {p.name}
                    </Link>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PROJECT_STATUS_STYLE[p.status]}`}
                    >
                      {humanizeEnum(p.status)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLE[p.priority]}`}
                    >
                      {p.priority}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {p.relationship === 'OWNING' ? 'Owner Dept' : 'Participating'}
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{p.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/projects/${p.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
                  >
                    Open Project
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                  {canAssignManager && p.relationship === 'OWNING' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPmTarget(p);
                        setSelectedPmId(p.projectManager?.id ?? '');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition"
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      Assign PM
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs text-slate-600 dark:text-slate-400">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Project Manager</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {p.projectManager?.name ?? 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Sponsor</span>
                  <span>{p.sponsor?.name ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Target Date</span>
                  <span>{formatShortDate(p.targetDate)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Budget / Spent</span>
                  <span>
                    {formatMoney(p.budget, currency)} / {formatMoney(p.spentBudget, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Teams & Milestones</span>
                  <span>
                    {p.teamCount} teams · {p.completedMilestones}/{p.totalMilestones} milestones
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Task Progress</span>
                  <span>
                    {p.completedTasks}/{p.totalTasks} ({p.taskCompletionPercent}%)
                    {p.overdueTasks > 0 && (
                      <span className="text-red-600 dark:text-red-400 ml-1">
                        · {p.overdueTasks} overdue
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assign PM Modal */}
      {pmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setPmTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Assign Project Manager — {pmTarget.code}
              </h3>
              <button
                type="button"
                onClick={() => setPmTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {assignMutation.isError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600 dark:text-red-400">
                {(assignMutation.error as { response?: { data?: { message?: string } } })?.response
                  ?.data?.message ?? 'Failed to assign project manager'}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Project Manager
              </label>
              <select
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                value={selectedPmId}
                onChange={(e) => setSelectedPmId(e.target.value)}
              >
                <option value="">— Select user —</option>
                {(usersQuery.data ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={!selectedPmId || assignMutation.isPending}
                onClick={() => assignMutation.mutate()}
                className="flex-1 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                {assignMutation.isPending ? 'Assigning…' : 'Assign Project Manager'}
              </button>
              <button
                type="button"
                onClick={() => setPmTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
