import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Edit2,
  FileText,
  Flag,
  FolderKanban,
  History,
  LayoutDashboard,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { getDepartments } from '../lib/hrm-api';
import {
  addParticipatingDepartment,
  approveProject,
  cancelProject,
  getProjectById,
  rejectProject,
  removeParticipatingDepartment,
  transitionProject,
} from '../lib/projects-api';
import type { ProjectStatus } from '../types';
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
import { ProjectDocumentsTab } from '../components/projects/ProjectDocumentsTab';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { ProjectGovernanceTab } from '../components/projects/ProjectGovernanceTab';
import { ProjectInsightsTab } from '../components/projects/ProjectInsightsTab';
import { ProjectMilestonesTab } from '../components/projects/ProjectMilestonesTab';
import { TaskBoardPanel } from '../components/tasks/TaskBoardPanel';
import { useAuth } from '../hooks/useAuth';

type ProjectTabKey =
  | 'overview'
  | 'tasks'
  | 'milestones'
  | 'documents'
  | 'teams'
  | 'governance'
  | 'insights'
  | 'audit';

const LIFECYCLE_STEPS: ProjectStatus[] = [
  'DRAFT',
  'PLANNING',
  'PENDING_APPROVAL',
  'ACTIVE',
  'IN_PROGRESS',
  'TESTING_REVIEW',
  'COMPLETED',
  'ARCHIVED',
];

const TRANSITION_LABELS: Partial<Record<ProjectStatus, string>> = {
  PLANNING: 'Move to Planning',
  PENDING_APPROVAL: 'Submit for Approval',
  ACTIVE: 'Activate / Approve',
  IN_PROGRESS: 'Mark In Progress',
  ON_HOLD: 'Put On Hold',
  TESTING_REVIEW: 'Move to Testing / Review',
  COMPLETED: 'Mark Completed',
  ARCHIVED: 'Archive Project',
  REJECTED: 'Reject Project',
  CANCELLED: 'Cancel Project',
  DRAFT: 'Return to Draft',
};

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProjectTabKey>('overview');
  const [showEditModal, setShowEditModal] = useState(false);

  const [reasonModal, setReasonModal] = useState<{
    targetStatus: 'REJECTED' | 'CANCELLED' | 'COMPLETED';
    title: string;
    requireReason: boolean;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [forceComplete, setForceComplete] = useState(false);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const [showAddDept, setShowAddDept] = useState(false);
  const [partDeptId, setPartDeptId] = useState('');
  const [partDeptRole, setPartDeptRole] = useState('CONTRIBUTING');

  const projectQuery = useQuery({
    queryKey: ['project', id],
    enabled: Boolean(id),
    queryFn: () => getProjectById(id!).then((r) => r.data.project),
  });

  const deptsQuery = useQuery({
    queryKey: ['departments', 'active-select'],
    queryFn: () => getDepartments({ isActive: true }).then((r) => r.data.departments ?? []),
    enabled: showAddDept,
  });

  const transitionMutation = useMutation({
    mutationFn: (params: {
      toStatus: ProjectStatus;
      reason?: string;
      forceCompleteWithOpenWork?: boolean;
    }) => {
      if (params.toStatus === 'ACTIVE' && projectQuery.data?.status === 'PENDING_APPROVAL') {
        return approveProject(id!, params.reason);
      }
      if (params.toStatus === 'REJECTED') {
        return rejectProject(id!, params.reason ?? '');
      }
      if (params.toStatus === 'CANCELLED') {
        return cancelProject(id!, params.reason ?? '');
      }
      return transitionProject(id!, {
        toStatus: params.toStatus,
        reason: params.reason,
        forceCompleteWithOpenWork: params.forceCompleteWithOpenWork,
      });
    },
    onSuccess: () => {
      setTransitionError(null);
      setReasonModal(null);
      setReasonText('');
      setForceComplete(false);
      qc.invalidateQueries({ queryKey: ['project', id] });
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Transition failed';
      setTransitionError(msg);
    },
  });

  const addDeptMutation = useMutation({
    mutationFn: () =>
      addParticipatingDepartment(id!, { departmentId: partDeptId, role: partDeptRole }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', id] });
      setShowAddDept(false);
      setPartDeptId('');
      setPartDeptRole('CONTRIBUTING');
    },
  });

  const removeDeptMutation = useMutation({
    mutationFn: (departmentId: string) => removeParticipatingDepartment(id!, departmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', id] });
    },
  });

  const project = projectQuery.data;

  const handleTransitionClick = (toStatus: ProjectStatus) => {
    setTransitionError(null);
    if (toStatus === 'REJECTED') {
      setReasonModal({
        targetStatus: 'REJECTED',
        title: 'Reject Project',
        requireReason: true,
      });
      return;
    }
    if (toStatus === 'CANCELLED') {
      setReasonModal({
        targetStatus: 'CANCELLED',
        title: 'Cancel Project',
        requireReason: true,
      });
      return;
    }
    if (toStatus === 'COMPLETED') {
      setReasonModal({
        targetStatus: 'COMPLETED',
        title: 'Complete Project',
        requireReason: false,
      });
      return;
    }
    transitionMutation.mutate({ toStatus });
  };

  const tabs: Array<{
    key: ProjectTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'overview', label: 'Overview & Departments', icon: LayoutDashboard },
    {
      key: 'tasks',
      label: `Tasks (${project?.taskSummary.totalTasks ?? 0})`,
      icon: CheckCircle2,
    },
    {
      key: 'milestones',
      label: `Milestones (${project?.milestones.length ?? 0})`,
      icon: Flag,
    },
    {
      key: 'documents',
      label: `Documents (${project?.documents.length ?? 0})`,
      icon: FileText,
    },
    { key: 'teams', label: `Teams (${project?.teams.length ?? 0})`, icon: Users },
    { key: 'governance', label: 'Governance & Closure', icon: ShieldCheck },
    { key: 'insights', label: 'Planning & Reports', icon: FolderKanban },
    { key: 'audit', label: `Audit Trail (${project?.auditLogs.length ?? 0})`, icon: History },
  ];

  const currency = project?.owningDepartment?.budgetCurrency ?? 'LKR';
  const currentStepIndex = project ? LIFECYCLE_STEPS.indexOf(project.status) : -1;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand-600 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Projects
            </Link>
          </div>

          {projectQuery.isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-24 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : projectQuery.isError || !project ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-800 p-8 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-red-500 mx-auto" />
              <h1 className="text-base font-bold">Project not found</h1>
            </div>
          ) : (
            <>
              {/* Project Header & Lifecycle Stepper */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                      <FolderKanban className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {project.code}
                    </span>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {project.name}
                    </h1>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${PROJECT_STATUS_STYLE[project.status]}`}
                    >
                      {humanizeEnum(project.status)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${PRIORITY_STYLE[project.priority]}`}
                    >
                      {project.priority}
                    </span>
                  </div>

                  {project.permissions.canManage && (
                    <button
                      type="button"
                      onClick={() => setShowEditModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition self-start sm:self-auto"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit Project
                    </button>
                  )}
                </div>

                {project.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{project.description}</p>
                )}

                {/* Rejection / Cancellation / On-Hold Callout */}
                {project.status === 'REJECTED' && project.rejectionReason && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                    <strong>Rejected:</strong> {project.rejectionReason}
                  </div>
                )}
                {project.status === 'CANCELLED' && project.cancellationReason && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    <strong>Cancelled:</strong> {project.cancellationReason}
                  </div>
                )}

                {/* Lifecycle Stepper */}
                <div className="pt-2 overflow-x-auto">
                  <div className="flex items-center gap-1.5 min-w-max">
                    {LIFECYCLE_STEPS.map((step, idx) => {
                      const reached = currentStepIndex >= idx;
                      const current = project.status === step;
                      return (
                        <React.Fragment key={step}>
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                              current
                                ? 'bg-brand-600 text-white'
                                : reached
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {reached && !current && <CheckCircle2 className="w-3 h-3" />}
                            {humanizeEnum(step)}
                          </div>
                          {idx < LIFECYCLE_STEPS.length - 1 && (
                            <span className="text-slate-300 dark:text-slate-700">→</span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Lifecycle Action Buttons */}
                {project.permissions.allowedTransitions.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-slate-400 mr-1">
                      Lifecycle Actions:
                    </span>
                    {project.permissions.allowedTransitions.map((toStatus) => {
                      const isDanger = toStatus === 'CANCELLED' || toStatus === 'REJECTED';
                      const isApprove =
                        toStatus === 'ACTIVE' && project.status === 'PENDING_APPROVAL';
                      return (
                        <button
                          key={toStatus}
                          type="button"
                          disabled={transitionMutation.isPending}
                          onClick={() => handleTransitionClick(toStatus)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
                            isDanger
                              ? 'bg-red-600 hover:bg-red-700 text-white'
                              : isApprove
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-brand-600 hover:bg-brand-700 text-white'
                          }`}
                        >
                          {isApprove
                            ? 'Approve Project'
                            : TRANSITION_LABELS[toStatus] ?? humanizeEnum(toStatus)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {transitionError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
                    {transitionError}
                  </div>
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
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Overview & Participating Departments */}
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                      <div className="text-[11px] uppercase text-slate-400 font-semibold">
                        Owning Department
                      </div>
                      {project.owningDepartment ? (
                        <Link
                          to={`/departments/${project.owningDepartment.id}`}
                          className="text-sm font-bold text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          {project.owningDepartment.name} ({project.owningDepartment.code})
                        </Link>
                      ) : (
                        <div className="text-sm font-bold">—</div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                      <div className="text-[11px] uppercase text-slate-400 font-semibold">
                        Project Manager & Sponsor
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300">
                        PM: <strong>{project.projectManager?.name ?? 'Unassigned'}</strong>
                      </div>
                      <div className="text-xs text-slate-500">
                        Sponsor: {project.sponsor?.name ?? '—'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                      <div className="text-[11px] uppercase text-slate-400 font-semibold">
                        Timeline
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300">
                        Start: <strong>{formatShortDate(project.startDate)}</strong>
                      </div>
                      <div className="text-xs text-slate-500">
                        Target: {formatShortDate(project.targetDate)}
                        {project.actualCompletionDate &&
                          ` · Completed ${formatShortDate(project.actualCompletionDate)}`}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                      <div className="text-[11px] uppercase text-slate-400 font-semibold">
                        {project.permissions.canViewFinancials ? 'Budget & Tasks' : 'Tasks & Progress'}
                      </div>
                      {project.permissions.canViewFinancials && (
                        <div className="text-xs text-slate-700 dark:text-slate-300">
                          Spent: <strong>{formatMoney(project.spentBudget, currency)}</strong> /{' '}
                          {formatMoney(project.budget, currency)}
                        </div>
                      )}
                      <div className="text-xs text-slate-500">
                        Tasks: {project.taskSummary.completedTasks}/{project.taskSummary.totalTasks}{' '}
                        ({project.taskSummary.completionPercent}%)
                      </div>
                    </div>
                  </div>

                  {/* Participating Departments */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Participating Departments ({project.participatingDepartments.length})
                      </h2>
                      {project.permissions.canManage && (
                        <button
                          type="button"
                          onClick={() => setShowAddDept(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Department
                        </button>
                      )}
                    </div>

                    {project.participatingDepartments.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">
                        No participating departments linked beyond the owning department.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {project.participatingDepartments.map((pd) => (
                          <div
                            key={pd.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                          >
                            <div>
                              <Link
                                to={`/departments/${pd.department.id}`}
                                className="text-xs font-bold text-slate-900 dark:text-white hover:text-brand-600"
                              >
                                {pd.department.name} ({pd.department.code})
                              </Link>
                              <div className="text-[11px] text-slate-500">Role: {pd.role}</div>
                            </div>
                            {project.permissions.canManage && (
                              <button
                                type="button"
                                onClick={() => removeDeptMutation.mutate(pd.departmentId)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                                title="Remove Department"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'tasks' && (
                <TaskBoardPanel
                  projectId={project.id}
                  canCreate={project.permissions.canManage}
                />
              )}

              {activeTab === 'milestones' && (
                <ProjectMilestonesTab
                  projectId={project.id}
                  milestones={project.milestones}
                  canManage={project.permissions.canManage}
                />
              )}

              {activeTab === 'documents' && (
                <ProjectDocumentsTab
                  projectId={project.id}
                  documents={project.documents}
                  canManage={project.permissions.canManage}
                  currentUserId={me?.id}
                />
              )}

              {activeTab === 'teams' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Assigned Project Teams ({project.teams.length})
                  </h2>
                  {project.teams.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No project teams created yet. Team management will be expanded in Phase 4.
                    </p>
                  ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {project.teams.map((t) => (
                      <Link
                        key={t.id}
                        to={`/teams/${t.id}`}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 hover:border-brand-400 dark:hover:border-brand-600 transition block"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {t.name}
                          </span>
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {t.code}
                          </span>
                        </div>
                        {t.description && (
                          <p className="text-xs text-slate-500">{t.description}</p>
                        )}
                        <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-4 flex-wrap pt-1">
                          <span>Head: {t.head?.name ?? 'Unassigned'}</span>
                          <span>{t._count?.members ?? 0} members</span>
                          <span>{t._count?.tasks ?? 0} active tasks</span>
                          <span>Capacity: {t.weeklyCapacityHours}h/wk</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                  )}
                </div>
              )}

              {activeTab === 'governance' && (
                <ProjectGovernanceTab
                  projectId={project.id}
                  canManage={Boolean(project.permissions?.canManage)}
                />
              )}

              {activeTab === 'insights' && (
                <ProjectInsightsTab
                  projectId={project.id}
                  canManage={Boolean(project.permissions?.canManage)}
                />
              )}

              {activeTab === 'audit' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Project Audit Trail ({project.auditLogs.length})
                  </h2>
                  {project.auditLogs.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No audit events recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {project.auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {humanizeEnum(log.action)}
                              </span>
                              {log.fromStatus && log.toStatus && (
                                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                  {log.fromStatus} → {log.toStatus}
                                </span>
                              )}
                            </div>
                            <span className="text-slate-400">
                              {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-slate-500">
                            Actor: {log.actor?.name ?? 'System'} ({log.actor?.email ?? ''})
                          </div>
                          {log.reason && (
                            <div className="text-slate-700 dark:text-slate-300">
                              Reason: {log.reason}
                            </div>
                          )}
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

      {showEditModal && project && (
        <ProjectFormModal project={project} onClose={() => setShowEditModal(false)} />
      )}

      {/* Reason / Completion Modal */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setReasonModal(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {reasonModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {reasonModal.requireReason ? 'Reason *' : 'Completion Note (optional)'}
              </label>
              <textarea
                rows={3}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Enter details for audit record…"
              />
            </div>

            {reasonModal.targetStatus === 'COMPLETED' && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceComplete}
                  onChange={(e) => setForceComplete(e.target.checked)}
                />
                Confirm completion even if open tasks or milestones remain
              </label>
            )}

            {transitionError && <p className="text-xs text-red-500">{transitionError}</p>}

            <div className="flex gap-3">
              <button
                type="button"
                disabled={
                  transitionMutation.isPending ||
                  (reasonModal.requireReason && reasonText.trim().length < 3)
                }
                onClick={() =>
                  transitionMutation.mutate({
                    toStatus: reasonModal.targetStatus,
                    reason: reasonText.trim() || undefined,
                    forceCompleteWithOpenWork: forceComplete,
                  })
                }
                className={`flex-1 px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-60 ${
                  reasonModal.targetStatus === 'COMPLETED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {transitionMutation.isPending ? 'Submitting…' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Participating Dept Modal */}
      {showAddDept && project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowAddDept(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Add Participating Department
            </h3>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Department
                </label>
                <select
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  value={partDeptId}
                  onChange={(e) => setPartDeptId(e.target.value)}
                >
                  <option value="">— Select Department —</option>
                  {(deptsQuery.data ?? [])
                    .filter((d) => d.id !== project.owningDepartmentId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Role in Project
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  value={partDeptRole}
                  onChange={(e) => setPartDeptRole(e.target.value)}
                  placeholder="e.g. CONTRIBUTING, INFRASTRUCTURE"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={!partDeptId || addDeptMutation.isPending}
                onClick={() => addDeptMutation.mutate()}
                className="flex-1 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                Save Department
              </button>
              <button
                type="button"
                onClick={() => setShowAddDept(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
