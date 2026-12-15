import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FolderKanban, Plus, Search, Users } from 'lucide-react';
import { getProjects } from '../lib/projects-api';
import { getTeams } from '../lib/teams-api';
import type { TeamStatus } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { humanizeEnum } from '../components/departments/department-ui.utils';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { TeamFormModal } from '../components/teams/TeamFormModal';
import { useAuth } from '../hooks/useAuth';
import { useWorkAccess } from '../hooks/useWorkAccess';

const TEAM_CREATE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'HR_MANAGER', 'FINANCE_MANAGER'];

const TEAM_STATUS_STYLE: Record<TeamStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  PAUSED: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  COMPLETED: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  DISBANDED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
};

export const TeamsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const workAccess = useWorkAccess();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [scope, setScope] = useState<'all' | 'headed' | 'mine'>('all');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<TeamStatus | ''>('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const canCreate = Boolean(
    workAccess.isAdmin ||
      workAccess.isProjectManager ||
      workAccess.headedDepartmentIds.length > 0 ||
      workAccess.can('project.team.create') ||
      (me && TEAM_CREATE_ROLES.includes(me.role)),
  );
  const isEmployeeOnly = Boolean(
    !workAccess.isAdmin &&
      !workAccess.isProjectManager &&
      !workAccess.isTeamLeader &&
      workAccess.headedDepartmentIds.length === 0 &&
      me?.role === 'EMPLOYEE',
  );

  const teamsQuery = useQuery({
    queryKey: ['teams', scope, projectId, status, search],
    queryFn: () =>
      getTeams({
        scope,
        projectId: projectId || undefined,
        status: status || undefined,
        search: search || undefined,
      }).then((r) => r.data.teams),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'team-filter'],
    queryFn: () => getProjects().then((r) => r.data.projects),
  });

  const teams = teamsQuery.data ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Project Teams
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Team capacity, workload distribution, timesheets, and PM progress reports
              </p>
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Team
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(isEmployeeOnly
                ? ([
                    { key: 'all', label: 'All Teams' },
                    { key: 'mine', label: 'My Teams' },
                  ] as const)
                : ([
                    { key: 'all', label: 'All Teams' },
                    { key: 'headed', label: 'Teams I Head' },
                    { key: 'mine', label: 'My Teams' },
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Search team or project…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">All Projects</option>
                {(projectsQuery.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>

              {!isEmployeeOnly && (
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TeamStatus | '')}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PAUSED">Paused</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DISBANDED">Disbanded</option>
                </select>
              )}
            </div>
          </div>

          {teamsQuery.isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-20 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : teams.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-20 text-center text-sm text-slate-500">
              No project teams found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => {
                const isSummaryOnly = Boolean(t.isSummaryOnly);
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      if (!isSummaryOnly) {
                        navigate(`/teams/${t.id}`);
                      }
                    }}
                    className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 transition ${
                      isSummaryOnly
                        ? 'opacity-90'
                        : 'hover:border-brand-400 dark:hover:border-brand-600 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {t.code}
                          </span>
                          {!isEmployeeOnly && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${TEAM_STATUS_STYLE[t.status]}`}
                            >
                              {humanizeEnum(t.status)}
                            </span>
                          )}
                          {isEmployeeOnly && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isSummaryOnly
                                  ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  : 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                              }`}
                            >
                              {isSummaryOnly ? 'Dept Summary' : 'Member'}
                            </span>
                          )}
                        </div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">
                          {t.name}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <FolderKanban className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {t.project.code} — {t.project.name}
                      </span>
                    </div>

                    {!isSummaryOnly && t.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {t.description}
                      </p>
                    )}

                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Head: {t.head?.name ?? 'Unassigned'}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {isSummaryOnly
                          ? `${t.memberCount} members`
                          : `${t.memberCount} · ${t.completedTasks}/${t.totalTasks} tasks`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {showCreate && (
        <TeamFormModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => navigate(`/teams/${id}`)}
        />
      )}
    </div>
  );
};
