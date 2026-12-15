import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Edit2,
  FileSpreadsheet,
  FolderKanban,
  History,
  Plus,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { getUsers } from '../lib/hrm-api';
import {
  acknowledgeTeamProgressReport,
  addTeamMember,
  assignTeamHead,
  createTeamProgressReport,
  getTeamActivityLogs,
  getTeamById,
  getTeamPerformance,
  getTeamProgressReports,
  getTeamTimesheets,
  getTeamWorkload,
  removeTeamMember,
  updateTeamMember,
} from '../lib/teams-api';
import type { RagStatus } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  formatShortDate,
  humanizeEnum,
  RAG_STYLE,
} from '../components/departments/department-ui.utils';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { TaskBoardPanel } from '../components/tasks/TaskBoardPanel';
import { TeamFormModal } from '../components/teams/TeamFormModal';
import { useWorkAccess } from '../hooks/useWorkAccess';

type TeamTabKey = 'members' | 'tasks' | 'workload' | 'timesheets' | 'reports' | 'activity';

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const TeamDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const workAccess = useWorkAccess();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TeamTabKey>('members');
  const [showEditTeam, setShowEditTeam] = useState(false);
  const [showHeadModal, setShowHeadModal] = useState(false);
  const [selectedHeadId, setSelectedHeadId] = useState('');

  const [memberModal, setMemberModal] = useState<{
    mode: 'add' | 'edit';
    userId: string;
    roleInTeam: string;
    allocationPercent: number;
    weeklyCapacityHours: string;
  } | null>(null);
  const [allocationBanner, setAllocationBanner] = useState<string | null>(null);

  const [weekStart, setWeekStart] = useState('');

  const [showReportModal, setShowReportModal] = useState(false);
  const [repStart, setRepStart] = useState(new Date().toISOString().slice(0, 10));
  const [repEnd, setRepEnd] = useState(new Date().toISOString().slice(0, 10));
  const [repRag, setRepRag] = useState<RagStatus>('GREEN');
  const [repSummary, setRepSummary] = useState('');
  const [repAccomplishments, setRepAccomplishments] = useState('');
  const [repBlockers, setRepBlockers] = useState('');
  const [repNextSteps, setRepNextSteps] = useState('');

  const teamQuery = useQuery({
    queryKey: ['team', id],
    enabled: Boolean(id),
    queryFn: () => getTeamById(id!).then((r) => r.data.team),
  });

  const workloadQuery = useQuery({
    queryKey: ['team-workload', id],
    enabled: Boolean(id) && activeTab === 'workload',
    queryFn: () => getTeamWorkload(id!).then((r) => r.data),
  });

  const performanceQuery = useQuery({
    queryKey: ['team-performance', id],
    enabled: Boolean(id) && activeTab === 'workload',
    queryFn: () => getTeamPerformance(id!).then((r) => r.data.performance),
  });

  const timesheetsQuery = useQuery({
    queryKey: ['team-timesheets', id, weekStart],
    enabled: Boolean(id) && activeTab === 'timesheets',
    queryFn: () => getTeamTimesheets(id!, weekStart || undefined).then((r) => r.data),
  });

  const reportsQuery = useQuery({
    queryKey: ['team-reports', id],
    enabled: Boolean(id) && activeTab === 'reports',
    queryFn: () => getTeamProgressReports(id!).then((r) => r.data.reports),
  });

  const activityQuery = useQuery({
    queryKey: ['team-activity', id],
    enabled: Boolean(id) && activeTab === 'activity',
    queryFn: () => getTeamActivityLogs(id!).then((r) => r.data.activityLogs),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    enabled: showHeadModal || Boolean(memberModal),
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const invalidateTeam = () => {
    qc.invalidateQueries({ queryKey: ['team', id] });
    qc.invalidateQueries({ queryKey: ['team-workload', id] });
    qc.invalidateQueries({ queryKey: ['team-performance', id] });
    qc.invalidateQueries({ queryKey: ['team-timesheets', id] });
    qc.invalidateQueries({ queryKey: ['team-reports', id] });
    qc.invalidateQueries({ queryKey: ['team-activity', id] });
  };

  const headMutation = useMutation({
    mutationFn: () => assignTeamHead(id!, selectedHeadId || null),
    onSuccess: () => {
      invalidateTeam();
      setShowHeadModal(false);
    },
  });

  const memberMutation = useMutation({
    mutationFn: () => {
      const cap = memberModal!.weeklyCapacityHours.trim()
        ? Number(memberModal!.weeklyCapacityHours.trim())
        : null;
      if (memberModal!.mode === 'add') {
        return addTeamMember(id!, {
          userId: memberModal!.userId,
          roleInTeam: memberModal!.roleInTeam.trim() || 'MEMBER',
          allocationPercent: memberModal!.allocationPercent,
          weeklyCapacityHours: cap,
        });
      }
      return updateTeamMember(id!, memberModal!.userId, {
        roleInTeam: memberModal!.roleInTeam.trim() || 'MEMBER',
        allocationPercent: memberModal!.allocationPercent,
        weeklyCapacityHours: cap,
      });
    },
    onSuccess: (res) => {
      setAllocationBanner(res.data.allocationWarning?.message ?? null);
      invalidateTeam();
      setMemberModal(null);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeTeamMember(id!, userId),
    onSuccess: () => invalidateTeam(),
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      createTeamProgressReport(id!, {
        periodStart: repStart,
        periodEnd: repEnd,
        ragStatus: repRag,
        summary: repSummary.trim(),
        accomplishments: repAccomplishments.trim() || null,
        blockers: repBlockers.trim() || null,
        nextSteps: repNextSteps.trim() || null,
      }),
    onSuccess: () => {
      invalidateTeam();
      setShowReportModal(false);
      setRepSummary('');
      setRepAccomplishments('');
      setRepBlockers('');
      setRepNextSteps('');
    },
  });

  const ackMutation = useMutation({
    mutationFn: (reportId: string) => acknowledgeTeamProgressReport(reportId),
    onSuccess: () => invalidateTeam(),
  });

  const team = teamQuery.data;
  const canViewTeamOperations = Boolean(
    workAccess.isAdmin ||
      team?.permissions.canManageProject ||
      team?.permissions.canManageMembers ||
      team?.permissions.isTeamHead,
  );

  const tabs: Array<{
    key: TeamTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'members', label: `Members (${team?.members.length ?? 0})`, icon: Users },
    { key: 'tasks', label: 'Tasks & Review', icon: CheckCircle2 },
    ...(canViewTeamOperations
      ? [
          { key: 'workload' as const, label: 'Workload & Performance', icon: BarChart3 },
          { key: 'timesheets' as const, label: 'Team Timesheets', icon: Clock },
          { key: 'reports' as const, label: 'Progress Reports', icon: FileSpreadsheet },
          { key: 'activity' as const, label: 'Activity History', icon: History },
        ]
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
              to="/teams"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand-600 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Teams
            </Link>
          </div>

          {teamQuery.isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-24 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : teamQuery.isError || !team ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-800 p-8 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-red-500 mx-auto" />
              <h1 className="text-base font-bold">Project team not found</h1>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {team.code}
                    </span>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {team.name}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {humanizeEnum(team.status)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {team.permissions.canAssignHead && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedHeadId(team.headId ?? '');
                          setShowHeadModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <UserCog className="w-3.5 h-3.5" />
                        Assign Head
                      </button>
                    )}
                    {(team.permissions.canManageProject || team.permissions.isTeamHead) && (
                      <button
                        type="button"
                        onClick={() => setShowEditTeam(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit Team
                      </button>
                    )}
                  </div>
                </div>

                {team.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{team.description}</p>
                )}

                <div className="flex items-center gap-5 flex-wrap text-xs text-slate-600 dark:text-slate-400 pt-1">
                  <Link
                    to={`/projects/${team.project.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    {team.project.code} — {team.project.name}
                  </Link>
                  <span>
                    Team Head:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {team.head?.name ?? 'Unassigned'}
                    </strong>
                  </span>
                  {canViewTeamOperations && (
                    <>
                      <span>Capacity: {team.weeklyCapacityHours}h / week</span>
                      <span>Created: {formatShortDate(team.createdAt)}</span>
                    </>
                  )}
                </div>

                {team.objectives && (
                  <div className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <strong>Objectives:</strong> {team.objectives}
                  </div>
                )}
              </div>

              {allocationBanner && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {allocationBanner}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAllocationBanner(null)}
                    className="p-1 hover:opacity-70"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Tabs */}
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
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Members Tab */}
              {activeTab === 'members' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Team Members ({team.members.length})
                    </h2>
                    {team.permissions.canManageMembers && (
                      <button
                        type="button"
                        onClick={() =>
                          setMemberModal({
                            mode: 'add',
                            userId: '',
                            roleInTeam: 'MEMBER',
                            allocationPercent: 100,
                            weeklyCapacityHours: '40',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Member
                      </button>
                    )}
                  </div>

                  {team.members.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      No active members in this team yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                            <th className="text-left px-5 py-3 font-semibold">Member</th>
                            <th className="text-left px-5 py-3 font-semibold">Role in Team</th>
                            {canViewTeamOperations && (
                              <>
                                <th className="text-left px-5 py-3 font-semibold">Allocation</th>
                                <th className="text-left px-5 py-3 font-semibold">Weekly Capacity</th>
                              </>
                            )}
                            <th className="text-left px-5 py-3 font-semibold">Joined</th>
                            {team.permissions.canManageMembers && (
                              <th className="text-right px-5 py-3 font-semibold">Actions</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {team.members.map((m) => (
                            <tr key={m.id}>
                              <td className="px-5 py-3">
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {m.user.name}
                                </div>
                                <div className="text-[11px] text-slate-500">{m.user.email}</div>
                              </td>
                              <td className="px-5 py-3 font-mono text-[11px]">{m.roleInTeam}</td>
                              {canViewTeamOperations && (
                                <>
                                  <td className="px-5 py-3 font-semibold">{m.allocationPercent}%</td>
                                  <td className="px-5 py-3">
                                    {m.weeklyCapacityHours ?? Math.round((40 * m.allocationPercent) / 100)}h
                                  </td>
                                </>
                              )}
                              <td className="px-5 py-3 text-slate-500">
                                {formatShortDate(m.joinedAt)}
                              </td>
                              {team.permissions.canManageMembers && (
                                <td className="px-5 py-3 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMemberModal({
                                          mode: 'edit',
                                          userId: m.userId,
                                          roleInTeam: m.roleInTeam,
                                          allocationPercent: m.allocationPercent,
                                          weeklyCapacityHours:
                                            m.weeklyCapacityHours !== null &&
                                            m.weeklyCapacityHours !== undefined
                                              ? String(m.weeklyCapacityHours)
                                              : '',
                                        })
                                      }
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600"
                                      title="Edit Member"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeMutation.mutate(m.userId)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                                      title="Remove Member"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tasks & Review Tab */}
              {activeTab === 'tasks' && (
                <TaskBoardPanel
                  projectId={team.projectId}
                  teamId={team.id}
                  canCreate={team.permissions.isTeamHead || team.permissions.canManageProject}
                />
              )}

              {/* Workload & Performance Tab */}
              {activeTab === 'workload' && (
                <div className="space-y-5">
                  {workloadQuery.isLoading || performanceQuery.isLoading ? (
                    <div className="py-16 flex justify-center">
                      <LoadingSpinner size="lg" />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                          <div className="text-xs text-slate-500">Completion Rate</div>
                          <div className="text-xl font-extrabold mt-1">
                            {performanceQuery.data?.completionRate ?? 0}%
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {performanceQuery.data?.completedTasks ?? 0}/
                            {performanceQuery.data?.totalTasks ?? 0} tasks
                          </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                          <div className="text-xs text-slate-500">On-Time Rate</div>
                          <div className="text-xl font-extrabold mt-1">
                            {performanceQuery.data?.onTimeCompletionRate !== null &&
                            performanceQuery.data?.onTimeCompletionRate !== undefined
                              ? `${performanceQuery.data.onTimeCompletionRate}%`
                              : '—'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {performanceQuery.data?.overdueTasks ?? 0} overdue
                          </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                          <div className="text-xs text-slate-500">Open Est. Hours / Capacity</div>
                          <div className="text-xl font-extrabold mt-1">
                            {workloadQuery.data?.summary.openEstimatedHours ?? 0}h /{' '}
                            {workloadQuery.data?.summary.teamCapacityHours ?? 0}h
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {workloadQuery.data?.summary.unassignedOpenTasks ?? 0} unassigned
                          </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                          <div className="text-xs text-slate-500">Hours Variance</div>
                          <div className="text-xl font-extrabold mt-1">
                            {performanceQuery.data?.hoursVariance ?? 0}h
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Est {performanceQuery.data?.estimatedHours ?? 0}h · Act{' '}
                            {performanceQuery.data?.actualHours ?? 0}h
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                          <h3 className="text-sm font-bold">Member Workload Distribution</h3>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                                <th className="text-left px-5 py-3 font-semibold">Member</th>
                                <th className="text-left px-5 py-3 font-semibold">Org Allocation</th>
                                <th className="text-left px-5 py-3 font-semibold">Assigned / Cap</th>
                                <th className="text-left px-5 py-3 font-semibold">Open Tasks</th>
                                <th className="text-left px-5 py-3 font-semibold">Blocked / Overdue</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {(workloadQuery.data?.members ?? []).map((m) => (
                                <tr key={m.userId}>
                                  <td className="px-5 py-3 font-semibold">{m.name}</td>
                                  <td className="px-5 py-3">
                                    <span
                                      className={`px-2 py-0.5 rounded-full font-semibold ${
                                        m.isOverAllocated
                                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      }`}
                                    >
                                      {m.totalOrgAllocationPercent}%
                                    </span>
                                  </td>
                                  <td className="px-5 py-3">
                                    {m.assignedEstimatedHours}h / {m.weeklyCapacityHours}h (
                                    {m.utilizationPercent}%)
                                  </td>
                                  <td className="px-5 py-3">
                                    {m.openTaskCount} ({m.inProgressCount} active)
                                  </td>
                                  <td className="px-5 py-3">
                                    {m.blockedCount} blocked · {m.overdueCount} overdue
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Team Timesheets Tab */}
              {activeTab === 'timesheets' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold">Team Timesheets</h2>
                      {timesheetsQuery.data && (
                        <p className="text-xs text-slate-500">
                          Week {timesheetsQuery.data.weekStart} to {timesheetsQuery.data.weekEnd} ·
                          Total Project Hours: {timesheetsQuery.data.totalProjectHours}h
                        </p>
                      )}
                    </div>
                    <input
                      type="date"
                      value={weekStart}
                      onChange={(e) => setWeekStart(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>

                  {timesheetsQuery.isLoading ? (
                    <div className="py-16 flex justify-center">
                      <LoadingSpinner size="lg" />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                            <th className="text-left px-5 py-3 font-semibold">Member</th>
                            <th className="text-left px-5 py-3 font-semibold">Role</th>
                            <th className="text-left px-5 py-3 font-semibold">Timesheet Status</th>
                            <th className="text-left px-5 py-3 font-semibold">Project Hours</th>
                            <th className="text-left px-5 py-3 font-semibold">Billable Hours</th>
                            <th className="text-left px-5 py-3 font-semibold">Total Week Hours</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {(timesheetsQuery.data?.members ?? []).map((row) => (
                            <tr key={row.userId}>
                              <td className="px-5 py-3 font-semibold">{row.name}</td>
                              <td className="px-5 py-3 font-mono text-[11px]">{row.roleInTeam}</td>
                              <td className="px-5 py-3">{row.timesheetStatus}</td>
                              <td className="px-5 py-3 font-bold">{row.projectHours}h</td>
                              <td className="px-5 py-3">{row.projectBillableHours}h</td>
                              <td className="px-5 py-3">{row.totalWeeklyHours}h</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Progress Reports Tab */}
              {activeTab === 'reports' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-bold">Progress Reports to Project Manager</h2>
                    {(team.permissions.isTeamHead || team.permissions.canManageProject) && (
                      <button
                        type="button"
                        onClick={() => setShowReportModal(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Submit Report
                      </button>
                    )}
                  </div>

                  {reportsQuery.isLoading ? (
                    <div className="py-14 flex justify-center">
                      <LoadingSpinner size="lg" />
                    </div>
                  ) : (reportsQuery.data ?? []).length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center text-sm text-slate-500">
                      No progress reports submitted yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(reportsQuery.data ?? []).map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${RAG_STYLE[rep.ragStatus]}`}
                              >
                                {rep.ragStatus}
                              </span>
                              <span className="text-xs font-bold">
                                {formatShortDate(rep.periodStart)} – {formatShortDate(rep.periodEnd)}
                              </span>
                              <span className="text-xs text-slate-500">
                                by {rep.submittedBy?.name ?? 'Team Head'}
                              </span>
                            </div>

                            {rep.acknowledgedAt ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Acknowledged by {rep.acknowledgedBy?.name ?? 'PM'}
                              </span>
                            ) : (
                              team.permissions.canManageProject && (
                                <button
                                  type="button"
                                  disabled={ackMutation.isPending}
                                  onClick={() => ackMutation.mutate(rep.id)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                  Acknowledge Report
                                </button>
                              )
                            )}
                          </div>

                          <p className="text-xs text-slate-700 dark:text-slate-200">{rep.summary}</p>
                          {rep.accomplishments && (
                            <p className="text-xs text-slate-500">
                              <strong>Accomplishments:</strong> {rep.accomplishments}
                            </p>
                          )}
                          {rep.blockers && (
                            <p className="text-xs text-red-600 dark:text-red-400">
                              <strong>Blockers:</strong> {rep.blockers}
                            </p>
                          )}
                          {rep.nextSteps && (
                            <p className="text-xs text-slate-500">
                              <strong>Next Steps:</strong> {rep.nextSteps}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Activity History Tab */}
              {activeTab === 'activity' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <h2 className="text-sm font-bold">Team Activity History</h2>
                  {activityQuery.isLoading ? (
                    <div className="py-12 flex justify-center">
                      <LoadingSpinner size="md" />
                    </div>
                  ) : (activityQuery.data ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">No activity logged yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {(activityQuery.data ?? []).map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-3 flex-wrap"
                        >
                          <div>
                            <span className="font-bold">{humanizeEnum(log.action)}</span>
                            <span className="text-slate-500 ml-2">
                              by {log.actor?.name ?? 'User'}
                            </span>
                          </div>
                          <span className="text-slate-400">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {showEditTeam && team && (
        <TeamFormModal team={team} onClose={() => setShowEditTeam(false)} />
      )}

      {/* Assign Head Modal */}
      {showHeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowHeadModal(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-bold text-sm">Assign Team Head</h3>
            <select
              className={inputClass}
              value={selectedHeadId}
              onChange={(e) => setSelectedHeadId(e.target.value)}
            >
              <option value="">— Unassigned —</option>
              {(usersQuery.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role.replace(/_/g, ' ')})
                </option>
              ))}
            </select>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={headMutation.isPending}
                onClick={() => headMutation.mutate()}
                className="flex-1 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
              >
                Save Team Head
              </button>
              <button
                type="button"
                onClick={() => setShowHeadModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {memberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMemberModal(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-bold text-sm">
              {memberModal.mode === 'add' ? 'Add Team Member' : 'Edit Team Member'}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                memberMutation.mutate();
              }}
              className="space-y-3"
            >
              {memberModal.mode === 'add' && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Employee *</label>
                  <select
                    required
                    className={inputClass}
                    value={memberModal.userId}
                    onChange={(e) =>
                      setMemberModal({ ...memberModal, userId: e.target.value })
                    }
                  >
                    <option value="">— Select Employee —</option>
                    {(usersQuery.data ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Role in Team</label>
                <input
                  className={inputClass}
                  value={memberModal.roleInTeam}
                  onChange={(e) =>
                    setMemberModal({ ...memberModal, roleInTeam: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Allocation (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    className={inputClass}
                    value={memberModal.allocationPercent}
                    onChange={(e) =>
                      setMemberModal({
                        ...memberModal,
                        allocationPercent: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Weekly Hours</label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    className={inputClass}
                    value={memberModal.weeklyCapacityHours}
                    onChange={(e) =>
                      setMemberModal({
                        ...memberModal,
                        weeklyCapacityHours: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={memberMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                >
                  Save Member
                </button>
                <button
                  type="button"
                  onClick={() => setMemberModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit Progress Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowReportModal(false)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-bold text-sm">Submit Team Progress Report</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                reportMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Period Start</label>
                  <input
                    type="date"
                    required
                    className={inputClass}
                    value={repStart}
                    onChange={(e) => setRepStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">Period End</label>
                  <input
                    type="date"
                    required
                    className={inputClass}
                    value={repEnd}
                    onChange={(e) => setRepEnd(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">RAG Status</label>
                  <select
                    className={inputClass}
                    value={repRag}
                    onChange={(e) => setRepRag(e.target.value as RagStatus)}
                  >
                    <option value="GREEN">GREEN</option>
                    <option value="AMBER">AMBER</option>
                    <option value="RED">RED</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Summary *</label>
                <textarea
                  required
                  minLength={5}
                  rows={2}
                  className={inputClass}
                  value={repSummary}
                  onChange={(e) => setRepSummary(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Accomplishments</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={repAccomplishments}
                  onChange={(e) => setRepAccomplishments(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Blockers</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={repBlockers}
                  onChange={(e) => setRepBlockers(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">Next Steps</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={repNextSteps}
                  onChange={(e) => setRepNextSteps(e.target.value)}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={reportMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
