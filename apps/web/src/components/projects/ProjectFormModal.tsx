import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { getDepartments, getUsers } from '../../lib/hrm-api';
import { createProject, updateProject } from '../../lib/projects-api';
import type { ProjectDetail, WorkPriority } from '../../types';
import { toInputDate } from '../departments/department-ui.utils';

interface ProjectFormModalProps {
  project?: ProjectDetail | null;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  project,
  onClose,
  onCreated,
}) => {
  const qc = useQueryClient();
  const isEdit = Boolean(project);

  const [code, setCode] = useState(project?.code ?? '');
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [clientName, setClientName] = useState(project?.clientName ?? '');
  const [owningDepartmentId, setOwningDepartmentId] = useState(project?.owningDepartmentId ?? '');
  const [projectManagerId, setProjectManagerId] = useState(project?.projectManagerId ?? '');
  const [sponsorId, setSponsorId] = useState(project?.sponsorId ?? '');
  const [priority, setPriority] = useState<WorkPriority>(project?.priority ?? 'MEDIUM');
  const [startDate, setStartDate] = useState(toInputDate(project?.startDate));
  const [targetDate, setTargetDate] = useState(toInputDate(project?.targetDate));
  const [budget, setBudget] = useState(
    project?.budget !== null && project?.budget !== undefined ? String(project.budget) : '',
  );
  const [spentBudget, setSpentBudget] = useState(
    project?.spentBudget !== undefined ? String(project.spentBudget) : '0',
  );
  const [isBillableDefault, setIsBillableDefault] = useState(project?.isBillableDefault ?? true);
  const [participatingIds, setParticipatingIds] = useState<string[]>([]);

  const deptsQuery = useQuery({
    queryKey: ['departments', 'active-select'],
    queryFn: () => getDepartments({ isActive: true }).then((r) => r.data.departments ?? []),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const mutation = useMutation({
    mutationFn: () => {
      const parsedBudget = budget.trim() ? Number(budget.trim()) : null;
      if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 0)) {
        throw new Error('Budget must be a non-negative number');
      }

      if (isEdit && project) {
        const parsedSpent = spentBudget.trim() ? Number(spentBudget.trim()) : 0;
        return updateProject(project.id, {
          name: name.trim(),
          description: description.trim() || null,
          clientName: clientName.trim() || null,
          owningDepartmentId: owningDepartmentId || undefined,
          projectManagerId: projectManagerId || null,
          sponsorId: sponsorId || null,
          startDate: startDate || null,
          targetDate: targetDate || null,
          priority,
          budget: parsedBudget,
          spentBudget: Number.isNaN(parsedSpent) ? 0 : parsedSpent,
          isBillableDefault,
        });
      }

      return createProject({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || null,
        clientName: clientName.trim() || null,
        owningDepartmentId,
        projectManagerId: projectManagerId || null,
        sponsorId: sponsorId || null,
        participatingDepartments: participatingIds
          .filter((id) => id !== owningDepartmentId)
          .map((departmentId) => ({ departmentId, role: 'CONTRIBUTING' })),
        startDate: startDate || null,
        targetDate: targetDate || null,
        priority,
        budget: parsedBudget,
        isBillableDefault,
      });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      if (project?.id) {
        qc.invalidateQueries({ queryKey: ['project', project.id] });
      }
      onClose();
      if (!isEdit && onCreated && res.data.project?.id) {
        onCreated(res.data.project.id);
      }
    },
  });

  const depts = deptsQuery.data ?? [];
  const users = usersQuery.data ?? [];

  const toggleParticipating = (id: string) => {
    setParticipatingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            {isEdit ? `Edit Project — ${project?.code}` : 'Create Project'}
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
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
              {(mutation.error as { response?: { data?: { message?: string } }; message?: string })
                ?.response?.data?.message ??
                mutation.error?.message ??
                'Failed to save project'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Code *
              </label>
              <input
                required
                disabled={isEdit}
                minLength={2}
                maxLength={25}
                className={`${inputClass} disabled:opacity-60`}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. ERP-2026"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Priority
              </label>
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

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Name *
              </label>
              <input
                required
                minLength={2}
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Enterprise Work Platform Rollout"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Owning Department *
              </label>
              <select
                required
                className={inputClass}
                value={owningDepartmentId}
                onChange={(e) => setOwningDepartmentId(e.target.value)}
              >
                <option value="">— Select Department —</option>
                {depts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Client / Internal Sponsor Label
              </label>
              <input
                className={inputClass}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Internal Enterprise"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Manager
              </label>
              <select
                className={inputClass}
                value={projectManagerId}
                onChange={(e) => setProjectManagerId(e.target.value)}
              >
                <option value="">— Unassigned —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Sponsor
              </label>
              <select
                className={inputClass}
                value={sponsorId}
                onChange={(e) => setSponsorId(e.target.value)}
              >
                <option value="">— Unassigned —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Start Date
              </label>
              <input
                type="date"
                className={inputClass}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Target Completion Date
              </label>
              <input
                type="date"
                className={inputClass}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Approved Budget
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputClass}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. 2500000"
              />
            </div>

            {isEdit && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Spent Budget
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={inputClass}
                  value={spentBudget}
                  onChange={(e) => setSpentBudget(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Objectives & Description
              </label>
              <textarea
                rows={3}
                className={inputClass}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key deliverables, scope, and business objectives"
              />
            </div>

            {!isEdit && (
              <div className="space-y-2 sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Participating Departments (optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {depts
                    .filter((d) => d.id !== owningDepartmentId)
                    .map((d) => {
                      const checked = participatingIds.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleParticipating(d.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            checked
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {d.name} ({d.code})
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isBillableDefault}
                onChange={(e) => setIsBillableDefault(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Billable by default for timesheet entries
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
            >
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Project' : 'Create Project'}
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
