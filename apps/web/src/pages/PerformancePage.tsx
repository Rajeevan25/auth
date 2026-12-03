import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  ClipboardCheck,
  FolderKanban,
  Layers,
  LayoutDashboard,
  MessageSquare,
  PieChart,
  Settings,
  Sliders,
  Target,
  User,
  Users,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { PerformanceOverviewTab } from '../components/performance/PerformanceOverviewTab';
import { PerformanceGoalsTab } from '../components/performance/PerformanceGoalsTab';
import { PerformanceKpisTab } from '../components/performance/PerformanceKpisTab';
import { PerformanceCyclesTab } from '../components/performance/PerformanceCyclesTab';
import { PerformanceAssessmentsTab } from '../components/performance/PerformanceAssessmentsTab';
import { PerformanceFeedbackTab } from '../components/performance/PerformanceFeedbackTab';
import { PerformanceCompetenciesTab } from '../components/performance/PerformanceCompetenciesTab';
import { PerformanceDevelopmentTab } from '../components/performance/PerformanceDevelopmentTab';
import { PerformancePipTab } from '../components/performance/PerformancePipTab';
import {
  PerformanceAnalyticsTab,
  PerformanceCalibrationTab,
  PerformanceSettingsTab,
} from '../components/performance/PerformanceGovernanceTab';
import { getPerformanceOverview } from '../lib/performance-api';
import { useAuth } from '../hooks/useAuth';
import type { PerformanceLevel } from '../types';

type PerformanceTabKey =
  | 'overview'
  | 'goals'
  | 'kpis'
  | 'employee'
  | 'team'
  | 'project'
  | 'department'
  | 'company'
  | 'cycles'
  | 'assessments'
  | 'feedback'
  | 'competencies'
  | 'development'
  | 'pip'
  | 'calibration'
  | 'analytics'
  | 'settings';

const LEVEL_TAB_MAP: Record<PerformanceLevel, PerformanceTabKey> = {
  EMPLOYEE: 'employee',
  TEAM: 'team',
  PROJECT: 'project',
  DEPARTMENT: 'department',
  COMPANY: 'company',
};

export const PerformancePage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    (searchParams.get('tab') as PerformanceTabKey) || 'overview';

  const setTab = (tab: PerformanceTabKey) => {
    setSearchParams({ tab });
  };

  const { data: overview, isLoading } = useQuery({
    queryKey: ['performance-overview'],
    queryFn: async () => {
      const res = await getPerformanceOverview();
      return res.data.overview;
    },
  });

  const isOrgAdmin = Boolean(
    overview?.rolePerspective.isOrgAdmin ||
      (user && ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'].includes(user.role)),
  );
  const canManageCycles = Boolean(
    user &&
      ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(
        user.role,
      ),
  );
  const isTeamHead = Boolean(
    overview?.rolePerspective.isTeamHead ||
      (user && ['TEAM_LEAD', 'MANAGER'].includes(user.role)) ||
      isOrgAdmin,
  );
  const isProjectManager = Boolean(
    overview?.rolePerspective.isProjectManager ||
      (user && user.role === 'MANAGER') ||
      isOrgAdmin,
  );
  const isDepartmentHead = Boolean(
    overview?.rolePerspective.isDepartmentHead ||
      (user && user.role === 'MANAGER') ||
      isOrgAdmin,
  );
  const canInitiatePip = Boolean(
    user &&
      [
        'SUPER_ADMIN',
        'ADMIN',
        'HR_MANAGER',
        'HR_EXECUTIVE',
        'MANAGER',
        'TEAM_LEAD',
      ].includes(user.role),
  );

  const tabs: Array<{
    key: PerformanceTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      key: 'goals',
      label: canInitiatePip ? 'Goals & Objectives' : 'My Goals',
      icon: Target,
    },
    {
      key: 'kpis',
      label: canInitiatePip ? 'KPIs & Scorecards' : 'My KPIs',
      icon: BarChart3,
    },
    ...(canInitiatePip
      ? [{ key: 'employee' as const, label: 'Employee', icon: User }]
      : []),
    ...(isTeamHead
      ? [{ key: 'team' as const, label: 'Team', icon: Users }]
      : []),
    ...(isProjectManager
      ? [{ key: 'project' as const, label: 'Project', icon: FolderKanban }]
      : []),
    ...(isDepartmentHead
      ? [{ key: 'department' as const, label: 'Department', icon: Building2 }]
      : []),
    ...(isOrgAdmin
      ? [{ key: 'company' as const, label: 'Company', icon: Layers }]
      : []),
    ...(canManageCycles
      ? [{ key: 'cycles' as const, label: 'Review Cycles', icon: Calendar }]
      : []),
    { key: 'assessments', label: 'Assessments', icon: ClipboardCheck },
    { key: 'feedback', label: 'Feedback & 360°', icon: MessageSquare },
    { key: 'competencies', label: 'Competencies', icon: Award },
    { key: 'development', label: 'Development Plans', icon: BookOpen },
    ...(canInitiatePip
      ? [
          {
            key: 'pip' as const,
            label: 'Performance Improvement',
            icon: AlertTriangle,
          },
        ]
      : []),
    ...(canManageCycles
      ? [{ key: 'calibration' as const, label: 'Calibration', icon: Sliders }]
      : []),
    ...(isDepartmentHead || canManageCycles
      ? [
          {
            key: 'analytics' as const,
            label: 'Reports & Analytics',
            icon: PieChart,
          },
        ]
      : []),
    ...(canManageCycles
      ? [{ key: 'settings' as const, label: 'Settings', icon: Settings }]
      : []),
  ];

  const effectiveTab: PerformanceTabKey = tabs.some((t) => t.key === activeTab)
    ? activeTab
    : 'overview';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Performance Management
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Measure and align performance across Employee, Team, Project,
                Department, and Company levels.
              </p>
            </div>

            {/* Tab Navigation */}
            <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
              <nav className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = effectiveTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Tab Content */}
            {effectiveTab === 'overview' && (
              <>
                {isLoading || !overview ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Loading performance overview...
                  </div>
                ) : (
                  <PerformanceOverviewTab
                    overview={overview}
                    onSelectLevel={(lvl) => setTab(LEVEL_TAB_MAP[lvl])}
                  />
                )}
              </>
            )}
            {effectiveTab === 'goals' && <PerformanceGoalsTab />}
            {effectiveTab === 'kpis' && <PerformanceKpisTab />}
            {effectiveTab === 'employee' && (
              <PerformanceGoalsTab fixedLevel="EMPLOYEE" />
            )}
            {effectiveTab === 'team' && <PerformanceGoalsTab fixedLevel="TEAM" />}
            {effectiveTab === 'project' && (
              <PerformanceGoalsTab fixedLevel="PROJECT" />
            )}
            {effectiveTab === 'department' && (
              <PerformanceGoalsTab fixedLevel="DEPARTMENT" />
            )}
            {effectiveTab === 'company' && (
              <PerformanceGoalsTab fixedLevel="COMPANY" />
            )}
            {effectiveTab === 'cycles' && (
              <PerformanceCyclesTab canManage={canManageCycles} />
            )}
            {effectiveTab === 'assessments' && <PerformanceAssessmentsTab />}
            {effectiveTab === 'feedback' && <PerformanceFeedbackTab />}
            {effectiveTab === 'competencies' && (
              <PerformanceCompetenciesTab canManage={canManageCycles} />
            )}
            {effectiveTab === 'development' && <PerformanceDevelopmentTab />}
            {effectiveTab === 'pip' && (
              <PerformancePipTab canInitiate={canInitiatePip} />
            )}
            {effectiveTab === 'calibration' && canManageCycles && (
              <PerformanceCalibrationTab />
            )}
            {effectiveTab === 'analytics' && <PerformanceAnalyticsTab />}
            {effectiveTab === 'settings' && (
              <PerformanceSettingsTab canManage={canManageCycles} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
