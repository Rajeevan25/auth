import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { getUsers } from '../../lib/hrm-api';
import { getProjects } from '../../lib/projects-api';
import { createSubtask, createTask, getWorkLabels } from '../../lib/tasks-api';
import { getTeams } from '../../lib/teams-api';
import type { TaskStatus, WorkPriority } from '../../types';

interface TaskFormModalProps {
  defaultProjectId?: string;
  defaultTeamId?: string;
  parentTaskId?: string;
  onClose: () => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  defaultProjectId,
  defaultTeamId,
  parentTaskId,
  onClose,
}) => {
  const qc = useQueryClient();
  const [projectId, setProjectId] = useState(defaultProjectId ?? '');
  const [teamId, setTeamId] = useState(defaultTeamId ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [collaboratorIds, setCollaboratorIds] = useState<string[]>([]);
  const [watcherIds, setWatcherIds] = useState<string[]>([]);
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<WorkPriority>('MEDIUM');
  const [status, setStatus] = useState<TaskStatus>('TO_DO');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');

  const projectsQuery = useQuery({
    queryKey: ['projects', 'task-modal'],
    queryFn: () => getProjects().then((r) => r.data.projects),
    enabled: !defaultProjectId,
  });

  const teamsQuery = useQuery({
    queryKey: ['teams', 'task-modal', projectId],
    queryFn: () => getTeams({ projectId: projectId || undefined }).then((r) => r.data.teams),
    enabled: Boolean(projectId),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const labelsQuery = useQuery({
    queryKey: ['work-labels', projectId],
    queryFn: () => getWorkLabels(projectId || undefined).then((r) => r.data.labels),
    enabled: Boolean(projectId),
  });

  const toggleId = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const mutation = useMutation({
    mutationFn: async (): Promise<void> => {
      const est = estimatedHours.trim() ? Number(estimatedHours.trim()) : null;
      const payload = {
        projectId,
        teamId: teamId || null,
        name: name.trim(),
        description: description.trim() || null,
        assigneeId: assigneeId || null,
        reviewerId: reviewerId || null,
        collaboratorIds,
        watcherIds,
        labelIds,
        priority,
        status,
        startDate: startDate || null,
        dueDate: dueDate || null,
        estimatedHours: est,
      };
      if (parentTaskId) {
        await createSubtask(parentTaskId, payload);
      } else {
        await createTask(payload);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      if (parentTaskId) qc.invalidateQueries({ queryKey: ['task', parentTaskId] });
      if (projectId) qc.invalidateQueries({ queryKey: ['project', projectId] });
      if (teamId) {
        qc.invalidateQueries({ queryKey: ['team-workload', teamId] });
        qc.invalidateQueries({ queryKey: ['team-performance', teamId] });
      }
      onClose();
    },
  });

  const users = usersQuery.data ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            {parentTaskId ? 'Create Subtask' : 'Create Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="p-5 space-y-4"
        >
          {mutation.isError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600">
              {(mutation.error as { response?: { data?: { message?: string } } })?.response?.data
                ?.message ?? 'Failed to create task'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!defaultProjectId && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold">Project *</label>
                <select
                  required
                  className={inputClass}
                  value={projectId}
                  onChange={(e) => {
                    setProjectId(e.target.value);
                    setTeamId('');
                  }}
                >
                  <option value="">— Select Project —</option>
                  {(projectsQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!defaultTeamId && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold">Team</label>
                <select
                  className={inputClass}
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                >
                  <option value="">— Unassigned Team —</option>
                  {(teamsQuery.data ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold">Task Title *</label>
              <input
                required
                minLength={2}
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Implement task dependency cycle guard"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Priority</label>
              <select
                className={inputClass}
                value={priority}
                onChange={(e) => setPriority(e.target.value as WorkPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Initial Status</label>
              <select
                className={inputClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="BACKLOG">Backlog</option>
                <option value="TO_DO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Assignee</label>
              <select
                className={inputClass}
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">— Unassigned —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Reviewer</label>
              <select
                className={inputClass}
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
              >
                <option value="">— No Reviewer —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Start Date</label>
              <input
                type="date"
                className={inputClass}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Due Date</label>
              <input
                type="date"
                className={inputClass}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Estimated Hours</label>
              <input
                type="number"
                min={0}
                step="0.5"
                className={inputClass}
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                placeholder="e.g. 8"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold">Description</label>
            <textarea
              rows={2}
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Collaborators & Watchers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold">Collaborators</label>
              <div className="max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 text-xs">
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={collaboratorIds.includes(u.id)}
                      onChange={() => toggleId(collaboratorIds, setCollaboratorIds, u.id)}
                    />
                    <span className="truncate">{u.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">Watchers</label>
              <div className="max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 text-xs">
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={watcherIds.includes(u.id)}
                      onChange={() => toggleId(watcherIds, setWatcherIds, u.id)}
                    />
                    <span className="truncate">{u.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {(labelsQuery.data ?? []).length > 0 && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold">Labels</label>
              <div className="flex flex-wrap gap-1.5">
                {labelsQuery.data!.map((lbl) => {
                  const active = labelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleId(labelIds, setLabelIds, lbl.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        active
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {mutation.isPending ? 'Creating…' : parentTaskId ? 'Create Subtask' : 'Create Task'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
