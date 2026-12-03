import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Plus } from 'lucide-react';
import {
  assessCompetency,
  createCompetency,
  getCompetencies,
} from '../../lib/performance-api';
import type { CompetencyCategory } from '../../types';

export const PerformanceCompetenciesTab: React.FC<{ canManage: boolean }> = ({
  canManage,
}) => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CompetencyCategory>('TECHNICAL');
  const [description, setDescription] = useState('');

  const { data: competencies, isLoading } = useQuery({
    queryKey: ['performance-competencies'],
    queryFn: async () => (await getCompetencies()).data.competencies,
  });

  const createMutation = useMutation({
    mutationFn: createCompetency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-competencies'] });
      setShowCreate(false);
      setName('');
      setDescription('');
    },
  });

  const assessMutation = useMutation({
    mutationFn: assessCompetency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-competencies'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Competencies & Skills Matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track technical, leadership, behavioral, and domain proficiency (1–5).
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Competency
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading competencies...
        </div>
      ) : (competencies ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <Award className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No competencies defined yet
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(competencies ?? []).map((comp) => (
            <div
              key={comp.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                  {comp.category}
                </span>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                  {comp.name}
                </h4>
                {comp.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {comp.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">My Level:</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const active = (comp.myScore?.currentLevel ?? 0) >= lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() =>
                          assessMutation.mutate({
                            competencyId: comp.id,
                            currentLevel: lvl,
                          })
                        }
                        className={`w-7 h-7 rounded text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Add Competency
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                createMutation.mutate({
                  name: name.trim(),
                  category,
                  description: description.trim() || null,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., System Architecture"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as CompetencyCategory)
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="TECHNICAL">Technical</option>
                  <option value="LEADERSHIP">Leadership</option>
                  <option value="BEHAVIORAL">Behavioral</option>
                  <option value="DOMAIN">Domain</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
