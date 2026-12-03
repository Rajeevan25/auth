import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  ExternalLink,
  Kanban,
  LayoutDashboard,
  Mail,
  MonitorPlay,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { RecruitmentOverviewTab } from '../components/recruitment/RecruitmentOverviewTab';
import { RecruitmentPositionsTab } from '../components/recruitment/RecruitmentPositionsTab';
import { RecruitmentRequisitionsTab } from '../components/recruitment/RecruitmentRequisitionsTab';
import { RecruitmentVacanciesTab } from '../components/recruitment/RecruitmentVacanciesTab';
import { RecruitmentCandidatesTab } from '../components/recruitment/RecruitmentCandidatesTab';
import { RecruitmentApplicationsTab } from '../components/recruitment/RecruitmentApplicationsTab';
import { RecruitmentPipelineTab } from '../components/recruitment/RecruitmentPipelineTab';
import { RecruitmentCommunicationTab } from '../components/recruitment/RecruitmentCommunicationTab';
import { RecruitmentInterviewsTab } from '../components/recruitment/RecruitmentInterviewsTab';
import { RecruitmentInterviewersTab } from '../components/recruitment/RecruitmentInterviewersTab';
import { RecruitmentPlatformsTab } from '../components/recruitment/RecruitmentPlatformsTab';
import { RecruitmentQuestionBankTab } from '../components/recruitment/RecruitmentQuestionBankTab';
import { RecruitmentAssessmentsTab } from '../components/recruitment/RecruitmentAssessmentsTab';
import { RecruitmentSelectionTab } from '../components/recruitment/RecruitmentSelectionTab';
import { RecruitmentOffersTab } from '../components/recruitment/RecruitmentOffersTab';
import { RecruitmentHandoverTab } from '../components/recruitment/RecruitmentHandoverTab';
import { RecruitmentAnalyticsTab } from '../components/recruitment/RecruitmentAnalyticsTab';
import { RecruitmentSettingsTab } from '../components/recruitment/RecruitmentSettingsTab';
import {
  getRecruitmentLookups,
  getRecruitmentOverview,
} from '../lib/recruitment-api';
import { useAuth } from '../hooks/useAuth';

export type RecruitmentTabKey =
  | 'overview'
  | 'positions'
  | 'requisitions'
  | 'vacancies'
  | 'candidates'
  | 'applications'
  | 'pipeline'
  | 'interviews'
  | 'interviewers'
  | 'platforms'
  | 'questions'
  | 'assessments'
  | 'selection'
  | 'offers'
  | 'communication'
  | 'handover'
  | 'analytics'
  | 'settings';

const UPCOMING_PHASE_INFO: Partial<
  Record<RecruitmentTabKey, { phase: string; description: string }>
> = {};

export const RecruitmentPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as RecruitmentTabKey) || 'overview';

  const setTab = (tab: RecruitmentTabKey) => {
    setSearchParams({ tab });
  };

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['recruitment-overview'],
    queryFn: async () => (await getRecruitmentOverview()).data.overview,
  });

  const { data: lookups } = useQuery({
    queryKey: ['recruitment-lookups'],
    queryFn: async () => (await getRecruitmentLookups()).data,
  });

  const role = user?.role ?? 'EMPLOYEE';
  const isHrAdmin = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(role);
  const isHrOps = [...['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'RECRUITER']].includes(role);
  const isManagerOrHead = ['MANAGER', 'TEAM_LEAD', 'FINANCE_MANAGER'].includes(role);

  const tabs: Array<{
    key: RecruitmentTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    ...(isHrOps || isManagerOrHead
      ? [
          { key: 'positions' as const, label: 'Positions', icon: Building2 },
          { key: 'requisitions' as const, label: 'Hiring Requisitions', icon: ClipboardList },
          { key: 'vacancies' as const, label: 'Job Vacancies', icon: Briefcase },
        ]
      : []),
    ...(isHrOps || role === 'MANAGER'
      ? [
          { key: 'candidates' as const, label: 'Candidates', icon: Users },
          { key: 'applications' as const, label: 'Applications', icon: FileText },
          { key: 'pipeline' as const, label: 'Recruitment Pipeline', icon: Kanban },
        ]
      : []),
    { key: 'interviews', label: 'Interview Schedule', icon: Calendar },
    ...(isHrOps
      ? [
          { key: 'interviewers' as const, label: 'Interviewers', icon: UserCheck },
          { key: 'platforms' as const, label: 'Interview Platforms', icon: MonitorPlay },
        ]
      : []),
    { key: 'questions', label: 'Question Bank', icon: BookOpen },
    { key: 'assessments', label: 'Assessments & Feedback', icon: ClipboardCheck },
    ...(isHrOps || isManagerOrHead
      ? [
          { key: 'selection' as const, label: 'Selection & Decisions', icon: CheckSquare },
          { key: 'offers' as const, label: 'Offer Management', icon: Award },
        ]
      : []),
    ...(isHrOps
      ? [
          { key: 'communication' as const, label: 'Communication', icon: Mail },
          { key: 'handover' as const, label: 'Onboarding Handover', icon: FileCheck2 },
        ]
      : []),
    ...(isHrAdmin || role === 'FINANCE_MANAGER'
      ? [
          { key: 'analytics' as const, label: 'Reports & Analytics', icon: BarChart3 },
          { key: 'settings' as const, label: 'Settings & Integrations', icon: Settings },
        ]
      : []),
  ];

  const effectiveTab = tabs.some((t) => t.key === activeTab) ? activeTab : 'overview';
  const upcoming = UPCOMING_PHASE_INFO[effectiveTab];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Recruitment Management
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  End-to-end workforce planning, hiring requisitions, vacancies, candidate pipeline, interviews, offers, and onboarding handover.
                </p>
              </div>
              <a
                href="/careers"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Open Career Portal
              </a>
            </div>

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

            {effectiveTab === 'overview' && (
              <RecruitmentOverviewTab
                overview={overview}
                isLoading={overviewLoading}
                onNavigateTab={(t) => setTab(t)}
              />
            )}
            {effectiveTab === 'positions' && (
              <RecruitmentPositionsTab lookups={lookups} canManage={isHrAdmin} />
            )}
            {effectiveTab === 'requisitions' && (
              <RecruitmentRequisitionsTab
                lookups={lookups}
                userRole={role}
                userId={user?.id ?? ''}
              />
            )}
            {effectiveTab === 'vacancies' && (
              <RecruitmentVacanciesTab lookups={lookups} canManage={isHrOps} />
            )}
            {effectiveTab === 'candidates' && (
              <RecruitmentCandidatesTab canManage={isHrOps} />
            )}
            {effectiveTab === 'applications' && (
              <RecruitmentApplicationsTab canManage={isHrOps} />
            )}
            {effectiveTab === 'pipeline' && (
              <RecruitmentPipelineTab canManage={isHrOps} />
            )}
            {effectiveTab === 'communication' && (
              <RecruitmentCommunicationTab canManage={isHrOps} />
            )}
            {effectiveTab === 'interviews' && (
              <RecruitmentInterviewsTab canManage={isHrOps} />
            )}
            {effectiveTab === 'interviewers' && (
              <RecruitmentInterviewersTab lookups={lookups} canManage={isHrOps} />
            )}
            {effectiveTab === 'platforms' && (
              <RecruitmentPlatformsTab canManage={isHrAdmin} />
            )}
            {effectiveTab === 'questions' && (
              <RecruitmentQuestionBankTab canManage={isHrOps} />
            )}
            {effectiveTab === 'assessments' && (
              <RecruitmentAssessmentsTab userId={user?.id ?? ''} />
            )}
            {effectiveTab === 'selection' && (
              <RecruitmentSelectionTab canDecide={isHrOps || role === 'MANAGER'} />
            )}
            {effectiveTab === 'offers' && (
              <RecruitmentOffersTab canManage={isHrOps} />
            )}
            {effectiveTab === 'handover' && (
              <RecruitmentHandoverTab canManage={isHrOps} />
            )}
            {effectiveTab === 'analytics' && (
              <RecruitmentAnalyticsTab canManageExpenses={isHrAdmin || role === 'FINANCE_MANAGER'} />
            )}
            {effectiveTab === 'settings' && (
              <RecruitmentSettingsTab canConfigure={isHrAdmin} />
            )}
            {upcoming && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Scheduled for {upcoming.phase}
                </span>
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  {tabs.find((t) => t.key === effectiveTab)?.label}
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">
                  {upcoming.description}
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
