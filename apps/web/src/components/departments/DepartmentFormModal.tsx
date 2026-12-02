import React, { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import { createDepartment, getDepartments, getUsers, updateDepartment } from '../../lib/hrm-api';
import type { Department } from '../../types';

const deptSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(80),
  code: z
    .string()
    .trim()
    .min(2, 'Code must be at least 2 characters')
    .max(20)
    .transform((v) => v.toUpperCase()),
  description: z.string().max(500).optional(),
  headId: z.string().optional().nullable(),
  parentDepartmentId: z.string().optional().nullable(),
  budget: z.string().optional(),
  budgetCurrency: z.string().min(3).max(6).default('LKR'),
  branchLocation: z.string().max(120).optional(),
  costCenter: z.string().max(50).optional(),
  objectivesSummary: z.string().max(1000).optional(),
});

type DeptForm = z.infer<typeof deptSchema>;

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 transition placeholder-slate-400';

interface DepartmentFormModalProps {
  dept?: Department | null;
  onClose: () => void;
}

export const DepartmentFormModal: React.FC<DepartmentFormModalProps> = ({ dept, onClose }) => {
  const qc = useQueryClient();
  const isEdit = Boolean(dept);

  const { data: activeUsers, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users-active'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const { data: allDeptsData } = useQuery({
    queryKey: ['departments', 'all-for-select'],
    queryFn: () => getDepartments({ isActive: true }).then((r) => r.data.departments ?? []),
  });

  const deptMembers = (activeUsers ?? []).filter(
    (u) => dept && (u.departmentId === dept.id || u.department?.id === dept.id),
  );
  const otherUsers = (activeUsers ?? []).filter(
    (u) => !dept || (u.departmentId !== dept.id && u.department?.id !== dept.id),
  );
  const parentOptions = (allDeptsData ?? []).filter((d) => d.id !== dept?.id);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<DeptForm>({
    resolver: zodResolver(deptSchema),
    defaultValues: {
      name: dept?.name ?? '',
      code: dept?.code ?? '',
      description: dept?.description ?? '',
      headId: dept?.headId ?? '',
      parentDepartmentId: dept?.parentDepartmentId ?? '',
      budget: dept?.budget !== null && dept?.budget !== undefined ? String(dept.budget) : '',
      budgetCurrency: dept?.budgetCurrency ?? 'LKR',
      branchLocation: dept?.branchLocation ?? '',
      costCenter: dept?.costCenter ?? '',
      objectivesSummary: dept?.objectivesSummary ?? '',
    },
  });

  useEffect(() => {
    if (isEdit && activeUsers && dept?.headId && !isDirty) {
      setValue('headId', dept.headId);
    }
  }, [isEdit, activeUsers, dept?.headId, isDirty, setValue]);

  const mutation = useMutation({
    mutationFn: (form: DeptForm) => {
      const parsedBudget =
        form.budget && form.budget.trim() !== '' ? Number(form.budget.trim()) : null;

      if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 0)) {
        throw new Error('Budget must be a non-negative number');
      }

      const payload = {
        name: form.name,
        code: form.code,
        description: form.description?.trim() || null,
        headId: form.headId || null,
        parentDepartmentId: form.parentDepartmentId || null,
        budget: parsedBudget,
        budgetCurrency: form.budgetCurrency || 'LKR',
        branchLocation: form.branchLocation?.trim() || null,
        costCenter: form.costCenter?.trim() || null,
        objectivesSummary: form.objectivesSummary?.trim() || null,
      };

      return isEdit ? updateDepartment(dept!.id, payload) : createDepartment(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['department-tree'] });
      if (dept?.id) {
        qc.invalidateQueries({ queryKey: ['department', dept.id] });
        qc.invalidateQueries({ queryKey: ['department-projects', dept.id] });
        qc.invalidateQueries({ queryKey: ['department-report', dept.id] });
      }
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            {isEdit ? `Edit Department — ${dept?.name}` : 'Create Department'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="p-5 space-y-4">
          {mutation.isError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
              {(mutation.error as { response?: { data?: { message?: string } }; message?: string })
                ?.response?.data?.message ??
                mutation.error?.message ??
                'Failed to save department'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Department Name *
              </label>
              <input className={inputClass} {...register('name')} placeholder="e.g. Engineering" />
              {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Department Code *
              </label>
              <input className={inputClass} {...register('code')} placeholder="e.g. ENG" />
              {errors.code && <p className="text-xs text-red-500">{errors.code.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Department Head
              </label>
              <select className={inputClass} {...register('headId')}>
                <option value="">— None —</option>
                {isLoadingUsers && (
                  <option value="" disabled>
                    Loading employees…
                  </option>
                )}
                {deptMembers.length > 0 && (
                  <optgroup label="Department Members">
                    {deptMembers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherUsers.length > 0 && (
                  <optgroup label={deptMembers.length > 0 ? 'Other Active Users' : 'Active Users'}>
                    {otherUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Parent Department
              </label>
              <select className={inputClass} {...register('parentDepartmentId')}>
                <option value="">— Top-Level Department —</option>
                {parentOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Department Budget
              </label>
              <div className="flex gap-2">
                <select className={`${inputClass} w-24 shrink-0`} {...register('budgetCurrency')}>
                  <option value="LKR">LKR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={inputClass}
                  {...register('budget')}
                  placeholder="e.g. 5000000"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cost Center
              </label>
              <input className={inputClass} {...register('costCenter')} placeholder="e.g. CC-ENG-050" />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Branch / Location
              </label>
              <input
                className={inputClass}
                {...register('branchLocation')}
                placeholder="e.g. HQ - Floor 4"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                rows={2}
                className={inputClass}
                {...register('description')}
                placeholder="Department charter and responsibilities"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Objectives Summary
              </label>
              <textarea
                rows={2}
                className={inputClass}
                {...register('objectivesSummary')}
                placeholder="High-level departmental objectives for the current cycle"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || mutation.isPending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
            >
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Department'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
