import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  Edit2,
  MapPin,
  Plus,
  Target,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  createDepartmentObjective,
  deleteDepartmentObjective,
  getDepartmentObjectives,
  getDepartmentProjects,
  updateDepartmentObjective,
} from '../../lib/departments-api';
import { getUsers } from '../../lib/hrm-api';
import type {
  Department,
  DepartmentObjective,
  DepartmentObjectiveStatus,
} from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import {
  formatMoney,
  formatShortDate,
  humanizeEnum,
  OBJECTIVE_STATUS_STYLE,
  toInputDate,
} from './department-ui.utils';

interface DepartmentOverviewTabProps {
  department: Department;
  canManageObjectives: boolean;
  canViewOperations?: boolean;
  canViewFinancials?: boolean;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const DepartmentOverviewTab: React.FC<DepartmentOverviewTabProps> = ({
  department,
  canManageObjectives,
  canViewOperations = false,
  canViewFinancials = false,
}) => {
  const qc = useQueryClient();
  const [modalObj, setModalObj] = useState<DepartmentObjective | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<DepartmentObjectiveStatus>('NOT_STARTED');
  const [progressPercent, setProgressPercent] = useState(0);
  const [targetDate, setTargetDate] = useState('');
  const [ownerId, setOwnerId] = useState('');

  const objectivesQuery = useQuery({
    queryKey: ['department-objectives', department.id],
    enabled: canViewOperations,
    queryFn: () => getDepartmentObjectives(department.id).then((r) => r.data.objectives),
  });

  const projectsQuery = useQuery({
    queryKey: ['department-projects', department.id],
    enabled: canViewFinancials,
    queryFn: () => getDepartmentProjects(department.id).then((r) => r.data),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
    enabled: canManageObjectives && modalObj !== undefined,
  });

  const openModal = (obj: DepartmentObjective | null) => {
    setModalObj(obj);
    setTitle(obj?.title ?? '');
    setDescription(obj?.description ?? '');
    setStatus(obj?.status ?? 'NOT_STARTED');
    setProgressPercent(obj?.progressPercent ?? 0);
    setTargetDate(toInputDate(obj?.targetDate));
    setOwnerId(obj?.ownerId ?? '');
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        status,
        progressPercent: Number(progressPercent),
        targetDate: targetDate || null,
        ownerId: ownerId || null,
      };
      return modalObj
        ? updateDepartmentObjective(department.id, modalObj.id, payload)
        : createDepartmentObjective(department.id, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['department-objectives', department.id] });
      qc.invalidateQueries({ queryKey: ['department-performance', department.id] });
      qc.invalidateQueries({ queryKey: ['department-report', department.id] });
      setModalObj(undefined);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (objectiveId: string) => deleteDepartmentObjective(department.id, objectiveId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['department-objectives', department.id] });
      qc.invalidateQueries({ queryKey: ['department-performance', department.id] });
      qc.invalidateQueries({ queryKey: ['department-report', department.id] });
    },
  });

  const budgetSummary = projectsQuery.data?.budgetSummary;
  const currency = department.budgetCurrency ?? budgetSummary?.budgetCurrency ?? 'LKR';
  const objectives = objectivesQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Core Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <UserCheck className="w-3.5 h-3.5" />
            Department Head
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {department.head?.name ?? 'Unassigned'}
          </div>
          {department.head?.email && (
            <div className="text-xs text-slate-500 truncate">{department.head.email}</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Building2 className="w-3.5 h-3.5" />
            Hierarchy
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300">
            Parent:{' '}
            {department.parentDepartment ? (
              <Link
                to={`/departments/${department.parentDepartment.id}`}
                className="font-bold text-brand-600 dark:text-brand-400 hover:underline"
              >
                {department.parentDepartment.name} ({department.parentDepartment.code})
              </Link>
            ) : (
              <span className="font-semibold">Top-Level Unit</span>
            )}
          </div>
          <div className="text-xs text-slate-500">
            Sub-departments: {department.subDepartments?.length ?? 0}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <MapPin className="w-3.5 h-3.5" />
            Branch Location
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {department.branchLocation ?? '—'}
          </div>
          {canViewFinancials && (
            <div className="text-xs font-mono text-slate-500">
              Cost Center: {department.costCenter ?? '—'}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Wallet className="w-3.5 h-3.5" />
            {canViewFinancials ? 'Budget & Creation' : 'Department Info'}
          </div>
          {canViewFinancials && (
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {formatMoney(department.budget, currency)}
            </div>
          )}
          {canViewOperations && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Calendar className="w-3 h-3" />
              Created {formatShortDate(department.createdAt)}
            </div>
          )}
        </div>
      </div>

      {/* Budget Breakdown & Sub-Departments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {canViewFinancials && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Budget Allocation Snapshot
            </h2>
            {budgetSummary ? (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Department Budget</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMoney(budgetSummary.departmentBudget, currency)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Allocated to Projects</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMoney(budgetSummary.allocatedToOwnedProjects, currency)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Spent Across Projects</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMoney(budgetSummary.spentAcrossOwnedProjects, currency)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-slate-500">Remaining Budget</div>
                  <div
                    className={`font-bold mt-0.5 ${
                      (budgetSummary.remainingDepartmentBudget ?? 0) < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {formatMoney(budgetSummary.remainingDepartmentBudget, currency)}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Loading budget figures…</p>
            )}
            {department.objectivesSummary && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Objectives Summary
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {department.objectivesSummary}
                </p>
              </div>
            )}
          </div>
        )}

        {canViewOperations && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Sub-Departments</h2>
            {(department.subDepartments ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No child departments report under {department.name}.
              </p>
            ) : (
              <div className="space-y-2">
                {department.subDepartments!.map((sub) => (
                  <Link
                    key={sub.id}
                    to={`/departments/${sub.id}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 transition"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {sub.name}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {sub.code}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Head: {sub.head?.name ?? 'Unassigned'}
                      </div>
                    </div>
                    <div className="text-xs text-slate-500">
                      {sub._count?.users ?? 0} members · {sub._count?.ownedProjects ?? 0} projects
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Department Objectives */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Department Objectives
            </h2>
          </div>
          {canManageObjectives && (
            <button
              type="button"
              onClick={() => openModal(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Objective
            </button>
          )}
        </div>

        {objectivesQuery.isLoading ? (
          <div className="py-10 flex justify-center">
            <LoadingSpinner size="md" />
          </div>
        ) : objectives.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No objectives defined for this department yet.
          </p>
        ) : (
          <div className="space-y-3">
            {objectives.map((obj) => (
              <div
                key={obj.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {obj.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${OBJECTIVE_STATUS_STYLE[obj.status]}`}
                      >
                        {humanizeEnum(obj.status)}
                      </span>
                    </div>
                    {obj.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {obj.description}
                      </p>
                    )}
                  </div>

                  {canManageObjectives && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openModal(obj)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60 transition"
                        title="Edit Objective"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(obj.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 transition"
                        title="Delete Objective"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500">
                  <span>Owner: {obj.owner?.name ?? 'Unassigned'}</span>
                  <span>Target: {formatShortDate(obj.targetDate)}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Progress: {obj.progressPercent}%
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, obj.progressPercent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Objective Form Modal */}
      {modalObj !== undefined && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setModalObj(undefined)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {modalObj ? 'Edit Objective' : 'Add Department Objective'}
              </h3>
              <button
                type="button"
                onClick={() => setModalObj(undefined)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="p-5 space-y-4"
            >
              {saveMutation.isError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600 dark:text-red-400">
                  {(saveMutation.error as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message ?? 'Failed to save objective'}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Title *
                </label>
                <input
                  required
                  minLength={2}
                  className={inputClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Deliver v2 Platform"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    className={inputClass}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DepartmentObjectiveStatus)}
                  >
                    <option value="NOT_STARTED">Not Started</option>
                    <option value="ON_TRACK">On Track</option>
                    <option value="AT_RISK">At Risk</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Progress (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className={inputClass}
                    value={progressPercent}
                    onChange={(e) => setProgressPercent(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Date
                  </label>
                  <input
                    type="date"
                    className={inputClass}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Owner
                  </label>
                  <select
                    className={inputClass}
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                  >
                    <option value="">— Unassigned —</option>
                    {(usersQuery.data ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition disabled:opacity-60"
                >
                  {saveMutation.isPending ? 'Saving…' : 'Save Objective'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalObj(undefined)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
