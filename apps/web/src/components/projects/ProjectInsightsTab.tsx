import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, CalendarRange, Play, Plus, CheckCircle2 } from 'lucide-react';
import {
  createProjectSprint,
  getProjectDeliveryReport,
  getProjectGantt,
  getProjectSprints,
  updateProjectSprint,
} from '../../lib/projects-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatShortDate } from '../departments/department-ui.utils';

interface ProjectInsightsTabProps {
  projectId: string;
  canManage: boolean;
}

export const ProjectInsightsTab: React.FC<ProjectInsightsTabProps> = ({
  projectId,
  canManage,
}) => {
  const qc = useQueryClient();
  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');

  const reportQuery = useQuery({
    queryKey: ['project-delivery-report', projectId],
    queryFn: () => getProjectDeliveryReport(projectId).then((r) => r.data.report),
  });
  const sprintsQuery = useQuery({
    queryKey: ['project-sprints', projectId],
    queryFn: () => getProjectSprints(projectId).then((r) => r.data.sprints),
  });
  const ganttQuery = useQuery({
    queryKey: ['project-gantt', projectId],
    queryFn: () => getProjectGantt(projectId).then((r) => r.data),
  });

  const addSprint = useMutation({
    mutationFn: () =>
      createProjectSprint(projectId, {
        name: sprintName,
        goal: sprintGoal || undefined,
      }),
    onSuccess: () => {
      setSprintName('');
      setSprintGoal('');
      qc.invalidateQueries({ queryKey: ['project-sprints', projectId] });
    },
  });

  const changeSprintStatus = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      updateProjectSprint(projectId, vars.id, { status: vars.status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-sprints', projectId] });
    },
  });

  if (reportQuery.isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-14 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const report = reportQuery.data;

  return (
    <div className="space-y-5">
      {/* Delivery Metrics */}
      {report && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-bold">Delivery &amp; Quality Insights</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Completion</div>
              <div className="text-lg font-extrabold mt-0.5">{report.completionRate}%</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Hours (Act / Plan)</div>
              <div className="text-lg font-extrabold mt-0.5">
                {report.actualHours}h / {report.plannedHours}h
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Rework Rate</div>
              <div className="text-lg font-extrabold mt-0.5">{report.reworkRate}%</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Review Turnaround</div>
              <div className="text-lg font-extrabold mt-0.5">
                {report.avgReviewTurnaroundHours}h
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Milestone On-Time</div>
              <div className="text-lg font-extrabold mt-0.5">{report.milestoneOnTimeRate}%</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60">
              <div className="text-slate-500">Overdue Tasks</div>
              <div className="text-lg font-extrabold text-red-600 mt-0.5">
                {report.overdueTasksCount}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Optional Sprints */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Sprints (Optional Agile Planning)</h3>
          </div>
          {canManage && (
            <div className="flex gap-2">
              <input
                value={sprintName}
                onChange={(e) => setSprintName(e.target.value)}
                placeholder="Sprint name (e.g. Sprint 1)…"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                value={sprintGoal}
                onChange={(e) => setSprintGoal(e.target.value)}
                placeholder="Goal…"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                disabled={!sprintName.trim() || addSprint.isPending}
                onClick={() => addSprint.mutate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          )}

          <div className="space-y-2 text-xs">
            {(sprintsQuery.data ?? []).map((sp) => (
              <div
                key={sp.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{sp.name}</span>
                  <span className="text-[11px] font-bold">{sp.status}</span>
                </div>
                {sp.goal && <div className="text-slate-500">{sp.goal}</div>}
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{sp.tasks.length} tasks</span>
                  {sp.velocityPoints !== null && sp.velocityPoints !== undefined && (
                    <span>Velocity: {sp.velocityPoints} pts</span>
                  )}
                </div>
                {canManage && sp.status === 'PLANNING' && (
                  <button
                    type="button"
                    onClick={() => changeSprintStatus.mutate({ id: sp.id, status: 'ACTIVE' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 text-white text-[11px] font-semibold"
                  >
                    <Play className="w-3 h-3" />
                    Start Sprint
                  </button>
                )}
                {canManage && sp.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => changeSprintStatus.mutate({ id: sp.id, status: 'COMPLETED' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Complete Sprint
                  </button>
                )}
              </div>
            ))}
            {(sprintsQuery.data ?? []).length === 0 && (
              <p className="text-xs text-slate-400">No sprints configured for this project.</p>
            )}
          </div>
        </div>

        {/* Timeline / Gantt Summary */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-bold">Project Timeline &amp; Schedule</h3>
          </div>
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {(ganttQuery.data?.tasks ?? []).map((t) => (
              <div
                key={t.id}
                className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">
                    <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                      {t.taskCode}
                    </span>
                    {t.name}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">
                    {formatShortDate(t.startDate)} → {formatShortDate(t.dueDate)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full"
                    style={{ width: `${t.progressPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
