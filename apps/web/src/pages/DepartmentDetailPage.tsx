import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Building2,
  Edit2,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  getDepartmentDashboard,
  getDepartmentRequests,
} from '../lib/departments-api';
import { getDepartmentById } from '../lib/hrm-api';
import type { Department, OrgMember } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { DepartmentAnnouncementsTab } from '../components/departments/DepartmentAnnouncementsTab';
import { DepartmentApprovalsTab } from '../components/departments/DepartmentApprovalsTab';
import { DepartmentEmployeesTab } from '../components/departments/DepartmentEmployeesTab';
import { DepartmentFormModal } from '../components/departments/DepartmentFormModal';
import { DepartmentOverviewTab } from '../components/departments/DepartmentOverviewTab';
import { DepartmentProjectsTab } from '../components/departments/DepartmentProjectsTab';
import { DepartmentReportsTab } from '../components/departments/DepartmentReportsTab';
import { DepartmentWorkloadTab } from '../components/departments/DepartmentWorkloadTab';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { useWorkAccess } from '../hooks/useWorkAccess';
import { ROUTE_ROLES } from '../routes/routeAccess';

type DepartmentTabKey =
  | 'overview'
  | 'employees'
  | 'projects'
  | 'workload'
  | 'approvals'
  | 'announcements'
  | 'reports';

const STRUCTURE_MANAGE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'];

export const DepartmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const workAccess = useWorkAccess();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DepartmentTabKey>('overview');
  const [showEditModal, setShowEditModal] = useState(false);

  const canViewProfile = me ? ROUTE_ROLES.usersDirectory.includes(me.role) : false;
  const canEditStructure = me ? STRUCTURE_MANAGE_ROLES.includes(me.role) : false;

  const deptQuery = useQuery({
    queryKey: ['department', id],
    enabled: Boolean(id),
    queryFn: () => getDepartmentById(id!).then((r) => r.data.department),
  });

  const dept: Department | undefined = deptQuery.data;
  const members: OrgMember[] = useMemo(() => dept?.users ?? [], [dept]);

  const isAdmin = workAccess.isAdmin;
  const isDeptHeadOrAdmin = Boolean(
    isAdmin || workAccess.isDeptHead(id) || (dept?.headId && dept.headId === me?.id),
  );
  const isOwnDepartment = Boolean(
    isDeptHeadOrAdmin || (id && workAccess.departmentId === id),
  );

  const pendingApprovalsQuery = useQuery({
    queryKey: ['department-requests', id],
    enabled: Boolean(id) && isDeptHeadOrAdmin,
    queryFn: () => getDepartmentRequests(id!, 'PENDING').then((r) => r.data),
  });

  const dashboardQuery = useQuery({
    queryKey: ['department-dashboard', id],
    enabled: Boolean(id) && isOwnDepartment,
    queryFn: () => getDepartmentDashboard(id!).then((r) => r.data),
  });

  const pendingCount =
    (pendingApprovalsQuery.data?.pendingProjectApprovals.length ?? 0) +
    (pendingApprovalsQuery.data?.requests.length ?? 0);

  const tabs: Array<{
    key: DepartmentTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      key: 'overview',
      label: isOwnDepartment ? 'Overview & Objectives' : 'Overview',
      icon: LayoutDashboard,
    },
    { key: 'employees', label: `Directory (${members.length})`, icon: Users },
    ...(isDeptHeadOrAdmin
      ? [
          { key: 'projects' as const, label: 'Projects & Budgets', icon: FolderKanban },
          { key: 'workload' as const, label: 'Workload & Performance', icon: BarChart3 },
          {
            key: 'approvals' as const,
            label: 'Approvals & Requests',
            icon: ShieldCheck,
            badge: pendingCount > 0 ? pendingCount : undefined,
          },
        ]
      : []),
    ...(isOwnDepartment
      ? [{ key: 'announcements' as const, label: 'Announcements & Calendar', icon: Megaphone }]
      : []),
    ...(isDeptHeadOrAdmin
      ? [{ key: 'reports' as const, label: 'Reports', icon: FileSpreadsheet }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div>
            <Link
              to="/departments"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Departments
            </Link>
          </div>

          {deptQuery.isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center py-24">
              <LoadingSpinner size="lg" />
            </div>
          ) : deptQuery.isError || !dept ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-800 p-8 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-red-500 mx-auto" />
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Department not found
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Could not load details for this department.
              </p>
            </div>
          ) : (
            <>
              {/* Header Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {dept.name}
                    </h1>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {dept.code}
                    </span>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        dept.isActive
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      }`}
                    >
                      {dept.isActive ? 'Active' : 'Inactive'}
                    </span>
                    {isDeptHeadOrAdmin && (
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {dept.headId === me?.id ? 'You are Department Head' : 'Admin Access'}
                      </span>
                    )}
                  </div>

                  {canEditStructure && (
                    <button
                      type="button"
                      onClick={() => setShowEditModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition self-start sm:self-auto"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit Department
                    </button>
                  )}
                </div>

                {dept.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{dept.description}</p>
                )}
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                        active
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                      {tab.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-white text-brand-700'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Operational Dashboard Strip */}
              {dashboardQuery.data && (
                <div
                  className={`grid gap-3 ${
                    isDeptHeadOrAdmin ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-[11px] font-semibold text-slate-500">Employees</div>
                    <div className="text-2xl font-extrabold mt-0.5">
                      {dashboardQuery.data.people.totalActiveEmployees}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {dashboardQuery.data.people.onLeaveToday} on leave ·{' '}
                      {dashboardQuery.data.people.newJoiners} new
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-[11px] font-semibold text-slate-500">Active Projects</div>
                    <div className="text-2xl font-extrabold mt-0.5">
                      {dashboardQuery.data.projects.activeProjects}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {dashboardQuery.data.projects.onTrackCount} on track ·{' '}
                      {dashboardQuery.data.projects.atRiskCount} at risk ·{' '}
                      {dashboardQuery.data.projects.delayedCount} delayed
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-[11px] font-semibold text-slate-500">Open Tasks</div>
                    <div className="text-2xl font-extrabold mt-0.5">
                      {dashboardQuery.data.tasks.openTasks}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {dashboardQuery.data.tasks.inReviewTasks} in review ·{' '}
                      {dashboardQuery.data.tasks.blockedTasks} blocked
                    </div>
                  </div>
                  {isDeptHeadOrAdmin && (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                      <div className="text-[11px] font-semibold text-slate-500">Attention Needed</div>
                      <div className="text-2xl font-extrabold text-amber-600 mt-0.5">
                        {dashboardQuery.data.attention.overdueTasks +
                          dashboardQuery.data.attention.overallocatedEmployees}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {dashboardQuery.data.attention.overdueTasks} overdue ·{' '}
                        {dashboardQuery.data.attention.overallocatedEmployees} overallocated
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab Content */}
              {activeTab === 'overview' && (
                <DepartmentOverviewTab
                  department={dept}
                  canManageObjectives={isDeptHeadOrAdmin}
                  canViewOperations={isOwnDepartment}
                  canViewFinancials={
                    isDeptHeadOrAdmin ||
                    me?.role === 'FINANCE_MANAGER' ||
                    me?.role === 'FINANCE_EXECUTIVE'
                  }
                />
              )}
              {activeTab === 'employees' && (
                <DepartmentEmployeesTab
                  departmentId={dept.id}
                  members={members}
                  canViewProfile={canViewProfile}
                  canViewWorkload={isDeptHeadOrAdmin}
                />
              )}
              {activeTab === 'projects' && (
                <DepartmentProjectsTab
                  departmentId={dept.id}
                  canAssignManager={isDeptHeadOrAdmin}
                />
              )}
              {activeTab === 'workload' && <DepartmentWorkloadTab departmentId={dept.id} />}
              {activeTab === 'approvals' && (
                <DepartmentApprovalsTab
                  departmentId={dept.id}
                  budgetCurrency={dept.budgetCurrency ?? 'LKR'}
                  isDeptHeadOrAdmin={isDeptHeadOrAdmin}
                  currentUserId={me?.id}
                />
              )}
              {activeTab === 'announcements' && (
                <DepartmentAnnouncementsTab
                  departmentId={dept.id}
                  canPost={isDeptHeadOrAdmin}
                />
              )}
              {activeTab === 'reports' && <DepartmentReportsTab departmentId={dept.id} />}
            </>
          )}
        </main>
      </div>

      {showEditModal && dept && (
        <DepartmentFormModal dept={dept} onClose={() => setShowEditModal(false)} />
      )}
    </div>
  );
};
