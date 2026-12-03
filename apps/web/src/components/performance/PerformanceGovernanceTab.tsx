import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  calibrateReview,
  createKpiTemplate,
  getKpiTemplates,
  getPerformanceAnalytics,
  getPerformanceReviews,
} from '../../lib/performance-api';

export const PerformanceCalibrationTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [scores, setScores] = useState<Record<string, string>>({});

  const { data: reviews, isLoading } = useQuery({
    queryKey: ['performance-reviews'],
    queryFn: async () => (await getPerformanceReviews()).data.reviews,
  });

  const calMutation = useMutation({
    mutationFn: ({ id, score }: { id: string; score: number }) =>
      calibrateReview(id, score),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['performance-analytics'] });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Rating Calibration
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review and calibrate manager ratings across teams and departments.
        </p>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading calibration data...
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Self</th>
                <th className="px-4 py-3">Manager</th>
                <th className="px-4 py-3">Calibrated</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(reviews ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                    {r.reviewee?.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {r.cycle?.name}
                  </td>
                  <td className="px-4 py-3">{r.selfOverallScore ?? '—'}</td>
                  <td className="px-4 py-3">{r.managerOverallScore ?? '—'}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.1}
                      value={
                        scores[r.id] ??
                        String(r.calibratedScore ?? r.managerOverallScore ?? '')
                      }
                      onChange={(e) =>
                        setScores((p) => ({ ...p, [r.id]: e.target.value }))
                      }
                      className="w-20 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        const val = Number(
                          scores[r.id] ??
                            r.calibratedScore ??
                            r.managerOverallScore,
                        );
                        if (!val) return;
                        calMutation.mutate({ id: r.id, score: val });
                      }}
                      className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-medium"
                    >
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const PerformanceAnalyticsTab: React.FC = () => {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['performance-analytics'],
    queryFn: async () => (await getPerformanceAnalytics()).data.analytics,
  });

  if (isLoading || !analytics) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Total Goals</div>
          <div className="text-2xl font-bold mt-1">{analytics.totalGoals}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Active KPIs</div>
          <div className="text-2xl font-bold mt-1">{analytics.totalKpis}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">
            Performance Reviews
          </div>
          <div className="text-2xl font-bold mt-1">
            {analytics.totalReviews}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold">KPI Health Breakdown</h4>
          {Object.entries(analytics.kpiStatusBreakdown).map(([k, count]) => (
            <div key={k} className="flex items-center justify-between text-xs">
              <span>{k.replace('_', ' ')}</span>
              <span className="font-bold">{count}</span>
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-semibold">Rating Distribution</h4>
          {Object.entries(analytics.ratingDistribution).map(([bucket, count]) => (
            <div
              key={bucket}
              className="flex items-center justify-between text-xs"
            >
              <span>{bucket}</span>
              <span className="font-bold">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PerformanceSettingsTab: React.FC<{ canManage: boolean }> = ({
  canManage,
}) => {
  const queryClient = useQueryClient();
  const [roleName, setRoleName] = useState('Associate Software Engineer');
  const [name, setName] = useState('');
  const [defaultTarget, setDefaultTarget] = useState('95');

  const { data: templates } = useQuery({
    queryKey: ['performance-kpi-templates'],
    queryFn: async () => (await getKpiTemplates()).data.templates,
  });

  const createMutation = useMutation({
    mutationFn: createKpiTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-kpi-templates'] });
      setName('');
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Role KPI Templates & Settings
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Define default KPI benchmarks per job role (e.g., Associate Software
          Engineer, HR Executive).
        </p>
      </div>

      {canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createMutation.mutate({
              roleName: roleName.trim() || null,
              name: name.trim(),
              measurementType: 'PERCENTAGE',
              direction: 'HIGHER_IS_BETTER',
              defaultTarget: Number(defaultTarget),
              defaultWeight: 20,
              frequency: 'MONTHLY',
              dataSource: 'MANUAL',
            });
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap gap-2 items-end"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium mb-1">Role Name</label>
            <input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1">KPI Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Code review quality"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div className="w-28">
            <label className="block text-xs font-medium mb-1">Target</label>
            <input
              type="number"
              value={defaultTarget}
              onChange={(e) => setDefaultTarget(e.target.value)}
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
          >
            Add Template
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        {(templates ?? []).length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No role KPI templates defined yet.
          </div>
        ) : (
          (templates ?? []).map((t) => (
            <div
              key={t.id}
              className="px-4 py-3 flex items-center justify-between text-sm"
            >
              <div>
                <div className="font-medium text-slate-900 dark:text-white">
                  {t.name}
                </div>
                <div className="text-xs text-slate-500">
                  Role: {t.designation?.name ?? t.roleName ?? 'General'} ·{' '}
                  {t.frequency}
                </div>
              </div>
              <span className="text-xs font-semibold">
                Target: {t.defaultTarget}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
