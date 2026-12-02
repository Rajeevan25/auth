import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { getDepartmentReport } from '../../lib/departments-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatMoney, humanizeEnum } from './department-ui.utils';

interface DepartmentReportsTabProps {
  departmentId: string;
}

function escapeCsv(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const DepartmentReportsTab: React.FC<DepartmentReportsTabProps> = ({ departmentId }) => {
  const reportQuery = useQuery({
    queryKey: ['department-report', departmentId],
    queryFn: () => getDepartmentReport(departmentId).then((r) => r.data.report),
  });

  if (reportQuery.isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const report = reportQuery.data;
  if (!report) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Unable to generate department report.
      </div>
    );
  }

  const currency = report.budgetSummary.budgetCurrency ?? 'LKR';

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(['Department Report', report.department.name, report.department.code].map(escapeCsv).join(','));
    lines.push(['Generated At', report.generatedAt].map(escapeCsv).join(','));
    lines.push(['Cost Center', report.department.costCenter ?? ''].map(escapeCsv).join(','));
    lines.push(['Branch', report.department.branchLocation ?? ''].map(escapeCsv).join(','));
    lines.push(['Department Budget', report.budgetSummary.departmentBudget ?? 0, currency].map(escapeCsv).join(','));
    lines.push(['Allocated to Projects', report.budgetSummary.allocatedToOwnedProjects, currency].map(escapeCsv).join(','));
    lines.push(['Spent Across Projects', report.budgetSummary.spentAcrossOwnedProjects, currency].map(escapeCsv).join(','));
    lines.push('');
    lines.push(['Project Code', 'Project Name', 'Status', 'Priority', 'PM', 'Budget', 'Spent', 'Tasks Done', 'Total Tasks', 'Completion %'].map(escapeCsv).join(','));
    for (const p of report.ownedProjects) {
      lines.push(
        [
          p.code,
          p.name,
          p.status,
          p.priority,
          p.projectManager?.name ?? '',
          p.budget ?? 0,
          p.spentBudget,
          p.completedTasks,
          p.totalTasks,
          p.taskCompletionPercent,
        ]
          .map(escapeCsv)
          .join(','),
      );
    }
    lines.push('');
    lines.push(['Team Code', 'Team Name', 'Project', 'Head', 'Members', 'Completed Tasks', 'Total Tasks', 'Overdue', 'On-Time %', 'Est Hours', 'Actual Hours'].map(escapeCsv).join(','));
    for (const t of report.teams) {
      lines.push(
        [
          t.teamCode,
          t.teamName,
          t.projectCode,
          t.head?.name ?? '',
          t.memberCount,
          t.completedTasks,
          t.totalTasks,
          t.overdueTasks,
          t.onTimeCompletionRate ?? '',
          t.estimatedHours,
          t.actualHours,
        ]
          .map(escapeCsv)
          .join(','),
      );
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.department.code.toLowerCase()}-department-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Department Executive Report
            </h2>
            <p className="text-xs text-slate-500">
              Snapshot generated {new Date(report.generatedAt).toLocaleString()}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Owned / Participating Projects</div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {report.ownedProjectsCount} / {report.participatingProjectsCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Overall Task Completion</div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
            {report.performanceSummary.overallCompletionRate}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Spent vs Budget</div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {formatMoney(report.budgetSummary.spentAcrossOwnedProjects, currency)}
          </div>
          <div className="text-[11px] text-slate-500">
            of {formatMoney(report.budgetSummary.departmentBudget, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Pending Approvals</div>
          <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {report.pendingProjectApprovalsCount + report.pendingRequestsCount}
          </div>
          <div className="text-[11px] text-slate-500">
            {report.pendingProjectApprovalsCount} projects · {report.pendingRequestsCount} requests
          </div>
        </div>
      </div>

      {/* Project Status Breakdown */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Owned Project Health by Status
        </h3>
        {Object.keys(report.projectStatusBreakdown).length === 0 ? (
          <p className="text-xs text-slate-500">No owned projects recorded.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {Object.entries(report.projectStatusBreakdown).map(([status, count]) => (
              <div
                key={status}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
              >
                <span className="text-slate-500">{humanizeEnum(status)}:</span>{' '}
                <strong className="text-slate-900 dark:text-white">{count}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Owned Projects Summary Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Owned Projects Financial & Delivery Summary
          </h3>
        </div>
        {report.ownedProjects.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">No owned projects.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="text-left px-5 py-3 font-semibold">Project</th>
                  <th className="text-left px-5 py-3 font-semibold">Status</th>
                  <th className="text-left px-5 py-3 font-semibold">Manager</th>
                  <th className="text-left px-5 py-3 font-semibold">Budget</th>
                  <th className="text-left px-5 py-3 font-semibold">Spent</th>
                  <th className="text-left px-5 py-3 font-semibold">Tasks Done</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.ownedProjects.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                      {p.code} — {p.name}
                    </td>
                    <td className="px-5 py-3">{humanizeEnum(p.status)}</td>
                    <td className="px-5 py-3">{p.projectManager?.name ?? '—'}</td>
                    <td className="px-5 py-3">{formatMoney(p.budget, currency)}</td>
                    <td className="px-5 py-3">{formatMoney(p.spentBudget, currency)}</td>
                    <td className="px-5 py-3">
                      {p.completedTasks}/{p.totalTasks} ({p.taskCompletionPercent}%)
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
