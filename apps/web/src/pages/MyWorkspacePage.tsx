import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  GitBranch,
  Users,
} from 'lucide-react';
import {
  getMyWorkspaceProjects,
  getMyWorkspaceSubtasks,
  getMyWorkspaceTasks,
  getMyWorkspaceTeams,
  getWorkspaceDashboard,
} from '../lib/workspace-api';
import type { TaskStatus } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
  PROJECT_STATUS_STYLE,
} from '../components/departments/department-ui.utils';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { TASK_STATUS_STYLE, TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';

type WorkspaceTabKey = 'tasks' | 'subtasks' | 'projects' | 'teams';

export const MyWorkspacePage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>('tasks');
  const [taskScope, setTaskScope] = useState<
    'assigned' | 'collaborating' | 'watching' | 'reviewing'
  >('assigned');
  const [taskStatus, setTaskStatus] = useState<TaskStatus | ''>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const dashboardQuery = useQuery({
    queryKey: ['workspace-dashboard'],
    queryFn: () => getWorkspaceDashboard().then((r) => r.data),
  });

  const tasksQuery = useQuery({
    queryKey: ['workspace-my-tasks', taskScope, taskStatus],
    enabled: activeTab === 'tasks',
    queryFn: () =>
      getMyWorkspaceTasks({
        scope: taskScope,
        status: taskStatus || undefined,
      }).then((r) => r.data.tasks),
  });

  const subtasksQuery = useQuery({
    queryKey: ['workspace-my-subtasks'],
    enabled: activeTab === 'subtasks',
    queryFn: () => getMyWorkspaceSubtasks().then((r) => r.data.subtasks),
  });

  const projectsQuery = useQuery({
    queryKey: ['workspace-my-projects'],
    enabled: activeTab === 'projects',
    queryFn: () => getMyWorkspaceProjects().then((r) => r.data.projects),
  });

  const teamsQuery = useQuery({
    queryKey: ['workspace-my-teams'],
    enabled: activeTab === 'teams',
    queryFn: () => getMyWorkspaceTeams().then((r) => r.data.teams),
  });

  const dash = dashboardQuery.data;

  const tabs: Array<{
    key: WorkspaceTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'tasks', label: 'My Tasks', icon: CheckSquare },
    { key: 'subtasks', label: 'My Subtasks', icon: GitBranch },
    { key: 'projects', label: 'My Projects', icon: FolderKanban },
    { key: 'teams', label: 'My Teams', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-6">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              My Workspace
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Personal tasks, subtasks, project allocations, deadlines, and team memberships
            </p>
          </div>

          {/* Employee Work Dashboard */}
          {dashboardQuery.isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-14 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            dash && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">Total Assigned</div>
                    <div className="text-xl font-extrabold mt-1">
                      {dash.metrics.totalAssignedTasks}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">In Progress</div>
                    <div className="text-xl font-extrabold text-cyan-600 dark:text-cyan-400 mt-1">
                      {dash.metrics.inProgressTasks}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">Completed</div>
                    <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                      {dash.metrics.completedTasks}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">Overdue</div>
                    <div className="text-xl font-extrabold text-red-600 dark:text-red-400 mt-1">
                      {dash.metrics.overdueTasks}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">Due Today</div>
                    <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                      {dash.metrics.dueTodayTasks}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-[11px] text-slate-500">Allocation</div>
                    <div
                      className={`text-xl font-extrabold mt-1 inline-flex items-center gap-1 ${
                        dash.metrics.isOverAllocated
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {dash.metrics.isOverAllocated && <AlertTriangle className="w-4 h-4" />}
                      {dash.metrics.totalAllocationPercent}%
                    </div>
                  </div>
                </div>

                {/* Upcoming Deadlines + Project Allocation + Team Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Upcoming Deadlines (7 Days)
                      </h2>
                    </div>
                    {dash.upcomingDeadlines.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">
                        No upcoming deadlines in the next 7 days.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {dash.upcomingDeadlines.map((d) => (
                          <div
                            key={d.id}
                            onClick={() => setSelectedTaskId(d.id)}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 cursor-pointer flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{d.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {d.project.code} · {d.taskCode ?? ''}
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-amber-600 shrink-0">
                              {formatShortDate(d.dueDate)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Project Allocation
                      </h2>
                    </div>
                    {dash.projectAllocation.allocations.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">
                        No active project allocations.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {dash.projectAllocation.allocations.map((a) => (
                          <div key={`${a.projectId}-${a.teamId}`} className="space-y-1 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold truncate">
                                {a.projectCode} · {a.teamName}
                              </span>
                              <span className="font-bold">{a.allocationPercent}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-brand-600 rounded-full"
                                style={{ width: `${Math.min(100, a.allocationPercent)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Team Information
                      </h2>
                    </div>
                    {dash.teams.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No active team memberships.</p>
                    ) : (
                      <div className="space-y-2">
                        {dash.teams.map((t) => (
                          <Link
                            key={t.id}
                            to={`/teams/${t.id}`}
                            className="block p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{t.name}</span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {t.project.code}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Role: {t.roleInTeam} · Head: {t.head?.name ?? '—'} · {t.memberCount}{' '}
                              members
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          )}

          {/* Workspace Tabs */}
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
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* My Tasks */}
          {activeTab === 'tasks' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { key: 'assigned', label: 'Assigned to Me' },
                      { key: 'collaborating', label: 'Collaborating' },
                      { key: 'watching', label: 'Watching' },
                      { key: 'reviewing', label: 'To Review' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setTaskScope(s.key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        taskScope === s.key
                          ? 'bg-slate-900 text-white dark:bg-slate-700'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <select
                  value={taskStatus}
                  onChange={(e) => setTaskStatus(e.target.value as TaskStatus | '')}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="">All Statuses</option>
                  <option value="BACKLOG">Backlog</option>
                  <option value="READY">Ready</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="BLOCKED">Blocked</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="CHANGES_REQUESTED">Changes Requested</option>
                  <option value="APPROVED">Approved</option>
                  <option value="ON_HOLD">On Hold</option>
                </select>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {tasksQuery.isLoading ? (
                  <div className="py-16 flex justify-center">
                    <LoadingSpinner size="lg" />
                  </div>
                ) : (tasksQuery.data ?? []).length === 0 ? (
                  <div className="py-14 text-center text-sm text-slate-500">
                    No tasks found in this view.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="text-left px-5 py-3 font-semibold">Task</th>
                          <th className="text-left px-5 py-3 font-semibold">Project / Team</th>
                          <th className="text-left px-5 py-3 font-semibold">Priority</th>
                          <th className="text-left px-5 py-3 font-semibold">Status</th>
                          <th className="text-left px-5 py-3 font-semibold">Due Date</th>
                          <th className="text-left px-5 py-3 font-semibold">Progress</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {tasksQuery.data!.map((t) => (
                          <tr
                            key={t.id}
                            onClick={() => setSelectedTaskId(t.id)}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                          >
                            <td className="px-5 py-3">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {t.name}
                              </div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {t.taskCode}
                              </div>
                            </td>
                            <td className="px-5 py-3">
                              {t.project.code} {t.team ? `· ${t.team.name}` : ''}
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLE[t.priority]}`}
                              >
                                {t.priority}
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${TASK_STATUS_STYLE[t.status]}`}
                              >
                                {humanizeEnum(t.status)}
                              </span>
                            </td>
                            <td className={`px-5 py-3 ${t.isOverdue ? 'text-red-600 font-bold' : ''}`}>
                              {formatShortDate(t.dueDate)}
                            </td>
                            <td className="px-5 py-3">{t.progressPercent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* My Subtasks */}
          {activeTab === 'subtasks' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {subtasksQuery.isLoading ? (
                <div className="py-16 flex justify-center">
                  <LoadingSpinner size="lg" />
                </div>
              ) : (subtasksQuery.data ?? []).length === 0 ? (
                <div className="py-14 text-center text-sm text-slate-500">
                  No subtasks assigned to you.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subtasksQuery.data!.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setSelectedTaskId(s.id)}
                      className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] text-slate-400">
                            {s.taskCode}
                          </span>
                          <span className="text-xs font-bold">{s.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Parent: {s.parentTask?.taskCode} — {s.parentTask?.name} ·{' '}
                          {s.project.code}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${TASK_STATUS_STYLE[s.status]}`}
                        >
                          {humanizeEnum(s.status)}
                        </span>
                        <span className={s.isOverdue ? 'text-red-600 font-bold' : 'text-slate-500'}>
                          {formatShortDate(s.dueDate)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* My Projects */}
          {activeTab === 'projects' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {projectsQuery.isLoading ? (
                <div className="col-span-2 py-16 flex justify-center">
                  <LoadingSpinner size="lg" />
                </div>
              ) : (projectsQuery.data ?? []).length === 0 ? (
                <div className="col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center text-sm text-slate-500">
                  You are not assigned to any projects yet.
                </div>
              ) : (
                projectsQuery.data!.map((p) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 hover:border-brand-400 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {p.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PROJECT_STATUS_STYLE[p.status]}`}
                      >
                        {humanizeEnum(p.status)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold">{p.name}</h3>
                    <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
                      <span>Role: {p.myRole}</span>
                      <span>
                        My Tasks: {p.myCompletedTasks}/{p.myAssignedTasks}
                      </span>
                      <span>Target: {formatShortDate(p.targetDate)}</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {/* My Teams */}
          {activeTab === 'teams' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {teamsQuery.isLoading ? (
                <div className="col-span-2 py-16 flex justify-center">
                  <LoadingSpinner size="lg" />
                </div>
              ) : (teamsQuery.data ?? []).length === 0 ? (
                <div className="col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center text-sm text-slate-500">
                  You are not a member of any project team yet.
                </div>
              ) : (
                teamsQuery.data!.map((t) => (
                  <Link
                    key={t.id}
                    to={`/teams/${t.id}`}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 hover:border-brand-400 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {t.code}
                      </span>
                      {t.isHead && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Team Head
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold">{t.name}</h3>
                    <div className="text-xs text-slate-500">
                      Project: {t.project.code} — {t.project.name}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
                      <span>Role: {t.myRoleInTeam}</span>
                      {t.myAllocationPercent !== null && (
                        <span>Allocation: {t.myAllocationPercent}%</span>
                      )}
                      <span>{t.memberCount} members</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onOpenTask={(nextId) => setSelectedTaskId(nextId)}
        />
      )}
    </div>
  );
};
