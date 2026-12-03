import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitBranch, Plus, Search, Target } from 'lucide-react';
import {
  createPerformanceGoal,
  getPerformanceCycles,
  getPerformanceGoals,
} from '../../lib/performance-api';
import type { GoalStatus, PerformanceLevel } from '../../types';

const LEVELS: PerformanceLevel[] = [
  'COMPANY',
  'DEPARTMENT',
  'PROJECT',
  'TEAM',
  'EMPLOYEE',
];

const STATUS_BADGE: Record<GoalStatus, string> = {
  NOT_STARTED:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ON_TRACK:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  AT_RISK:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  OFF_TRACK:
    'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  COMPLETED:
    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  CANCELLED:
    'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500',
};

export const PerformanceGoalsTab: React.FC<{
  fixedLevel?: PerformanceLevel;
}> = ({ fixedLevel }) => {
  const queryClient = useQueryClient();
  const [levelFilter, setLevelFilter] = useState<PerformanceLevel | ''>(
    fixedLevel ?? '',
  );
  const [cycleFilter, setCycleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState<PerformanceLevel>(
    fixedLevel ?? 'EMPLOYEE',
  );
  const [cycleId, setCycleId] = useState('');
  const [parentGoalId, setParentGoalId] = useState('');
  const [weight, setWeight] = useState(100);
  const [targetDate, setTargetDate] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const effectiveLevel = fixedLevel ?? (levelFilter || undefined);

  const { data: goalsRes, isLoading } = useQuery({
    queryKey: ['performance-goals', effectiveLevel, cycleFilter, search],
    queryFn: async () => {
      const res = await getPerformanceGoals({
        level: effectiveLevel,
        cycleId: cycleFilter || undefined,
        search: search || undefined,
      });
      return res.data.goals;
    },
  });

  const { data: cycles } = useQuery({
    queryKey: ['performance-cycles'],
    queryFn: async () => {
      const res = await getPerformanceCycles();
      return res.data.cycles;
    },
  });

  const createMutation = useMutation({
    mutationFn: createPerformanceGoal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-goals'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to create goal');
    },
  });

  const goals = goalsRes ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate({
      title: title.trim(),
      description: description.trim() || null,
      level: fixedLevel ?? level,
      cycleId: cycleId || null,
      parentGoalId: parentGoalId || null,
      weight: Number(weight),
      targetDate: targetDate || null,
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search goals..."
              className="pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          {!fixedLevel && (
            <select
              value={levelFilter}
              onChange={(e) =>
                setLevelFilter(e.target.value as PerformanceLevel | '')
              }
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="">All 5 Levels</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          )}

          <select
            value={cycleFilter}
            onChange={(e) => setCycleFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            <option value="">All Cycles</option>
            {(cycles ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setLevel(fixedLevel ?? 'EMPLOYEE');
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          New {fixedLevel ? `${fixedLevel} ` : ''}Goal
        </button>
      </div>

      {/* Goals List */}
      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading goals...
        </div>
      ) : goals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <Target className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No goals found for this view
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create a goal and attach measurable KPIs to track progress.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {goals.map((goal) => (
            <div
              key={goal.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {goal.level}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${STATUS_BADGE[goal.status]}`}
                    >
                      {goal.status.replace('_', ' ')}
                    </span>
                    {goal.cycle && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {goal.cycle.name}
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {goal.title}
                  </h4>
                  {goal.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {goal.description}
                    </p>
                  )}
                  {goal.parentGoal && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 pt-1">
                      <GitBranch className="w-3.5 h-3.5" />
                      Aligned to [{goal.parentGoal.level}]{' '}
                      {goal.parentGoal.title}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Progress ({goal.kpis?.length ?? 0} KPIs)
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">
                      {Number(goal.progressPercent)}%
                    </div>
                  </div>
                  <div className="w-24 bg-slate-100 dark:bg-slate-800 rounded-full h-2.5">
                    <div
                      className="bg-blue-600 h-2.5 rounded-full"
                      style={{
                        width: `${Math.min(100, Number(goal.progressPercent))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Goal Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Create Performance Goal
            </h3>
            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 text-xs">
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Goal Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Improve customer support quality"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Level
                  </label>
                  <select
                    disabled={Boolean(fixedLevel)}
                    value={fixedLevel ?? level}
                    onChange={(e) =>
                      setLevel(e.target.value as PerformanceLevel)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Review Cycle
                  </label>
                  <select
                    value={cycleId}
                    onChange={(e) => setCycleId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="">None</option>
                    {(cycles ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Align to Parent Goal (Optional)
                </label>
                <select
                  value={parentGoalId}
                  onChange={(e) => setParentGoalId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">No parent alignment</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.level}] {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Weight (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Saving...' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
