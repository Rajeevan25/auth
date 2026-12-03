import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus } from 'lucide-react';
import {
  addDevelopmentAction,
  createDevelopmentPlan,
  getDevelopmentPlans,
  updateDevelopmentAction,
} from '../../lib/performance-api';
import type { DevelopmentActionStatus } from '../../types';

export const PerformanceDevelopmentTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [careerGoal, setCareerGoal] = useState('');
  const [newActionTitles, setNewActionTitles] = useState<
    Record<string, string>
  >({});

  const { data: plans, isLoading } = useQuery({
    queryKey: ['performance-dev-plans'],
    queryFn: async () => (await getDevelopmentPlans()).data.plans,
  });

  const createPlanMutation = useMutation({
    mutationFn: createDevelopmentPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-dev-plans'] });
      setShowCreate(false);
      setTitle('');
      setCareerGoal('');
    },
  });

  const addActionMutation = useMutation({
    mutationFn: ({ planId, actionTitle }: { planId: string; actionTitle: string }) =>
      addDevelopmentAction(planId, {
        title: actionTitle,
        actionType: 'TRAINING',
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['performance-dev-plans'] });
      setNewActionTitles((prev) => ({ ...prev, [vars.planId]: '' }));
    },
  });

  const updateActionMutation = useMutation({
    mutationFn: ({
      actionId,
      status,
    }: {
      actionId: string;
      status: DevelopmentActionStatus;
    }) => updateDevelopmentAction(actionId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-dev-plans'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Career & Development Plans
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track learning objectives, mentoring, certifications, and career
            growth actions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          New Dev Plan
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading development plans...
        </div>
      ) : (plans ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No development plans yet
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {(plans ?? []).map((plan) => (
            <div
              key={plan.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {plan.title}
                  </h4>
                  {plan.careerGoal && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Career Goal: {plan.careerGoal}
                    </p>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  {plan.user?.name}
                </span>
              </div>

              <div className="space-y-2">
                {plan.actions.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {act.title}
                    </span>
                    <select
                      value={act.status}
                      onChange={(e) =>
                        updateActionMutation.mutate({
                          actionId: act.id,
                          status: e.target.value as DevelopmentActionStatus,
                        })
                      }
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="NOT_STARTED">Not Started</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newActionTitles[plan.id] ?? ''}
                  onChange={(e) =>
                    setNewActionTitles((prev) => ({
                      ...prev,
                      [plan.id]: e.target.value,
                    }))
                  }
                  placeholder="Add learning action (e.g., Complete AWS certification)..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    const t = (newActionTitles[plan.id] ?? '').trim();
                    if (!t) return;
                    addActionMutation.mutate({ planId: plan.id, actionTitle: t });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-medium"
                >
                  Add Action
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Create Development Plan
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim()) return;
                createPlanMutation.mutate({
                  title: title.trim(),
                  careerGoal: careerGoal.trim() || null,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Plan Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 2027 Senior Engineer Growth Plan"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Career Goal
                </label>
                <textarea
                  rows={2}
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white font-medium"
                >
                  Create Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
