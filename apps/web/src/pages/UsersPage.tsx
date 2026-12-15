import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Search,
  Plus,
  Edit2,
  Lock,
  Unlock,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  EyeOff,
  AlertCircle,
  Copy,
  CheckCircle,
  GitBranch,
  LayoutList,
} from 'lucide-react';
import {
  getUsers,
  createUser,
  updateUserOrg,
  updateUserStatus,
  getDepartments,
  getDesignations,
  getAssignableRoles,
  isLeadershipRole,
} from '../lib/hrm-api';
import { listBranches } from '../lib/admin-console-api';
import { getHrShiftsAndUsers } from '../lib/attendance-api';
import type { User, UserRole } from '../types';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmployeeHierarchyView } from '../components/users/EmployeeHierarchyView';
import { useAuth } from '../hooks/useAuth';

// ─── Constants ────────────────────────────────────────────────────────────────
const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'];
const ROLE_BADGE: Record<string, string> = {
  SUPER_ADMIN: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  ADMIN: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  HR_MANAGER: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  HR_EXECUTIVE: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  RECRUITER: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  FINANCE_MANAGER: 'bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300',
  FINANCE_EXECUTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  MANAGER: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  TEAM_LEAD: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  EMPLOYEE: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 transition placeholder-slate-400';

// ─── Create User Schema ───────────────────────────────────────────────────────
const createUserSchema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Invalid work email'),
  personalEmail: z.string().email('Invalid personal email').optional().or(z.literal('')),
  password: z
    .string()
    .optional()
    .refine(
      (val) => !val || (val.length >= 8 && /[A-Z]/.test(val) && /[a-z]/.test(val) && /[0-9]/.test(val)),
      'Min 8 chars with uppercase, lowercase, and number',
    ),
  role: z.string().min(1, 'Role required') as z.ZodType<UserRole>,
  departmentId: z.string().optional().nullable(),
  designationId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  branchId: z.string().optional().nullable(),
  shiftConfigId: z.string().optional().nullable(),
  employeeCode: z.string().optional(),
});

type CreateUserForm = z.infer<typeof createUserSchema>;

// ─── Edit Org Schema ──────────────────────────────────────────────────────────
const editOrgSchema = z.object({
  role: z.string().optional() as z.ZodType<UserRole | undefined>,
  departmentId: z.string().optional().nullable(),
  designationId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
});
type EditOrgForm = z.infer<typeof editOrgSchema>;

// ─── Reusable UI ──────────────────────────────────────────────────────────────
function FormField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ─── Create User Modal ────────────────────────────────────────────────────────
function CreateUserModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [showPass, setShowPass] = useState(false);
  const [createdResult, setCreatedResult] = useState<{
    tempPassword: string;
    inviteSent: boolean;
    sentTo: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: depts } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
  });
  const { data: desigs } = useQuery({
    queryKey: ['designations-all'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
  });
  const { data: roles } = useQuery({
    queryKey: ['roles-assignable'],
    queryFn: () => getAssignableRoles().then((r) => r.data.roles),
  });

  const { data: managers } = useQuery({
    queryKey: ['users-managers'],
    queryFn: () =>
      getUsers({ isActive: true, limit: 100 }).then((r) =>
        (r.data.users ?? []).filter((u) => isLeadershipRole(u.role)),
      ),
  });
  const { data: branches } = useQuery({
    queryKey: ['branches-all'],
    queryFn: () => listBranches().then((r) => (r.data.branches ?? []).filter((b) => b.isActive)),
  });
  const { data: shifts } = useQuery({
    queryKey: ['shifts-all'],
    queryFn: () => getHrShiftsAndUsers().then((r) => r.data.shifts ?? []),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserForm>({ resolver: zodResolver(createUserSchema) });

  const [noDesignation, setNoDesignation] = useState(false);
  const [desigValidationError, setDesigValidationError] = useState<string | null>(null);

  const selectedDeptId = watch('departmentId') || '';
  const selectedDesigId = watch('designationId') || '';
  const selectedRole = watch('role') || '';

  const deptSpecificDesigs = (desigs ?? []).filter(
    (d) => selectedDeptId && d.departmentId === selectedDeptId,
  );
  const companyWideDesigs = (desigs ?? []).filter((d) => !d.departmentId);
  const selectedDesigObj = (desigs ?? []).find((d) => d.id === selectedDesigId) ?? null;
  const createDeptMismatch = Boolean(
    selectedDesigObj?.departmentId && selectedDesigObj.departmentId !== selectedDeptId,
  );
  const suggestedRoleObj =
    selectedDesigObj?.defaultRoleCode && selectedDesigObj.defaultRoleCode !== selectedRole
      ? (roles ?? []).find((r) => r.code === selectedDesigObj.defaultRoleCode) ?? null
      : null;

  const mutation = useMutation({
    mutationFn: (data: CreateUserForm) => {
      const profile: Record<string, string> = {};
      if (data.employeeCode) profile.employeeCode = data.employeeCode;
      if (data.personalEmail) profile.personalEmail = data.personalEmail;

      return createUser({
        name: data.name,
        email: data.email,
        password: data.password || undefined,
        role: data.role,
        departmentId: data.departmentId || null,
        designationId: noDesignation ? null : data.designationId || null,
        managerId: data.managerId || null,
        branchId: data.branchId || null,
        shiftConfigId: data.shiftConfigId || null,
        profile: Object.keys(profile).length > 0 ? profile : undefined,
      });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['users-hierarchy'] });
      qc.invalidateQueries({ queryKey: ['designation-unassigned-users'] });
      setCreatedResult({
        tempPassword: res.data.tempPassword,
        inviteSent: res.data.inviteSent,
        sentTo: res.data.sentTo,
      });
    },
  });

  const onCreateSubmit = (data: CreateUserForm) => {
    if (!noDesignation && !data.designationId) {
      setDesigValidationError('Select a designation or check "No designation" below');
      return;
    }
    if (createDeptMismatch) {
      setDesigValidationError(
        'Selected designation belongs to another department. Choose a company-wide or matching designation.',
      );
      return;
    }
    setDesigValidationError(null);
    mutation.mutate(data);
  };

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (createdResult) {
    return (
      <Modal title="User Created Successfully" onClose={onClose}>
        <div className="space-y-4">
          {createdResult.inviteSent ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    Invite email sent to {createdResult.sentTo}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                    The employee received their username and temporary password, and will be forced
                    to change it on first login.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Email could not be sent — share this temporary password manually
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    They will be forced to change it on first login.
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-sm">
            <span className="flex-1 break-all">{createdResult.tempPassword}</span>
            <button
              type="button"
              onClick={() => copyToClipboard(createdResult.tempPassword)}
              className="shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-white dark:hover:bg-slate-700 transition"
            >
              {copied ? <CheckCircle className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition"
          >
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Create New Employee" onClose={onClose}>
      <form
        onSubmit={handleSubmit(onCreateSubmit)}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {mutation.isError && (
          <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
            {(mutation.error as { response?: { data?: { message?: string } } })?.response?.data
              ?.message ?? 'Failed to create user'}
          </div>
        )}

        <FormField label="Full Name *" error={errors.name?.message}>
          <input className={inputClass} {...register('name')} placeholder="John Doe" />
        </FormField>
        <FormField label="Work Email (Login) *" error={errors.email?.message}>
          <input className={inputClass} {...register('email')} placeholder="john@company.com" />
        </FormField>

        <div className="sm:col-span-2">
          <FormField label="Personal Email (for Invite)" error={errors.personalEmail?.message}>
            <input
              className={inputClass}
              {...register('personalEmail')}
              placeholder="john.personal@gmail.com (falls back to Work Email if blank)"
            />
          </FormField>
        </div>

        <div className="sm:col-span-2">
          <FormField label="Temporary Password (optional)" error={errors.password?.message}>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                className={`${inputClass} pr-10`}
                {...register('password')}
                placeholder="Leave blank to auto-generate a secure password"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                tabIndex={-1}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </FormField>
        </div>

        <FormField label="Role *" error={errors.role?.message}>
          <select className={inputClass} {...register('role')}>
            <option value="">Select role</option>
            {roles?.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Employee Code">
          <input
            className={inputClass}
            {...register('employeeCode')}
            placeholder="Auto-generated if blank (e.g. EMP-0001)"
          />
        </FormField>

        <FormField label="Department">
          <select className={inputClass} {...register('departmentId')}>
            <option value="">— None —</option>
            {depts?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={noDesignation ? 'Designation (Skipped)' : 'Designation *'} error={desigValidationError ?? undefined}>
          <select
            className={inputClass}
            disabled={noDesignation}
            {...register('designationId', {
              onChange: () => setDesigValidationError(null),
            })}
          >
            <option value="">{noDesignation ? '— No designation —' : 'Select designation...'}</option>
            {deptSpecificDesigs.length > 0 && (
              <optgroup label="Selected Department">
                {deptSpecificDesigs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (L{d.level})
                  </option>
                ))}
              </optgroup>
            )}
            {companyWideDesigs.length > 0 && (
              <optgroup label="Company-Wide">
                {companyWideDesigs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (L{d.level})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={noDesignation}
              onChange={(e) => {
                const checked = e.target.checked;
                setNoDesignation(checked);
                setDesigValidationError(null);
                if (checked) setValue('designationId', '');
              }}
              className="rounded border-slate-300"
            />
            No designation (e.g. Platform Super Admin)
          </label>
          {createDeptMismatch && (
            <p className="mt-1 text-[11px] text-amber-600">
              This designation is linked to another department. Please re-select.
            </p>
          )}
          {suggestedRoleObj && (
            <div className="mt-1.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-indigo-700 dark:text-indigo-300">
              <span>
                Suggested role: <strong>{suggestedRoleObj.label}</strong>
              </span>
              <button
                type="button"
                onClick={() => setValue('role', suggestedRoleObj.code as UserRole)}
                className="font-semibold underline hover:no-underline"
              >
                Apply
              </button>
            </div>
          )}
        </FormField>

        <FormField label="Work Location / Branch">
          <select className={inputClass} {...register('branchId')}>
            <option value="">— None —</option>
            {branches?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} {b.city ? `(${b.city})` : ''}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Shift">
          <select className={inputClass} {...register('shiftConfigId')}>
            <option value="">— Default Shift —</option>
            {shifts?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.startTime}–{s.endTime})
              </option>
            ))}
          </select>
        </FormField>

        <div className="sm:col-span-2">
          <FormField label="Manager">
            <select className={inputClass} {...register('managerId')}>
              <option value="">— None —</option>
              {managers?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="sm:col-span-2 flex gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {mutation.isPending ? 'Creating…' : 'Create Employee'}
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
    </Modal>
  );
}

// ─── Edit Org Modal ───────────────────────────────────────────────────────────
function EditOrgModal({ user: target, onClose }: { user: User; onClose: () => void }) {
  const qc = useQueryClient();

  const { data: depts } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
  });
  const { data: desigs } = useQuery({
    queryKey: ['designations-all'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
  });
  const { data: roles } = useQuery({
    queryKey: ['roles-assignable'],
    queryFn: () => getAssignableRoles().then((r) => r.data.roles),
  });
  const { data: managers } = useQuery({
    queryKey: ['users-managers'],
    queryFn: () =>
      getUsers({ isActive: true, limit: 100 }).then((r) =>
        (r.data.users ?? []).filter((u) => isLeadershipRole(u.role)),
      ),
  });
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EditOrgForm>({
    resolver: zodResolver(editOrgSchema),
    defaultValues: {
      role: target.role,
      departmentId: target.departmentId,
      designationId: target.designationId,
      managerId: target.managerId,
    },
  });

  const editDeptId = watch('departmentId') || '';
  const editDesigId = watch('designationId') || '';
  const editDeptSpecificDesigs = (desigs ?? []).filter(
    (d) => editDeptId && d.departmentId === editDeptId,
  );
  const editCompanyWideDesigs = (desigs ?? []).filter((d) => !d.departmentId);
  const editSelectedDesigObj = (desigs ?? []).find((d) => d.id === editDesigId) ?? null;
  const editDeptMismatch = Boolean(
    editSelectedDesigObj?.departmentId && editSelectedDesigObj.departmentId !== editDeptId,
  );

  const mutation = useMutation({
    mutationFn: (data: EditOrgForm) =>
      updateUserOrg(target.id, {
        role: data.role,
        departmentId: data.departmentId || null,
        designationId: data.designationId || null,
        managerId: data.managerId || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['users-hierarchy'] });
      qc.invalidateQueries({ queryKey: ['user-detail', target.id] });
      qc.invalidateQueries({ queryKey: ['employee-timeline', target.id] });
      onClose();
    },
  });

  return (
    <Modal title={`Edit Org Placement — ${target.name}`} onClose={onClose}>
      <form
        onSubmit={handleSubmit((d) => mutation.mutate(d))}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {mutation.isError && (
          <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
            {(mutation.error as { response?: { data?: { message?: string } } })?.response?.data
              ?.message ?? 'Failed to update'}
          </div>
        )}

        <div className="sm:col-span-2">
          <FormField label="Role" error={errors.role?.message}>
            <select className={inputClass} {...register('role')}>
              <option value="">Select role</option>
              {roles?.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField label="Department">
          <select className={inputClass} {...register('departmentId')}>
            <option value="">— None —</option>
            {depts?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Designation">
          <select className={inputClass} {...register('designationId')}>
            <option value="">— No designation —</option>
            {editDeptSpecificDesigs.length > 0 && (
              <optgroup label="Selected Department">
                {editDeptSpecificDesigs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (L{d.level})
                  </option>
                ))}
              </optgroup>
            )}
            {editCompanyWideDesigs.length > 0 && (
              <optgroup label="Company-Wide">
                {editCompanyWideDesigs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (L{d.level})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {editDeptMismatch && (
            <p className="mt-1 text-[11px] text-amber-600">
              Current designation is linked to another department. Choose a company-wide or matching
              designation before saving.
            </p>
          )}
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Manager">
            <select className={inputClass} {...register('managerId')}>
              <option value="">— None —</option>
              {managers?.filter((u) => u.id !== target.id).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="sm:col-span-2 flex gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            {mutation.isPending ? 'Saving…' : 'Save Changes'}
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
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export const UsersPage: React.FC = () => {
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<UserRole | ''>('');
  const [filterDept, setFilterDept] = useState('');
  const [filterDesig, setFilterDesig] = useState('');
  const [filterActive, setFilterActive] = useState<boolean | undefined>(true);
  const [viewMode, setViewMode] = useState<'table' | 'hierarchy'>('table');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editOrgUser, setEditOrgUser] = useState<User | null>(null);

  const isAdmin = me ? ADMIN_ROLES.includes(me.role) : false;

  const { data: depts } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
  });
  const { data: desigs } = useQuery({
    queryKey: ['designations-all'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, search, filterRole, filterDept, filterDesig, filterActive],
    queryFn: () =>
      getUsers({
        page,
        limit: 20,
        search: search || undefined,
        role: filterRole || undefined,
        departmentId: filterDept || undefined,
        designationId: filterDesig || undefined,
        isActive: filterActive,
      }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: viewMode === 'table',
  });

  const hierarchyQuery = useQuery({
    queryKey: ['users-hierarchy', filterRole, filterDept, filterDesig, filterActive],
    queryFn: async () => {
      const baseParams = {
        limit: 100,
        role: filterRole || undefined,
        departmentId: filterDept || undefined,
        designationId: filterDesig || undefined,
        isActive: filterActive,
      };
      const first = await getUsers({ ...baseParams, page: 1 }).then((r) => r.data);
      const allUsers = [...(first.users ?? [])];
      const totalPages = Math.min(first.meta?.totalPages ?? 1, 10);
      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            getUsers({ ...baseParams, page: i + 2 }).then((r) => r.data.users ?? []),
          ),
        );
        for (const batch of rest) allUsers.push(...batch);
      }
      return { users: allUsers, total: first.meta?.total ?? allUsers.length };
    },
    enabled: viewMode === 'hierarchy',
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { isActive?: boolean; unlockAccount?: boolean } }) =>
      updateUserStatus(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['users-hierarchy'] });
    },
  });

  const users = data?.users ?? [];
  const hierarchyUsers = hierarchyQuery.data?.users ?? [];
  const meta = data?.meta;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Employees</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {viewMode === 'hierarchy'
                  ? `${hierarchyQuery.data?.total ?? hierarchyUsers.length} total employees`
                  : `${meta?.total ?? 0} total employees`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('hierarchy')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    viewMode === 'hierarchy'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Hierarchy
                </button>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Employee
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                placeholder="Search by name, email or code…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <select
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              value={filterRole}
              onChange={(e) => { setFilterRole(e.target.value as UserRole | ''); setPage(1); }}
            >
              <option value="">All Roles</option>
              {(['SUPER_ADMIN','ADMIN','HR_MANAGER','HR_EXECUTIVE','RECRUITER','FINANCE_MANAGER','FINANCE_EXECUTIVE','MANAGER','TEAM_LEAD','EMPLOYEE'] as UserRole[]).map((r) => (
                <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              value={filterDept}
              onChange={(e) => { setFilterDept(e.target.value); setPage(1); }}
            >
              <option value="">All Departments</option>
              {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              value={filterDesig}
              onChange={(e) => { setFilterDesig(e.target.value); setPage(1); }}
            >
              <option value="">All Designations</option>
              {desigs?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              value={filterActive === undefined ? '' : String(filterActive)}
              onChange={(e) => {
                const v = e.target.value;
                setFilterActive(v === '' ? undefined : v === 'true');
                setPage(1);
              }}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
              <option value="">All Status</option>
            </select>
          </div>

          {/* Table or Hierarchy */}
          {viewMode === 'hierarchy' ? (
            hierarchyQuery.isLoading ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : hierarchyQuery.isError ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900 text-center py-12 px-4 text-sm text-rose-600 dark:text-rose-400">
                Failed to load employee hierarchy. Please try again.
              </div>
            ) : (
              <EmployeeHierarchyView
                users={hierarchyUsers}
                search={search}
                isAdmin={isAdmin}
                currentUserId={me?.id}
                onSelectUser={(id) => navigate(`/users/${id}`)}
                onEditOrg={(u) => setEditOrgUser(u)}
              />
            )
          ) : (
          <>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-20 text-sm text-slate-500">No employees found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="text-left px-5 py-3 font-semibold">Employee</th>
                      <th className="text-left px-5 py-3 font-semibold">Role</th>
                      <th className="text-left px-5 py-3 font-semibold hidden md:table-cell">Department</th>
                      <th className="text-left px-5 py-3 font-semibold hidden lg:table-cell">Designation</th>
                      <th className="text-left px-5 py-3 font-semibold">Status</th>
                      {isAdmin && <th className="text-right px-5 py-3 font-semibold">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => (
                      <tr
                        key={u.id}
                        onClick={() => navigate(`/users/${u.id}`)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950/60 flex items-center justify-center text-brand-600 dark:text-brand-400 text-xs font-bold shrink-0">
                              {u.name[0]?.toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white text-xs">{u.name}</p>
                              <p className="text-[11px] text-slate-500">{u.email}</p>
                              {u.profile?.employeeCode && (
                                <p className="text-[10px] text-slate-400 font-mono">{u.profile.employeeCode}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${ROLE_BADGE[u.role] ?? ''}`}>
                            {u.role.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3 hidden md:table-cell text-xs text-slate-700 dark:text-slate-300">
                          {u.department?.name ?? <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-5 py-3 hidden lg:table-cell text-xs text-slate-700 dark:text-slate-300">
                          {u.designation?.name ?? <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                u.isActive
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              }`}
                            >
                              {u.isActive ? 'Active' : 'Inactive'}
                            </span>
                            {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                              <span title="Account locked">
                                <Lock className="w-3.5 h-3.5 text-amber-500" />
                              </span>
                            )}
                          </div>
                        </td>
                        {isAdmin && (
                          <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditOrgUser(u)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60 transition"
                                title="Edit org placement"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    statusMutation.mutate({ id: u.id, payload: { unlockAccount: true } })
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition"
                                  title="Unlock account"
                                >
                                  <Unlock className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {u.isActive ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    statusMutation.mutate({ id: u.id, payload: { isActive: false } })
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 transition"
                                  title="Deactivate"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    statusMutation.mutate({ id: u.id, payload: { isActive: true } })
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition"
                                  title="Activate"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                </button>
                              )}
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

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {meta.page} of {meta.totalPages} · {meta.total} total
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          </>
          )}
        </main>
      </div>

      {showCreate && <CreateUserModal onClose={() => setShowCreate(false)} />}
      {editOrgUser && <EditOrgModal user={editOrgUser} onClose={() => setEditOrgUser(null)} />}
    </div>
  );
};
