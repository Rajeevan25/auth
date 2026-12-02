import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Columns,
  List,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { getTasks } from '../../lib/tasks-api';
import type { TaskStatus, WorkPriority } from '../../types';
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
  'TO_DO',
  'IN_PROGRESS',
  'BLOCKED',
  'IN_REVIEW',
  'REWORK_REQUIRED',
  'COMPLETED',
];

export const TaskBoardPanel: React.FC<TaskBoardPanelProps> = ({
  projectId,
  teamId,
  canCreate = true,
}) => {
  const [view, setView] = useState<'kanban' | 'list' | 'review' | 'overdue'>('kanban');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<WorkPriority | ''>('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const tasksQuery = useQuery({
    queryKey: ['tasks', projectId ?? 'all', teamId ?? 'all', view, priority, search],
    queryFn: () =>
      getTasks({
        projectId,
        teamId,
        priority: priority || undefined,
        status: view === 'review' ? 'IN_REVIEW' : undefined,
        overdueOnly: view === 'overdue' ? true : undefined,
        parentOnly: view === 'kanban' ? true : undefined,
        search: search || undefined,
      }).then((r) => r.data.tasks),
  });

  const tasks = tasksQuery.data ?? [];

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

      {tasksQuery.isLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {KANBAN_COLUMNS.map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                className="w-72 shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {humanizeEnum(colStatus)}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400 cursor-pointer space-y-2 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] text-slate-400">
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
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">{t.assignee?.name ?? 'Unassigned'}</span>
                        <span className={t.isOverdue ? 'text-red-600 font-bold' : ''}>
                          {formatShortDate(t.dueDate)}
                        </span>
                      </div>
                    </div>
                  ))}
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
    </div>
  );
};
