import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Edit2, Flag, Plus, Trash2, X } from 'lucide-react';
import { getUsers } from '../../lib/hrm-api';
import {
  createProjectMilestone,
  deleteProjectMilestone,
  updateProjectMilestone,
} from '../../lib/projects-api';
import type { MilestoneStatus, ProjectMilestoneItem } from '../../types';
import {
  formatShortDate,
  humanizeEnum,
  toInputDate,
} from '../departments/department-ui.utils';

interface ProjectMilestonesTabProps {
  projectId: string;
  milestones: ProjectMilestoneItem[];
  canManage: boolean;
}

const MILESTONE_STATUS_STYLE: Record<MilestoneStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  IN_PROGRESS: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  COMPLETED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  DELAYED: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
};

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const ProjectMilestonesTab: React.FC<ProjectMilestonesTabProps> = ({
  projectId,
  milestones,
  canManage,
}) => {
  const qc = useQueryClient();
  const [modalItem, setModalItem] = useState<ProjectMilestoneItem | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('PENDING');
  const [ownerId, setOwnerId] = useState('');
  const [orderIndex, setOrderIndex] = useState(1);

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
    enabled: canManage && modalItem !== undefined,
  });

  const openModal = (item: ProjectMilestoneItem | null) => {
    setModalItem(item);
    setTitle(item?.title ?? '');
    setDescription(item?.description ?? '');
    setDueDate(toInputDate(item?.dueDate));
    setStatus(item?.status ?? 'PENDING');
    setOwnerId(item?.ownerId ?? '');
    setOrderIndex(item?.orderIndex ?? milestones.length + 1);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        dueDate: dueDate || null,
        status,
        ownerId: ownerId || null,
        orderIndex: Number(orderIndex),
      };
      return modalItem
        ? updateProjectMilestone(projectId, modalItem.id, payload)
        : createProjectMilestone(projectId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      setModalItem(undefined);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (milestoneId: string) => deleteProjectMilestone(projectId, milestoneId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
  });

  const completedCount = milestones.filter((m) => m.status === 'COMPLETED').length;
  const pct = milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Project Milestones ({completedCount}/{milestones.length} completed)
            </h2>
          </div>
          <div className="w-full max-w-md h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => openModal(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Milestone
          </button>
        )}
      </div>

      {milestones.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center text-sm text-slate-500">
          No milestones defined for this project yet.
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] text-slate-400">#{m.orderIndex}</span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{m.title}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${MILESTONE_STATUS_STYLE[m.status]}`}
                  >
                    {humanizeEnum(m.status)}
                  </span>
                </div>
                {m.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{m.description}</p>
                )}
                <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Due: {formatShortDate(m.dueDate)}
                  </span>
                  <span>Owner: {m.owner?.name ?? 'Unassigned'}</span>
                  {m.completedAt && <span>Completed: {formatShortDate(m.completedAt)}</span>}
                </div>
              </div>

              {canManage && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openModal(m)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60"
                    title="Edit Milestone"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(m.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60"
                    title="Delete Milestone"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalItem !== undefined && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setModalItem(undefined)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {modalItem ? 'Edit Milestone' : 'Add Milestone'}
              </h3>
              <button
                type="button"
                onClick={() => setModalItem(undefined)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="space-y-3"
            >
              {saveMutation.isError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600">
                  {(saveMutation.error as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message ?? 'Failed to save milestone'}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Title *
                </label>
                <input
                  required
                  minLength={2}
                  className={inputClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    className={inputClass}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="DELAYED">Delayed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Due Date
                  </label>
                  <input
                    type="date"
                    className={inputClass}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Owner
                  </label>
                  <select
                    className={inputClass}
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                  >
                    <option value="">— Unassigned —</option>
                    {(usersQuery.data ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={orderIndex}
                    onChange={(e) => setOrderIndex(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saveMutation.isPending ? 'Saving…' : 'Save Milestone'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalItem(undefined)}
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
