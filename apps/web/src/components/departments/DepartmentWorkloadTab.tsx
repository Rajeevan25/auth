import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Clock, Users } from 'lucide-react';
import { getDepartmentPerformance, getDepartmentWorkload } from '../../lib/departments-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { RAG_STYLE } from './department-ui.utils';

interface DepartmentWorkloadTabProps {
  departmentId: string;
}

export const DepartmentWorkloadTab: React.FC<DepartmentWorkloadTabProps> = ({ departmentId }) => {
  const workloadQuery = useQuery({
    queryKey: ['department-workload', departmentId],
    queryFn: () => getDepartmentWorkload(departmentId).then((r) => r.data),
  });

  const performanceQuery = useQuery({
    queryKey: ['department-performance', departmentId],
    queryFn: () => getDepartmentPerformance(departmentId).then((r) => r.data),
  });

  if (workloadQuery.isLoading || performanceQuery.isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const workload = workloadQuery.data;
  const performance = performanceQuery.data;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Users className="w-3.5 h-3.5" />
            Avg Allocation
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {workload?.summary.averageAllocationPercent ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {workload?.summary.overAllocatedEmployees ?? 0} over-allocated (&gt;100%)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            Capacity vs Open Hours
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {workload?.summary.totalOpenTaskHours ?? 0}h / {workload?.summary.totalWeeklyCapacityHours ?? 0}h
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {workload?.summary.totalOpenTasks ?? 0} open · {workload?.summary.totalOverdueTasks ?? 0} overdue
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <BarChart3 className="w-3.5 h-3.5" />
            Task Completion Rate
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {performance?.summary.overallCompletionRate ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            On-time:{' '}
            {performance?.summary.overallOnTimeRate !== null &&
            performance?.summary.overallOnTimeRate !== undefined
              ? `${performance.summary.overallOnTimeRate}%`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Objectives Progress</div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {performance?.summary.objectivesAverageProgress ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {performance?.summary.totalTeams ?? 0} active project teams
          </div>
        </div>
      </div>

      {/* Employee Workload Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Employee Workload & Cross-Project Allocation
          </h2>
        </div>

        {(workload?.employees.length ?? 0) === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No active employees in this department.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="text-left px-5 py-3 font-semibold">Employee</th>
                  <th className="text-left px-5 py-3 font-semibold">Allocation</th>
                  <th className="text-left px-5 py-3 font-semibold">Open / In Progress</th>
                  <th className="text-left px-5 py-3 font-semibold">Overdue</th>
                  <th className="text-left px-5 py-3 font-semibold">Est. Open Hours</th>
                  <th className="text-left px-5 py-3 font-semibold">Project Teams</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {workload!.employees.map((emp) => (
                  <tr key={emp.userId}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{emp.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {emp.designation?.name ?? emp.role.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                          emp.isOverAllocated
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {emp.isOverAllocated && <AlertTriangle className="w-3 h-3" />}
                        {emp.totalAllocationPercent}%
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {emp.openTaskCount} ({emp.inProgressCount} active)
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={
                          emp.overdueTaskCount > 0
                            ? 'font-bold text-red-600 dark:text-red-400'
                            : 'text-slate-500'
                        }
                      >
                        {emp.overdueTaskCount}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {emp.assignedEstimatedHours}h / {emp.weeklyCapacityHours}h
                    </td>
                    <td className="px-5 py-3">
                      {emp.projectAllocations.length === 0 ? (
                        <span className="text-slate-400">Unassigned</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {emp.projectAllocations.map((pa) => (
                            <span
                              key={`${pa.projectId}-${pa.teamId}`}
                              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            >
                              {pa.projectCode} · {pa.teamName} ({pa.allocationPercent}%)
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Team Performance Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Team Performance (Owned Projects)
          </h2>
        </div>

        {(performance?.teams.length ?? 0) === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No project teams found for projects owned by this department.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="text-left px-5 py-3 font-semibold">Team & Project</th>
                  <th className="text-left px-5 py-3 font-semibold">Team Head</th>
                  <th className="text-left px-5 py-3 font-semibold">Members</th>
                  <th className="text-left px-5 py-3 font-semibold">Tasks</th>
                  <th className="text-left px-5 py-3 font-semibold">Blocked / Overdue</th>
                  <th className="text-left px-5 py-3 font-semibold">On-Time</th>
                  <th className="text-left px-5 py-3 font-semibold">Hours (Est/Act)</th>
                  <th className="text-left px-5 py-3 font-semibold">RAG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {performance!.teams.map((team) => (
                  <tr key={team.teamId}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {team.teamName}{' '}
                        <span className="font-mono text-[10px] text-slate-400">
                          ({team.teamCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {team.projectCode} — {team.projectName}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {team.head?.name ?? '—'}
                    </td>
                    <td className="px-5 py-3">{team.memberCount}</td>
                    <td className="px-5 py-3">
                      {team.completedTasks}/{team.totalTasks} ({team.completionRate}%)
                    </td>
                    <td className="px-5 py-3">
                      <span className={team.blockedTasks > 0 ? 'text-amber-600 font-semibold' : ''}>
                        {team.blockedTasks} blocked
                      </span>{' '}
                      ·{' '}
                      <span className={team.overdueTasks > 0 ? 'text-red-600 font-semibold' : ''}>
                        {team.overdueTasks} overdue
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {team.onTimeCompletionRate !== null ? `${team.onTimeCompletionRate}%` : '—'}
                    </td>
                    <td className="px-5 py-3">
                      {team.estimatedHours}h / {team.actualHours}h
                    </td>
                    <td className="px-5 py-3">
                      {team.latestRagStatus ? (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${RAG_STYLE[team.latestRagStatus]}`}
                        >
                          {team.latestRagStatus}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
