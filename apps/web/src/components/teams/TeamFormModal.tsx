import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { getUsers } from '../../lib/hrm-api';
import { getProjects } from '../../lib/projects-api';
import { createTeam, updateTeam } from '../../lib/teams-api';
import type { TeamDetail, TeamStatus } from '../../types';

interface TeamFormModalProps {
  team?: TeamDetail | null;
  defaultProjectId?: string;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const TeamFormModal: React.FC<TeamFormModalProps> = ({
  team,
  defaultProjectId,
  onClose,
  onCreated,
}) => {
  const qc = useQueryClient();
  const isEdit = Boolean(team);

  const [projectId, setProjectId] = useState(team?.projectId ?? defaultProjectId ?? '');
  const [name, setName] = useState(team?.name ?? '');
  const [code, setCode] = useState(team?.code ?? '');
  const [headId, setHeadId] = useState(team?.headId ?? '');
  const [status, setStatus] = useState<TeamStatus>(team?.status ?? 'ACTIVE');
  const [weeklyCapacityHours, setWeeklyCapacityHours] = useState(
    team?.weeklyCapacityHours !== undefined ? String(team.weeklyCapacityHours) : '40',
  );
  const [description, setDescription] = useState(team?.description ?? '');
  const [objectives, setObjectives] = useState(team?.objectives ?? '');

  const projectsQuery = useQuery({
    queryKey: ['projects', 'for-team-modal'],
    queryFn: () => getProjects().then((r) => r.data.projects),
    enabled: !isEdit,
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
    enabled: !isEdit,
  });

  const mutation = useMutation({
    mutationFn: async (): Promise<string | null> => {
      const cap = Number(weeklyCapacityHours) || 40;
      if (isEdit && team) {
        await updateTeam(team.id, {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          status,
          weeklyCapacityHours: cap,
          description: description.trim() || null,
          objectives: objectives.trim() || null,
        });
        return null;
      }
      const res = await createTeam({
        projectId,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        headId: headId || null,
        status,
        weeklyCapacityHours: cap,
        description: description.trim() || null,
        objectives: objectives.trim() || null,
      });
      return res.data.team.id;
    },
    onSuccess: (createdId) => {
      qc.invalidateQueries({ queryKey: ['teams'] });
      if (team?.id) {
        qc.invalidateQueries({ queryKey: ['team', team.id] });
      }
      if (projectId) {
        qc.invalidateQueries({ queryKey: ['project', projectId] });
      }
      onClose();
      if (createdId && onCreated) {
        onCreated(createdId);
      }
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            {isEdit ? `Edit Team — ${team?.code}` : 'Create Project Team'}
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
                ?.message ?? 'Failed to save team'}
            </div>
          )}

          {!isEdit && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Associated Project *
              </label>
              <select
                required
                className={inputClass}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Team Name *
              </label>
              <input
                required
                minLength={2}
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Core API Team"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Team Code *
              </label>
              <input
                required
                minLength={2}
                className={inputClass}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. CORE-API"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                className={inputClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as TeamStatus)}
              >
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="COMPLETED">Completed</option>
                <option value="DISBANDED">Disbanded</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Weekly Capacity (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={2000}
                className={inputClass}
                value={weeklyCapacityHours}
                onChange={(e) => setWeeklyCapacityHours(e.target.value)}
              />
            </div>

            {!isEdit && (
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Team Head
                </label>
                <select
                  className={inputClass}
                  value={headId}
                  onChange={(e) => setHeadId(e.target.value)}
                >
                  <option value="">— Unassigned —</option>
                  {(usersQuery.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={2}
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Team Objectives
            </label>
            <textarea
              rows={2}
              className={inputClass}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Team' : 'Create Team'}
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
