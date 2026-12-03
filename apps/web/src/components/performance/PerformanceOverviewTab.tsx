import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  FolderKanban,
  Layers,
  Target,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import { getRoleDashboard } from '../../lib/performance-api';
import { GoalDrillDownDrawer } from './GoalDrillDownDrawer';
import type {
  DashboardPerspective,
  PerformanceLevel,
  PerformanceOverviewResponse,
} from '../../types';

const LEVEL_META: Record<
  PerformanceLevel,
  { label: string; icon: React.FC<{ className?: string }>; badge: string }
> = {
  EMPLOYEE: {
    label: 'Employee Performance',
    icon: User,
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  },
  TEAM: {
    label: 'Team Performance',
    icon: Users,
    badge:
      'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  },
  PROJECT: {
    label: 'Project Performance',
    icon: FolderKanban,
    badge:
      'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  },
  DEPARTMENT: {
    label: 'Department Performance',
    icon: Building2,
    badge:
      'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  },
  COMPANY: {
    label: 'Company Performance',
    icon: Layers,
    badge:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
};

export const PerformanceOverviewTab: React.FC<{
  overview: PerformanceOverviewResponse;
  onSelectLevel: (level: PerformanceLevel) => void;
}> = ({ overview, onSelectLevel }) => {
  const {
    personalSummary,
    levelSummaries,
    activeCycles,
    recentGoals,
    rolePerspective,
  } = overview;

  const availablePerspectives: Array<{
    key: DashboardPerspective;
    label: string;
  }> = [{ key: 'EMPLOYEE', label: 'Employee View' }];

  if (rolePerspective.isTeamHead || rolePerspective.isOrgAdmin) {
    availablePerspectives.push({ key: 'TEAM_HEAD', label: 'Team Head' });
  }
  if (rolePerspective.isProjectManager || rolePerspective.isOrgAdmin) {
    availablePerspectives.push({
      key: 'PROJECT_MANAGER',
      label: 'Project Manager',
    });
  }
  if (rolePerspective.isDepartmentHead || rolePerspective.isOrgAdmin) {
    availablePerspectives.push({
      key: 'DEPARTMENT_HEAD',
      label: 'Department Head',
    });
  }
  if (rolePerspective.isOrgAdmin) {
    availablePerspectives.push({
      key: 'COMPANY_EXEC',
      label: 'CEO / Executive',
    });
  }

  const [perspective, setPerspective] = useState<DashboardPerspective>(
    rolePerspective.isOrgAdmin
      ? 'COMPANY_EXEC'
      : rolePerspective.isDepartmentHead
        ? 'DEPARTMENT_HEAD'
        : rolePerspective.isProjectManager
          ? 'PROJECT_MANAGER'
          : rolePerspective.isTeamHead
            ? 'TEAM_HEAD'
            : 'EMPLOYEE',
  );
  const [drillGoalId, setDrillGoalId] = useState<string | null>(null);

  const { data: roleDashboard } = useQuery({
    queryKey: ['performance-role-dashboard', perspective],
    queryFn: async () => (await getRoleDashboard(perspective)).data.dashboard,
  });

  return (
    <div className="space-y-6">
      {/* Role Perspective Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
          {availablePerspectives.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPerspective(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                perspective === p.key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {roleDashboard?.lastReview?.managerOverallScore && (
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-lg">
            Last Review Rating:{' '}
            <strong className="text-blue-600 dark:text-blue-400">
              {roleDashboard.lastReview.managerOverallScore}/5
            </strong>
          </span>
        )}
      </div>
      {/* Personal Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>My Goal Achievement</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {personalSummary.goalAchievement}%
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Weighted progress across your goals
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Active Goals</span>
            <Target className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {personalSummary.activeGoalsCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Currently in progress
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>My KPIs On Track</span>
            <Layers className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {personalSummary.onTrackKpisCount} / {personalSummary.totalKpisCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Meeting or exceeding target
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Active Review Cycles</span>
            <Calendar className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {activeCycles.length}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {activeCycles[0]?.name ?? 'No active cycle'}
          </p>
        </div>
      </div>

      {/* 5 Connected Performance Levels */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">
          5 Connected Performance Levels
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {levelSummaries.map((item) => {
            const meta = LEVEL_META[item.level];
            const Icon = meta.icon;
            return (
              <button
                key={item.level}
                type="button"
                onClick={() => onSelectLevel(item.level)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl p-4 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${meta.badge}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.level}
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.avgProgress}%
                  </span>
                </div>
                <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(100, item.avgProgress)}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{item.totalGoals} goals</span>
                  <span>
                    {item.onTrackKpis}/{item.totalKpis} KPIs OK
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Company Executive Department Comparison */}
      {perspective === 'COMPANY_EXEC' &&
        roleDashboard?.departmentComparisons && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Department Performance Comparison
              </h3>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {roleDashboard.departmentComparisons.map((dept) => (
                <div
                  key={dept.id}
                  className="px-5 py-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {dept.name}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      ({dept.headcount} staff · {dept.goalsCount} goals)
                    </span>
                  </div>
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {dept.avgProgress}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Recent Goals */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent Goals & Alignment
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click any goal to drill down
          </span>
        </div>
        {recentGoals.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No goals found yet. Switch to Goals & Objectives to create your
            first goal.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {recentGoals.map((goal) => (
              <button
                key={goal.id}
                type="button"
                onClick={() => setDrillGoalId(goal.id)}
                className="w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${LEVEL_META[goal.level].badge}`}
                    >
                      {goal.level}
                    </span>
                    <span className="font-medium text-sm text-slate-900 dark:text-white">
                      {goal.title}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Owner: {goal.owner?.name ?? '—'}
                    {goal.kpis ? ` · ${goal.kpis.length} KPIs` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-28 bg-slate-100 dark:bg-slate-800 rounded-full h-2">
                    <div
                      className="bg-emerald-500 h-2 rounded-full"
                      style={{
                        width: `${Math.min(100, Number(goal.progressPercent))}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 w-12 text-right">
                    {Number(goal.progressPercent)}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <GoalDrillDownDrawer
        goalId={drillGoalId}
        onClose={() => setDrillGoalId(null)}
        onNavigateGoal={(id) => setDrillGoalId(id)}
      />
    </div>
  );
};
