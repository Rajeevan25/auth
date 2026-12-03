import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Plus, RefreshCw, Search, TrendingUp } from 'lucide-react';
import {
  createPerformanceKpi,
  getPerformanceGoals,
  getPerformanceKpis,
  recordKpiEntry,
  syncLiveKpis,
} from '../../lib/performance-api';
import type {
  KpiDataSource,
  KpiDefinitionItem,
  KpiDirection,
  KpiFrequency,
  KpiMeasurementType,
  KpiStatus,
} from '../../types';

const KPI_STATUS_BADGE: Record<KpiStatus, string> = {
  ON_TRACK:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  AT_RISK:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  OFF_TRACK:
    'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  COMPLETED:
    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};

function formatKpiValue(
  val: string | number,
  type: KpiMeasurementType,
  unit?: string | null,
) {
  const num = Number(val);
  if (type === 'PERCENTAGE') return `${num}%`;
  if (type === 'BOOLEAN') return num >= 1 ? 'Yes' : 'No';
  if (type === 'RATING') return `${num} / 5`;
  if (type === 'CURRENCY') return `${unit || 'LKR'} ${num.toLocaleString()}`;
  return unit ? `${num} ${unit}` : `${num}`;
}

export const PerformanceKpisTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<KpiStatus | ''>('');
  const [showCreate, setShowCreate] = useState(false);
  const [recordingKpi, setRecordingKpi] = useState<KpiDefinitionItem | null>(
    null,
  );
  const [entryValue, setEntryValue] = useState('');
  const [entryNote, setEntryNote] = useState('');

  // Create form state
  const [goalId, setGoalId] = useState('');
  const [name, setName] = useState('');
  const [measurementType, setMeasurementType] =
    useState<KpiMeasurementType>('PERCENTAGE');
  const [direction, setDirection] = useState<KpiDirection>('HIGHER_IS_BETTER');
  const [unit, setUnit] = useState('');
  const [targetValue, setTargetValue] = useState('95');
  const [actualValue, setActualValue] = useState('0');
  const [weight, setWeight] = useState('20');
  const [frequency, setFrequency] = useState<KpiFrequency>('MONTHLY');
  const [dataSource, setDataSource] = useState<KpiDataSource>('MANUAL');
  const [periodLabel, setPeriodLabel] = useState('Q1 2027');

  const { data: kpis, isLoading } = useQuery({
    queryKey: ['performance-kpis', statusFilter, search],
    queryFn: async () => {
      const res = await getPerformanceKpis({
        status: statusFilter || undefined,
        search: search || undefined,
      });
      return res.data.kpis;
    },
  });

  const { data: goals } = useQuery({
    queryKey: ['performance-goals-all'],
    queryFn: async () => {
      const res = await getPerformanceGoals();
      return res.data.goals;
    },
  });

  const createMutation = useMutation({
    mutationFn: createPerformanceKpi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-kpis'] });
      queryClient.invalidateQueries({ queryKey: ['performance-goals'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
      setShowCreate(false);
      setName('');
    },
  });

  const recordMutation = useMutation({
    mutationFn: ({
      kpiId,
      value,
      note,
    }: {
      kpiId: string;
      value: number;
      note?: string;
    }) => recordKpiEntry(kpiId, { value, note: note || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-kpis'] });
      queryClient.invalidateQueries({ queryKey: ['performance-goals'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
      setRecordingKpi(null);
      setEntryValue('');
      setEntryNote('');
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => syncLiveKpis(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-kpis'] });
      queryClient.invalidateQueries({ queryKey: ['performance-goals'] });
      queryClient.invalidateQueries({ queryKey: ['performance-overview'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalId || !name.trim()) return;
    createMutation.mutate({
      goalId,
      name: name.trim(),
      measurementType,
      direction,
      unit: unit.trim() || null,
      targetValue: Number(targetValue),
      actualValue: Number(actualValue),
      weight: Number(weight),
      frequency,
      dataSource,
      periodLabel: periodLabel.trim() || null,
    });
  };

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordingKpi) return;
    recordMutation.mutate({
      kpiId: recordingKpi.id,
      value: Number(entryValue),
      note: entryNote,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search KPIs..."
              className="pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as KpiStatus | '')}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="ON_TRACK">On Track</option>
            <option value="AT_RISK">At Risk</option>
            <option value="OFF_TRACK">Off Track</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`}
            />
            {syncMutation.isPending ? 'Syncing...' : 'Sync Live KPIs'}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Configure KPI
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading KPI scorecards...
        </div>
      ) : (kpis ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <BarChart3 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No KPIs configured yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Attach measurable KPIs (Number, Percentage, Currency, Duration,
            Rating, Boolean, Milestone) to your goals.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">KPI & Goal</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Actual</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(kpis ?? []).map((kpi) => (
                <tr key={kpi.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-white">
                      {kpi.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      [{kpi.goal?.level}] {kpi.goal?.title}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {kpi.measurementType}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                    {formatKpiValue(
                      kpi.targetValue,
                      kpi.measurementType,
                      kpi.unit,
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-blue-600 dark:text-blue-400">
                    {formatKpiValue(
                      kpi.actualValue,
                      kpi.measurementType,
                      kpi.unit,
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {Number(kpi.weight)}%
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {kpi.dataSource.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${KPI_STATUS_BADGE[kpi.status]}`}
                    >
                      {kpi.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setRecordingKpi(kpi);
                        setEntryValue(String(kpi.actualValue));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create KPI Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Configure KPI
            </h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Parent Goal *
                </label>
                <select
                  required
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">Select a goal...</option>
                  {(goals ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.level}] {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  KPI Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., On-time delivery rate"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Measurement Type
                  </label>
                  <select
                    value={measurementType}
                    onChange={(e) =>
                      setMeasurementType(e.target.value as KpiMeasurementType)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="NUMBER">Number</option>
                    <option value="CURRENCY">Currency</option>
                    <option value="DURATION">Duration</option>
                    <option value="RATING">Rating (out of 5)</option>
                    <option value="BOOLEAN">Boolean (Yes/No)</option>
                    <option value="MILESTONE">Milestone</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Direction
                  </label>
                  <select
                    value={direction}
                    onChange={(e) =>
                      setDirection(e.target.value as KpiDirection)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="HIGHER_IS_BETTER">Higher is better</option>
                    <option value="LOWER_IS_BETTER">Lower is better</option>
                    <option value="TARGET_EXACT">Target exact</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Initial Actual
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={actualValue}
                    onChange={(e) => setActualValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Weight (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Frequency
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as KpiFrequency)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="HALF_YEARLY">Half-yearly</option>
                    <option value="ANNUALLY">Annually</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Data Source
                  </label>
                  <select
                    value={dataSource}
                    onChange={(e) =>
                      setDataSource(e.target.value as KpiDataSource)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="MANUAL">Manual</option>
                    <option value="TASK_MANAGEMENT">Task Management</option>
                    <option value="PROJECT_MILESTONES">Project Milestones</option>
                    <option value="PROJECT_BUDGET">Project Budget</option>
                    <option value="TIMESHEET">Timesheet</option>
                    <option value="ATTENDANCE">Attendance</option>
                    <option value="LEAVE">Leave</option>
                    <option value="PAYROLL">Payroll</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Period
                  </label>
                  <input
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="Q1 2027"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit (Optional)
                  </label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g., LKR, days, tasks"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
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
                  {createMutation.isPending ? 'Saving...' : 'Save KPI'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record KPI Value Modal */}
      {recordingKpi && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Update KPI: {recordingKpi.name}
            </h3>
            <form onSubmit={handleRecord} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Actual Value (Target:{' '}
                  {formatKpiValue(
                    recordingKpi.targetValue,
                    recordingKpi.measurementType,
                    recordingKpi.unit,
                  )}
                  )
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={entryValue}
                  onChange={(e) => setEntryValue(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRecordingKpi(null)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordMutation.isPending}
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  {recordMutation.isPending ? 'Updating...' : 'Record Value'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
