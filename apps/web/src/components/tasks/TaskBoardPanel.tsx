import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Columns,
  GripVertical,
  List,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getProjects } from '../../lib/projects-api';
import { getTasks, moveTask } from '../../lib/tasks-api';
import { useAuth } from '../../hooks/useAuth';
import { useWorkAccess } from '../../hooks/useWorkAccess';
import type { TaskListItem, TaskStatus, WorkPriority } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import {
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
} from '../departments/department-ui.utils';
import { TASK_STATUS_STYLE, TaskDetailDrawer } from './TaskDetailDrawer';
import { TaskFormModal } from './TaskFormModal';

interface TaskBoardPanelProps {
  projectId?: string;
  teamId?: string;
  canCreate?: boolean;
}

const KANBAN_COLUMNS: TaskStatus[] = [
  'BACKLOG',
  'READY',
  'IN_PROGRESS',
  'BLOCKED',
  'IN_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
];

const COMMENT_REQUIRED_STATUSES = new Set<TaskStatus>([
  'BLOCKED',
  'CHANGES_REQUESTED',
  'CANCELLED',
]);

export const TaskBoardPanel: React.FC<TaskBoardPanelProps> = ({
  projectId,
  teamId,
  canCreate = true,
}) => {
  const queryClient = useQueryClient();
  const { user: me } = useAuth();
  const workAccess = useWorkAccess();
  const [view, setView] = useState<'kanban' | 'list' | 'review' | 'overdue'>('kanban');
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [priority, setPriority] = useState<WorkPriority | ''>('');
  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [pendingReasonMove, setPendingReasonMove] = useState<{
    task: TaskListItem;
    toStatus: TaskStatus;
    beforeId?: string | null;
    afterId?: string | null;
  } | null>(null);
  const [moveComment, setMoveComment] = useState('');

  const effectiveProjectId = projectId || selectedProjectId || undefined;
  const queryKey = ['tasks', effectiveProjectId ?? 'all', teamId ?? 'all', view, priority, search];

  const projectsFilterQuery = useQuery({
    queryKey: ['projects', 'task-board-filter'],
    enabled: !projectId,
    queryFn: () =>
      getProjects({ scope: 'mine' }).then((r) =>
        (r.data.projects ?? []).filter((p) => !p.isSummaryOnly),
      ),
  });

  const tasksQuery = useQuery({
    queryKey,
    queryFn: () =>
      getTasks({
        projectId: effectiveProjectId,
        teamId,
        priority: priority || undefined,
        status: view === 'review' ? 'IN_REVIEW' : undefined,
        overdueOnly: view === 'overdue' ? true : undefined,
        parentOnly: view === 'kanban' ? true : undefined,
        search: search || undefined,
      }).then((r) => r.data.tasks),
    refetchInterval: view === 'kanban' ? 15_000 : false,
  });

  const moveMutation = useMutation({
    mutationFn: (vars: {
      taskId: string;
      toStatus: TaskStatus;
      beforeId?: string | null;
      afterId?: string | null;
      version?: number;
      comment?: string | null;
    }) =>
      moveTask(vars.taskId, {
        toStatus: vars.toStatus,
        beforeId: vars.beforeId,
        afterId: vars.afterId,
        version: vars.version,
        comment: vars.comment,
      }),
    onMutate: async (vars) => {
      setBoardError(null);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TaskListItem[]>(queryKey);
      if (previous) {
        queryClient.setQueryData<TaskListItem[]>(
          queryKey,
          previous.map((t) =>
            t.id === vars.taskId ? { ...t, status: vars.toStatus } : t,
          ),
        );
      }
      return { previous };
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Move rejected by workflow';
      setBoardError(message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const canDragAnyTask = Boolean(
    workAccess.isAdmin ||
      workAccess.headedDepartmentIds.length > 0 ||
      workAccess.leadership.some(
        (l) => l.scope === 'PROJECT' || l.scope === 'TEAM',
      ),
  );
  const canDragTask = (t: TaskListItem) =>
    canDragAnyTask || (Boolean(me?.id) && t.assignee?.id === me?.id);

  const allTasks = tasksQuery.data ?? [];
  const tasks =
    myTasksOnly && me?.id
      ? allTasks.filter((t) => t.assignee?.id === me.id)
      : allTasks;

  const draggedTask = draggedTaskId
    ? tasks.find((t) => t.id === draggedTaskId) ?? null
    : null;

  const getAllowedDropStatuses = (task: TaskListItem): Set<TaskStatus> => {
    if (canDragAnyTask) {
      return new Set(KANBAN_COLUMNS);
    }
    switch (task.status) {
      case 'BACKLOG':
        return new Set(['IN_PROGRESS']);
      case 'READY':
        return new Set(['IN_PROGRESS', 'BLOCKED']);
      case 'IN_PROGRESS':
        return new Set(['BLOCKED', 'IN_REVIEW']);
      case 'BLOCKED':
        return new Set(['IN_PROGRESS']);
      case 'CHANGES_REQUESTED':
        return new Set(['IN_PROGRESS', 'BLOCKED']);
      default:
        return new Set();
    }
  };
  const allowedDropStatuses = draggedTask
    ? getAllowedDropStatuses(draggedTask)
    : null;

  const handleDropOnColumn = (
    targetStatus: TaskStatus,
    beforeId?: string | null,
    afterId?: string | null,
  ) => {
    setDragOverColumn(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task) return;

    if (
      task.status !== targetStatus &&
      COMMENT_REQUIRED_STATUSES.has(targetStatus)
    ) {
      setMoveComment('');
      setPendingReasonMove({ task, toStatus: targetStatus, beforeId, afterId });
      return;
    }

    moveMutation.mutate({
      taskId: task.id,
      toStatus: targetStatus,
      beforeId: beforeId ?? null,
      afterId: afterId ?? null,
      version: task.version,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: 'kanban', label: 'Board', icon: Columns },
              { key: 'list', label: 'List', icon: List },
              { key: 'review', label: 'Review Queue', icon: ShieldCheck },
              { key: 'overdue', label: 'Overdue', icon: AlertTriangle },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.key}
                type="button"
                onClick={() => setView(mode.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  view === mode.key
                    ? 'bg-brand-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {mode.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              placeholder="Search tasks…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {!projectId && (projectsFilterQuery.data ?? []).length > 0 && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold max-w-[180px]"
            >
              <option value="">All Projects</option>
              {(projectsFilterQuery.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as WorkPriority | '')}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>

          <button
            type="button"
            onClick={() => setMyTasksOnly((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
              myTasksOnly
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            My Tasks
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              New Task
            </button>
          )}
        </div>
      </div>

      {boardError && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          <span>{boardError}</span>
          <button
            type="button"
            onClick={() => setBoardError(null)}
            className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {tasksQuery.isLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {KANBAN_COLUMNS.map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus);
            const isDropTarget = dragOverColumn === colStatus;
            const isValidDrop =
              !allowedDropStatuses || allowedDropStatuses.has(colStatus);
            const isSameSourceCol = draggedTask?.status === colStatus;
            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverColumn !== colStatus) {
                    setDragOverColumn(colStatus);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === colStatus) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const lastTask = colTasks[colTasks.length - 1];
                  handleDropOnColumn(colStatus, lastTask?.id ?? null, null);
                }}
                className={`w-72 shrink-0 rounded-2xl border p-3 space-y-2.5 transition ${
                  isDropTarget && isValidDrop
                    ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/30'
                    : allowedDropStatuses && isValidDrop && !isSameSourceCol
                      ? 'border-brand-300 dark:border-brand-800 bg-slate-100/70 dark:bg-slate-900/60'
                      : allowedDropStatuses && !isValidDrop && !isSameSourceCol
                        ? 'opacity-55 border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {humanizeEnum(colStatus)}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2 min-h-[64px]">
                  {colTasks.map((t, idx) => {
                    const isDraggable = canDragTask(t);
                    return (
                      <div
                        key={t.id}
                        draggable={isDraggable}
                        onDragStart={
                          isDraggable
                            ? (e) => {
                                e.dataTransfer.effectAllowed = 'move';
                                setDraggedTaskId(t.id);
                              }
                            : undefined
                        }
                        onDragEnd={
                          isDraggable
                            ? () => {
                                setDraggedTaskId(null);
                                setDragOverColumn(null);
                              }
                            : undefined
                        }
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragOverColumn !== colStatus) {
                            setDragOverColumn(colStatus);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const prevTask = idx > 0 ? colTasks[idx - 1] : null;
                          handleDropOnColumn(colStatus, prevTask?.id ?? null, t.id);
                        }}
                        onClick={() => setSelectedTaskId(t.id)}
                        className={`p-3 rounded-xl bg-white dark:bg-slate-900 border hover:border-brand-400 space-y-2 shadow-sm transition ${
                          isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                        } ${
                          draggedTaskId === t.id
                            ? 'opacity-50 border-brand-400'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                            {isDraggable && (
                              <GripVertical className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                            )}
                            {t.taskCode ?? 'TASK'}
                          </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLE[t.priority]}`}
                        >
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                        {t.name}
                      </div>
                      {t._count.subtasks > 0 && (
                        <div className="text-[10px] font-semibold text-slate-500">
                          {t._count.subtasks} subtask{t._count.subtasks > 1 ? 's' : ''} · {t.progressPercent}%
                        </div>
                      )}
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{t.assignee?.name ?? 'Unassigned'}</span>
                          <span className={t.isOverdue ? 'text-red-600 font-bold' : ''}>
                            {formatShortDate(t.dueDate)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-14 text-center text-sm text-slate-500">
          No tasks match the current filter.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="text-left px-5 py-3 font-semibold">Task</th>
                  <th className="text-left px-5 py-3 font-semibold">Assignee</th>
                  <th className="text-left px-5 py-3 font-semibold">Reviewer</th>
                  <th className="text-left px-5 py-3 font-semibold">Priority</th>
                  <th className="text-left px-5 py-3 font-semibold">Status</th>
                  <th className="text-left px-5 py-3 font-semibold">Due Date</th>
                  <th className="text-left px-5 py-3 font-semibold">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tasks.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTaskId(t.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{t.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {t.taskCode} · {t.project.code}
                      </div>
                    </td>
                    <td className="px-5 py-3">{t.assignee?.name ?? '—'}</td>
                    <td className="px-5 py-3">{t.reviewer?.name ?? '—'}</td>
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
                    <td className="px-5 py-3">
                      {t.actualHours}h / {t.estimatedHours ?? 0}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreate && (
        <TaskFormModal
          defaultProjectId={projectId}
          defaultTeamId={teamId}
          onClose={() => setShowCreate(false)}
        />
      )}

      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onOpenTask={(nextId) => setSelectedTaskId(nextId)}
        />
      )}

      {pendingReasonMove && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Reason required for {humanizeEnum(pendingReasonMove.toStatus)}
            </h3>
            <p className="text-xs text-slate-500">
              Provide a brief reason for moving{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {pendingReasonMove.task.name}
              </span>
              .
            </p>
            <textarea
              rows={3}
              value={moveComment}
              onChange={(e) => setMoveComment(e.target.value)}
              placeholder="Enter reason…"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingReasonMove(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!moveComment.trim()}
                onClick={() => {
                  const pending = pendingReasonMove;
                  setPendingReasonMove(null);
                  moveMutation.mutate({
                    taskId: pending.task.id,
                    toStatus: pending.toStatus,
                    beforeId: pending.beforeId ?? null,
                    afterId: pending.afterId ?? null,
                    version: pending.task.version,
                    comment: moveComment.trim(),
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Confirm Move
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
