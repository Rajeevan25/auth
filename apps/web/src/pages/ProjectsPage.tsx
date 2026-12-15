import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, FolderKanban, Plus, Search, Users } from 'lucide-react';
import { getDepartments } from '../lib/hrm-api';
import { getProjects } from '../lib/projects-api';
import type { ProjectStatus, WorkPriority } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  formatMoney,
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
  PROJECT_STATUS_STYLE,
} from '../components/departments/department-ui.utils';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { useAuth } from '../hooks/useAuth';
import { useWorkAccess } from '../hooks/useWorkAccess';

const CREATE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'HR_MANAGER', 'FINANCE_MANAGER'];

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const workAccess = useWorkAccess();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'mine' | 'managed' | 'pending_approval'>('all');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<WorkPriority | ''>('');
  const [deptFilter, setDeptFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const canCreate = Boolean(
    workAccess.isAdmin ||
      workAccess.headedDepartmentIds.length > 0 ||
      workAccess.can('project.create') ||
      (me && CREATE_ROLES.includes(me.role)),
  );
  const canViewFinancials = Boolean(
    workAccess.isAdmin ||
      workAccess.headedDepartmentIds.length > 0 ||
      workAccess.leadership.some((l) => l.scope === 'PROJECT') ||
      (me && ['FINANCE_MANAGER', 'FINANCE_EXECUTIVE', 'HR_MANAGER'].includes(me.role)),
  );
  const isEmployeeOnly = !canViewFinancials;

  const projectsQuery = useQuery({
    queryKey: ['projects', scope, statusFilter, priorityFilter, deptFilter, search],
    queryFn: () =>
      getProjects({
        scope,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        departmentId: deptFilter || undefined,
        search: search || undefined,
      }).then((r) => r.data.projects),
  });

  const deptsQuery = useQuery({
    queryKey: ['departments', 'filter-list'],
    queryFn: () => getDepartments({ isActive: true }).then((r) => r.data.departments ?? []),
  });

  const projects = projectsQuery.data ?? [];
  const activeCount = projects.filter((p) =>
    ['ACTIVE', 'IN_PROGRESS', 'TESTING_REVIEW'].includes(p.status),
  ).length;
  const assignedCount = projects.filter((p) => p.isAssigned !== false).length;
  const pendingCount = projects.filter((p) => p.status === 'PENDING_APPROVAL').length;
  const completedCount = projects.filter((p) => p.status === 'COMPLETED').length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Projects</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Cross-department initiatives, lifecycle governance, milestones, and delivery
              </p>
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Project
              </button>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Total Shown</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {projects.length}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Active / In Progress</div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {activeCount}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">
                {isEmployeeOnly ? 'My Assigned' : 'Pending Approval'}
              </div>
              <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                {isEmployeeOnly ? assignedCount : pendingCount}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Completed</div>
              <div className="text-xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
                {completedCount}
              </div>
            </div>
          </div>

          {/* Scope Tabs & Filters */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(isEmployeeOnly
                ? ([
                    { key: 'all', label: 'All Projects' },
                    { key: 'mine', label: 'My Projects' },
                  ] as const)
                : ([
                    { key: 'all', label: 'All Projects' },
                    { key: 'mine', label: 'My Projects' },
                    { key: 'managed', label: 'Managed / Headed' },
                    { key: 'pending_approval', label: 'Pending Approval' },
                  ] as const)
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setScope(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    scope === tab.key
                      ? 'bg-brand-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Search code or name…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {!isEmployeeOnly && (
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="">All Departments</option>
                  {(deptsQuery.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              )}

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | '')}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PLANNING">Planning</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="ACTIVE">Active</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="TESTING_REVIEW">Testing / Review</option>
                <option value="COMPLETED">Completed</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as WorkPriority | '')}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>

          {/* Projects List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            {projectsQuery.isLoading ? (
              <div className="py-20 flex justify-center">
                <LoadingSpinner size="lg" />
              </div>
            ) : projects.length === 0 ? (
              <div className="py-20 text-center text-sm text-slate-500">No projects found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="text-left px-5 py-3 font-semibold">Project</th>
                      {!isEmployeeOnly && (
                        <th className="text-left px-5 py-3 font-semibold">Department</th>
                      )}
                      <th className="text-left px-5 py-3 font-semibold hidden md:table-cell">PM</th>
                      {!isEmployeeOnly && (
                        <th className="text-left px-5 py-3 font-semibold">Priority</th>
                      )}
                      {!isEmployeeOnly && (
                        <th className="text-left px-5 py-3 font-semibold">Status</th>
                      )}
                      {canViewFinancials && (
                        <th className="text-left px-5 py-3 font-semibold hidden lg:table-cell">
                          Budget
                        </th>
                      )}
                      <th className="text-left px-5 py-3 font-semibold hidden sm:table-cell">
                        Target Date
                      </th>
                      {!isEmployeeOnly && (
                        <th className="text-left px-5 py-3 font-semibold">Progress</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {projects.map((p) => {
                      const currency = p.owningDepartment?.budgetCurrency ?? 'LKR';
                      const isSummaryOnly = Boolean(p.isSummaryOnly);
                      return (
                        <tr
                          key={p.id}
                          onClick={() => {
                            if (!isSummaryOnly) {
                              navigate(`/projects/${p.id}`);
                            }
                          }}
                          className={`transition ${
                            isSummaryOnly
                              ? 'bg-slate-50/40 dark:bg-slate-900/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer'
                          }`}
                        >
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <FolderKanban className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {p.name}
                                  </span>
                                  {isEmployeeOnly && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                        isSummaryOnly
                                          ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                          : 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                                      }`}
                                    >
                                      {isSummaryOnly ? 'Dept Summary' : 'Assigned'}
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-slate-400">{p.code}</div>
                              </div>
                            </div>
                          </td>
                          {!isEmployeeOnly && (
                            <td className="px-5 py-3">
                              <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                {p.owningDepartment?.code ?? '—'}
                              </div>
                              {p.participatingDepartments.length > 0 && (
                                <div className="text-[10px] text-slate-400">
                                  +{p.participatingDepartments.length} participating
                                </div>
                              )}
                            </td>
                          )}
                          <td className="px-5 py-3 hidden md:table-cell text-slate-700 dark:text-slate-300">
                            {p.projectManager?.name ?? <span className="text-slate-400">—</span>}
                          </td>
                          {!isEmployeeOnly && (
                            <td className="px-5 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLE[p.priority]}`}
                              >
                                {p.priority}
                              </span>
                            </td>
                          )}
                          {!isEmployeeOnly && (
                            <td className="px-5 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PROJECT_STATUS_STYLE[p.status]}`}
                              >
                                {humanizeEnum(p.status)}
                              </span>
                            </td>
                          )}
                          {canViewFinancials && (
                            <td className="px-5 py-3 hidden lg:table-cell">
                              {formatMoney(p.budget, currency)}
                            </td>
                          )}
                          <td className="px-5 py-3 hidden sm:table-cell text-slate-500">
                            {formatShortDate(p.targetDate)}
                          </td>
                          {!isEmployeeOnly && (
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">
                                  {p.completedTasks}/{p.totalTasks}
                                </span>
                                <span className="text-slate-400 inline-flex items-center gap-1">
                                  <Users className="w-3 h-3" />
                                  {p._count.teams}
                                </span>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {showCreateModal && (
        <ProjectFormModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(id) => navigate(`/projects/${id}`)}
        />
      )}
    </div>
  );
};
