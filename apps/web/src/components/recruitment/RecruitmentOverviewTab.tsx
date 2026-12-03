import React from 'react';
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  Users,
} from 'lucide-react';
import type { RecruitmentOverview } from '../../lib/recruitment-api';

interface Props {
  overview?: RecruitmentOverview;
  isLoading: boolean;
  onNavigateTab: (tab: 'positions' | 'requisitions' | 'vacancies') => void;
}

export const RecruitmentOverviewTab: React.FC<Props> = ({
  overview,
  isLoading,
  onNavigateTab,
}) => {
  if (isLoading || !overview) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Approved Headcount',
      value: overview.positions.approvedHeadcount,
      sub: `${overview.positions.filledHeadcount} filled · ${overview.positions.availableHeadcount} available`,
      icon: Users,
      onClick: () => onNavigateTab('positions'),
    },
    {
      label: 'Active Positions',
      value: overview.positions.active,
      sub: `${overview.positions.total} total org positions`,
      icon: Briefcase,
      onClick: () => onNavigateTab('positions'),
    },
    {
      label: 'Requisitions In Approval',
      value: overview.requisitions.inApproval,
      sub: `${overview.requisitions.approved} approved · ${overview.requisitions.draft} draft`,
      icon: ClipboardList,
      onClick: () => onNavigateTab('requisitions'),
    },
    {
      label: 'Published Vacancies',
      value: overview.vacancies.published,
      sub: `${overview.vacancies.draft} draft · ${overview.vacancies.closed} closed`,
      icon: FileCheck2,
      onClick: () => onNavigateTab('vacancies'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="mt-3 text-2xl font-semibold text-slate-900 dark:text-white">
                {card.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {card.sub}
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              My Pending Requisition Approvals
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Requisitions currently awaiting your approval step
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('requisitions')}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            View all requisitions →
          </button>
        </div>

        {overview.myPendingApprovals.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            You have no pending requisition approvals right now.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {overview.myPendingApprovals.map((item) => (
              <div
                key={item.stepId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {item.requisitionNumber}
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {item.positionTitle}
                    </span>
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                      {item.stepRole.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.departmentName} · {item.openings} opening(s) · Requested by{' '}
                    {item.requestedByName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('requisitions')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Review
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
