import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus } from 'lucide-react';
import {
  createPerformanceCycle,
  getPerformanceCycles,
  updatePerformanceCycle,
} from '../../lib/performance-api';
import type { PerformanceCycleStatus, PerformanceCycleType } from '../../types';

const CYCLE_BADGE: Record<PerformanceCycleStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ACTIVE:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  CALIBRATION:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  CLOSED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};

export const PerformanceCyclesTab: React.FC<{ canManage: boolean }> = ({
  canManage,
}) => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [cycleType, setCycleType] = useState<PerformanceCycleType>('QUARTERLY');
  const [status, setStatus] = useState<PerformanceCycleStatus>('ACTIVE');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');

  const { data: cycles, isLoading } = useQuery({
    queryKey: ['performance-cycles'],
    queryFn: async () => {
      const res = await getPerformanceCycles();
      return res.data.cycles;
    },
  });

  const createMutation = useMutation({
    mutationFn: createPerformanceCycle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-cycles'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
      setShowCreate(false);
      setName('');
      setDescription('');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      nextStatus,
    }: {
      id: string;
      nextStatus: PerformanceCycleStatus;
    }) => updatePerformanceCycle(id, { status: nextStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-cycles'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) return;
    createMutation.mutate({
      name: name.trim(),
      description: description.trim() || null,
      cycleType,
      status,
      startDate,
      endDate,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Configurable Review Cycles
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Supports Monthly, Quarterly, Half-yearly, Annual, Probation,
            Project-based, and Ad hoc cycles.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Cycle
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading review cycles...
        </div>
      ) : (cycles ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <Calendar className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No performance review cycles configured yet
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(cycles ?? []).map((cycle) => (
            <div
              key={cycle.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium mb-1 ${CYCLE_BADGE[cycle.status]}`}
                  >
                    {cycle.status}
                  </span>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {cycle.name}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {cycle.cycleType.replace('_', ' ')} ·{' '}
                    {new Date(cycle.startDate).toLocaleDateString()} –{' '}
                    {new Date(cycle.endDate).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {cycle._count?.goals ?? 0} goals
                </span>
              </div>

              {cycle.description && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {cycle.description}
                </p>
              )}

              {canManage && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500">Status:</span>
                  <select
                    value={cycle.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        id: cycle.id,
                        nextStatus: e.target.value as PerformanceCycleStatus,
                      })
                    }
                    className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="CALIBRATION">CALIBRATION</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Create Review Cycle
            </h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Cycle Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Q1 2027 Performance Review"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Type
                  </label>
                  <select
                    value={cycleType}
                    onChange={(e) =>
                      setCycleType(e.target.value as PerformanceCycleType)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="HALF_YEARLY">Half-yearly</option>
                    <option value="ANNUALLY">Annually</option>
                    <option value="PROBATION">Probation</option>
                    <option value="PROJECT_BASED">Project-based</option>
                    <option value="AD_HOC">Ad hoc</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Initial Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as PerformanceCycleStatus)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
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
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Cycle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
