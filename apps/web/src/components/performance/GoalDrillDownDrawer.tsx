import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, GitBranch, Layers, X } from 'lucide-react';
import { getGoalAlignment } from '../../lib/performance-api';

export const GoalDrillDownDrawer: React.FC<{
  goalId: string | null;
  onClose: () => void;
  onNavigateGoal: (goalId: string) => void;
}> = ({ goalId, onClose, onNavigateGoal }) => {
  const { data: goal, isLoading } = useQuery({
    queryKey: ['performance-goal-alignment', goalId],
    queryFn: async () => (await getGoalAlignment(goalId!)).data.goal,
    enabled: Boolean(goalId),
  });

  if (!goalId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 w-full max-w-xl h-full overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Goal Alignment & Drill-Down
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {isLoading ? 'Loading...' : goal?.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isLoading && goal && (
          <div className="space-y-5">
            {goal.parentGoal && (
              <button
                type="button"
                onClick={() => onNavigateGoal(goal.parentGoal!.id)}
                className="w-full text-left p-3 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/30 flex items-center justify-between"
              >
                <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300">
                  <GitBranch className="w-4 h-4" />
                  <span>
                    Aligned to [{goal.parentGoal.level}]{' '}
                    <strong>{goal.parentGoal.title}</strong>
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-blue-600" />
              </button>
            )}

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-slate-500">
                  Level: {goal.level}
                </span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">
                  {Number(goal.progressPercent)}%
                </div>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                {goal.status.replace('_', ' ')}
              </span>
            </div>

            {/* KPIs attached to this goal */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                KPIs ({goal.kpis?.length ?? 0})
              </h4>
              {(goal.kpis ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No KPIs attached yet.</p>
              ) : (
                <div className="space-y-2">
                  {(goal.kpis ?? []).map((k) => (
                    <div
                      key={k.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">
                          {k.name}
                        </div>
                        <div className="text-slate-500">
                          Source: {k.dataSource.replace('_', ' ')} · Weight:{' '}
                          {Number(k.weight)}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {k.actualValue} / {k.targetValue}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {k.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contributing Child Goals */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Contributing Sub-Goals ({goal.childGoals?.length ?? 0})
              </h4>
              {(goal.childGoals ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  No aligned sub-goals yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(goal.childGoals ?? []).map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => onNavigateGoal(child.id)}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 flex items-center justify-between"
                    >
                      <div>
                        <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          {child.level}
                        </span>
                        <div className="text-sm font-medium text-slate-900 dark:text-white">
                          {child.title}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {Number(child.progressPercent)}%
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
