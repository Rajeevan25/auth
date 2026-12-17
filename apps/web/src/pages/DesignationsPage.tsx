import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Home,
  LayoutList,
  Power,
  PowerOff,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  createDesignation,
  deactivateDesignation,
  getDepartments,
  getDesignationPacks,
  getDesignations,
  getUnassignedDesignationUsers,
  reactivateDesignation,
  updateDesignation,
  updateDesignationPackStatus,
} from '../lib/hrm-api';
import type { Designation, DesignationCategory, DesignationTrack } from '../types';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

type ViewTab = 'active' | 'library' | 'inactive';

const CATEGORY_OPTIONS: Array<{ label: string; value: DesignationCategory }> = [
  { label: 'General', value: 'GENERAL' },
  { label: 'Executive', value: 'EXECUTIVE' },
  { label: 'Management', value: 'MANAGEMENT' },
  { label: 'Operations', value: 'OPERATIONS' },
  { label: 'HR & People', value: 'HR' },
  { label: 'Finance & Payroll', value: 'FINANCE' },
  { label: 'Technical', value: 'TECHNICAL' },
  { label: 'Sales & Retail', value: 'SALES' },
  { label: 'Support & Admin', value: 'SUPPORT' },
];

const TRACK_OPTIONS: Array<{ label: string; short: string; value: DesignationTrack }> = [
  { label: 'Individual Contributor', short: 'IC', value: 'INDIVIDUAL_CONTRIBUTOR' },
  { label: 'Management', short: 'Mgmt', value: 'MANAGEMENT' },
  { label: 'Executive', short: 'Exec', value: 'EXECUTIVE' },
];

const SUGGESTED_ROLE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'None (Manual Role Selection)', value: '' },
  { label: 'Employee (EMPLOYEE)', value: 'EMPLOYEE' },
  { label: 'Team Lead (TEAM_LEAD)', value: 'TEAM_LEAD' },
  { label: 'Manager (MANAGER)', value: 'MANAGER' },
  { label: 'HR Executive (HR_EXECUTIVE)', value: 'HR_EXECUTIVE' },
  { label: 'HR Manager (HR_MANAGER)', value: 'HR_MANAGER' },
  { label: 'Recruiter (RECRUITER)', value: 'RECRUITER' },
  { label: 'Finance Executive (FINANCE_EXECUTIVE)', value: 'FINANCE_EXECUTIVE' },
  { label: 'Finance Manager (FINANCE_MANAGER)', value: 'FINANCE_MANAGER' },
  { label: 'Shift Supervisor (SHIFT_SUPERVISOR)', value: 'SHIFT_SUPERVISOR' },
  { label: 'Branch Manager (BRANCH_MANAGER)', value: 'BRANCH_MANAGER' },
  { label: 'Operations Manager (OPERATIONS_MANAGER)', value: 'OPERATIONS_MANAGER' },
  { label: 'Training Coordinator (TRAINING_COORDINATOR)', value: 'TRAINING_COORDINATOR' },
  { label: 'Asset Manager (ASSET_MANAGER)', value: 'ASSET_MANAGER' },
  { label: 'Compliance Officer (COMPLIANCE_OFFICER)', value: 'COMPLIANCE_OFFICER' },
];

const desigSchema = z.object({
  name: z.string().trim().min(2, 'Name required (min 2 chars)').max(80),
  code: z
    .string()
    .trim()
    .min(2, 'Code required (min 2 chars)')
    .max(30, 'Max 30 chars')
    .transform((v) => v.toUpperCase().replace(/[\s-]+/g, '_')),
  level: z.coerce.number().int().min(0, 'Min 0').max(20, 'Max 20'),
  leaveQuota: z.coerce.number().int().min(0).max(365),
  category: z.enum([
    'EXECUTIVE',
    'MANAGEMENT',
    'HR',
    'FINANCE',
    'OPERATIONS',
    'TECHNICAL',
    'SALES',
    'SUPPORT',
    'GENERAL',
  ]),
  track: z.enum(['INDIVIDUAL_CONTRIBUTOR', 'MANAGEMENT', 'EXECUTIVE']),
  departmentId: z.string().optional().nullable(),
  wfhEligible: z.boolean(),
  defaultRoleCode: z.string().optional().nullable(),
  description: z.string().max(500).optional(),
});
type DesigForm = z.infer<typeof desigSchema>;

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 transition placeholder-slate-400';

function FormField({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

function DesigFormModal({
  desig,
  departments,
  onClose,
}: {
  desig?: Designation | null;
  departments: Array<{ id: string; name: string; code: string }>;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const isEdit = Boolean(desig);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DesigForm>({
    resolver: zodResolver(desigSchema),
    defaultValues: {
      name: desig?.name ?? '',
      code: desig?.code ?? '',
      level: desig?.level ?? 4,
      leaveQuota: desig?.leaveQuota ?? 18,
      category: desig?.category ?? 'GENERAL',
      track: desig?.track ?? 'INDIVIDUAL_CONTRIBUTOR',
      departmentId: desig?.departmentId ?? '',
      wfhEligible: desig?.wfhEligible ?? true,
      defaultRoleCode: desig?.defaultRoleCode ?? '',
      description: desig?.description ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (data: DesigForm) => {
      const payload = {
        ...data,
        departmentId: data.departmentId ? data.departmentId : null,
        defaultRoleCode: data.defaultRoleCode ? data.defaultRoleCode : null,
        description: data.description?.trim() || null,
      };
      return isEdit ? updateDesignation(desig!.id, payload) : createDesignation(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designations'] });
      qc.invalidateQueries({ queryKey: ['designation-packs'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            {isEdit ? `Edit Designation — ${desig?.name}` : 'Create Designation'}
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
              {(mutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
                'Failed to save designation'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Designation Name *" error={errors.name?.message}>
              <input
                className={inputClass}
                {...register('name')}
                placeholder="e.g. Operations Manager, Charge Nurse"
              />
            </FormField>
            <FormField label="Code *" error={errors.code?.message}>
              <input className={inputClass} {...register('code')} placeholder="e.g. OPS_MGR" />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Category *" error={errors.category?.message}>
              <select className={inputClass} {...register('category')}>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Career Track *" error={errors.track?.message}>
              <select className={inputClass} {...register('track')}>
                {TRACK_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Level (0–20) *" hint="0 = Trainee, 12 = Manager, 17+ = Director" error={errors.level?.message}>
              <input type="number" min={0} max={20} className={inputClass} {...register('level')} />
            </FormField>
            <FormField label="Leave Quota (days) *" error={errors.leaveQuota?.message}>
              <input type="number" min={0} max={365} className={inputClass} {...register('leaveQuota')} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Department Link (Optional)"
              hint="Leave blank for company-wide titles"
              error={errors.departmentId?.message}
            >
              <select className={inputClass} {...register('departmentId')}>
                <option value="">Company-wide (All Departments)</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField
              label="Suggested Default Role"
              hint="UI suggestion only; RBAC guardrails still apply"
              error={errors.defaultRoleCode?.message}
            >
              <select className={inputClass} {...register('defaultRoleCode')}>
                {SUGGESTED_ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              {...register('wfhEligible')}
              className="mt-0.5 rounded border-slate-300 text-brand-600"
            />
            <span className="text-xs">
              <strong className="block text-slate-800 dark:text-slate-200">
                Work From Home (WFH) Eligible
              </strong>
              <span className="text-slate-500">
                Uncheck for on-site roles (floor, clinical, retail, field, or trainee).
              </span>
            </span>
          </label>

          <FormField label="Description">
            <textarea
              rows={2}
              className={inputClass}
              {...register('description')}
              placeholder="Role responsibilities, pay grade notes, or career expectations..."
            />
          </FormField>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || mutation.isPending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
            >
              {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Designation'}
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
}

export const DesignationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const { hasPermission } = usePermissions();
  const qc = useQueryClient();

  const canManage = hasPermission('org.designations.manage');
  const isSuperAdmin = me?.role === 'SUPER_ADMIN';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [viewTab, setViewTab] = useState<ViewTab>('active');
  const [displayMode, setDisplayMode] = useState<'table' | 'ladder'>('table');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [trackFilter, setTrackFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [showPacks, setShowPacks] = useState(true);
  const [showUnassignedList, setShowUnassignedList] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [modalDesig, setModalDesig] = useState<Designation | null | undefined>(undefined);
  const [deactivateTarget, setDeactivateTarget] = useState<Designation | null>(null);

  const queryParams = useMemo(() => {
    const params: {
      search?: string;
      isActive?: boolean;
      category?: string;
      track?: string;
      departmentId?: string;
      isPreset?: boolean;
    } = {};
    if (search.trim()) params.search = search.trim();
    if (viewTab === 'active') params.isActive = true;
    else if (viewTab === 'inactive') params.isActive = false;
    else if (viewTab === 'library') params.isPreset = true;
    if (categoryFilter !== 'all') params.category = categoryFilter;
    if (trackFilter !== 'all') params.track = trackFilter;
    if (deptFilter !== 'all') params.departmentId = deptFilter;
    return params;
  }, [search, viewTab, categoryFilter, trackFilter, deptFilter]);

  const { data, isLoading } = useQuery({
    queryKey: ['designations', queryParams],
    queryFn: () => getDesignations(queryParams).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments-for-designations'],
    queryFn: () => getDepartments({ isActive: true }).then((r) => r.data.departments ?? []),
  });

  const packsQuery = useQuery({
    queryKey: ['designation-packs'],
    queryFn: () => getDesignationPacks().then((r) => r.data.packs),
    enabled: isSuperAdmin,
  });

  const unassignedQuery = useQuery({
    queryKey: ['designation-unassigned-users'],
    queryFn: () => getUnassignedDesignationUsers().then((r) => r.data),
    enabled: canManage,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['designations'] });
    qc.invalidateQueries({ queryKey: ['designation-packs'] });
    qc.invalidateQueries({ queryKey: ['designation-unassigned-users'] });
  };

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateDesignation(id),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ type: 'ok', text: `Designation "${deactivateTarget?.name}" deactivated.` });
      setDeactivateTarget(null);
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (d: Designation) => reactivateDesignation(d.id),
    onSuccess: (_, d) => {
      invalidateAll();
      setFeedback({ type: 'ok', text: `Designation "${d.name}" activated.` });
    },
    onError: (err) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Failed to activate designation';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const packMutation = useMutation({
    mutationFn: (payload: { packId: string; isActive: boolean }) =>
      updateDesignationPackStatus(payload),
    onSuccess: (res) => {
      invalidateAll();
      setFeedback({
        type: 'ok',
        text: `${res.data.updatedCount} designation(s) ${res.data.isActive ? 'activated' : 'deactivated'}.`,
      });
    },
    onError: (err) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Failed to update designation pack';
      setFeedback({ type: 'err', text: msg });
    },
  });

  const desigs = data?.designations ?? [];
  const departments = departmentsQuery.data ?? [];
  const packs = packsQuery.data ?? [];
  const unassignedCount = unassignedQuery.data?.count ?? 0;
  const unassignedUsers = unassignedQuery.data?.users ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Designations &amp; Job Titles
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {desigs.length} designation{desigs.length === 1 ? '' : 's'} shown • Drives career
                ladders, leave policies, salary grades, and KPI templates across all roles
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setDisplayMode('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    displayMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('ladder')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    displayMode === 'ladder'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Career Ladder
                </button>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setModalDesig(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  New Designation
                </button>
              )}
            </div>
          </div>

          {/* Feedback */}
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span className="flex items-center gap-2">
                {feedback.type === 'ok' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                {feedback.text}
              </span>
              <button type="button" onClick={() => setFeedback(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Unassigned Users Alert */}
          {canManage && unassignedCount > 0 && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowUnassignedList((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-left text-xs text-amber-900 dark:text-amber-200"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Users className="w-4 h-4 text-amber-600 shrink-0" />
                  {unassignedCount} active user{unassignedCount === 1 ? '' : 's'} currently have no
                  designation assigned (click to review)
                </span>
                {showUnassignedList ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              {showUnassignedList && (
                <div className="px-4 pb-3 pt-1 border-t border-amber-500/20 flex flex-wrap gap-2">
                  {unassignedUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => navigate(`/users/${u.id}`)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-500/30 text-xs hover:border-amber-500 transition"
                    >
                      <span className="font-semibold">{u.name}</span>
                      <span className="text-[10px] font-mono text-slate-500">{u.role}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Industry Designation Packs (SUPER_ADMIN Only — Option B) */}
          {isSuperAdmin && packs.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setShowPacks((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span className="text-sm font-bold">Industry Designation Packs</span>
                  <span className="text-xs text-slate-500">
                    Super Admin Only — Activate ready-made job titles for your company&apos;s sector
                  </span>
                </div>
                {showPacks ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {showPacks && (
                <div className="px-5 pb-5 pt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 dark:border-slate-800">
                  {packs.map((pack) => (
                    <div
                      key={pack.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {pack.name}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                            {pack.activeCount}/{pack.totalCount} active
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                          {pack.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={pack.inactiveCount === 0 || packMutation.isPending}
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Activate ${pack.inactiveCount} inactive designation(s) in "${pack.name}"?`,
                            )
                          ) {
                            return;
                          }
                          packMutation.mutate({ packId: pack.id, isActive: true });
                        }}
                        className={`w-full py-1.5 px-2.5 text-[11px] font-semibold rounded-lg transition ${
                          pack.inactiveCount === 0
                            ? 'bg-emerald-500/10 text-emerald-600 cursor-default'
                            : 'bg-amber-600 hover:bg-amber-700 text-white'
                        }`}
                      >
                        {pack.inactiveCount === 0
                          ? 'All Activated'
                          : `Activate ${pack.inactiveCount} Title${pack.inactiveCount > 1 ? 's' : ''}`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* View Tabs + Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {canManage && (
              <div className="inline-flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold self-start">
                {(
                  [
                    { id: 'active', label: 'Active' },
                    { id: 'library', label: 'Preset Library' },
                    { id: 'inactive', label: 'Inactive' },
                  ] as Array<{ id: ViewTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setViewTab(t.id)}
                    className={`px-3.5 py-1.5 rounded-lg transition ${
                      viewTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Search designations…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="all">All Categories</option>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="all">All Tracks</option>
                {TRACK_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Table or Career Ladder */}
          {displayMode === 'ladder' ? (
            isLoading ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : desigs.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center py-20 text-sm text-slate-500">
                No designations match your filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                {(
                  [
                    {
                      track: 'EXECUTIVE' as DesignationTrack,
                      title: 'Executive Track',
                      subtitle: 'Strategic & C-Suite Leadership (L16–L20)',
                      accent: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20',
                      dot: 'bg-purple-500',
                    },
                    {
                      track: 'MANAGEMENT' as DesignationTrack,
                      title: 'Management Track',
                      subtitle: 'People, Site & Shift Leadership (L5–L16)',
                      accent: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
                      dot: 'bg-indigo-500',
                    },
                    {
                      track: 'INDIVIDUAL_CONTRIBUTOR' as DesignationTrack,
                      title: 'Individual Contributor Track',
                      subtitle: 'Specialists, Operators & Staff (L0–L15)',
                      accent: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
                      dot: 'bg-emerald-500',
                    },
                  ] as const
                ).map((col) => {
                  const trackItems = desigs
                    .filter((d) => (d.track ?? 'INDIVIDUAL_CONTRIBUTOR') === col.track)
                    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
                  return (
                    <div
                      key={col.track}
                      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
                    >
                      <div className={`px-4 py-3 border-b ${col.accent}`}>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-sm font-bold">{col.title}</h2>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/70 dark:bg-slate-900/60">
                            {trackItems.length}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-80 mt-0.5">{col.subtitle}</p>
                      </div>

                      <div className="p-4">
                        {trackItems.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-8">
                            No designations in this track.
                          </p>
                        ) : (
                          <div className="relative pl-4 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                            {trackItems.map((d) => {
                              const canActivateThis = !d.isActive && (isSuperAdmin || !d.isPreset);
                              return (
                                <div
                                  key={d.id}
                                  onClick={() => navigate(`/designations/${d.id}`)}
                                  className="relative p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-brand-500/60 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                                >
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full ${col.dot} absolute -left-[21px] top-4 ring-4 ring-white dark:ring-slate-900`}
                                  />
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                          L{d.level}
                                        </span>
                                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                          {d.name}
                                        </span>
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-[10px] text-slate-500">
                                          {d.code}
                                        </span>
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                          {d.category ?? 'GENERAL'}
                                        </span>
                                        {!d.isActive && (
                                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600">
                                            Inactive
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    {canManage && (
                                      <div className="flex items-center gap-0.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setModalDesig(d);
                                          }}
                                          className="p-1 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60"
                                          title="Edit"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        {d.isActive ? (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              deactivateMutation.reset();
                                              setDeactivateTarget(d);
                                            }}
                                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60"
                                            title="Deactivate"
                                          >
                                            <PowerOff className="w-3.5 h-3.5" />
                                          </button>
                                        ) : canActivateThis ? (
                                          <button
                                            type="button"
                                            disabled={reactivateMutation.isPending}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              reactivateMutation.mutate(d);
                                            }}
                                            className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                                            title="Activate"
                                          >
                                            <Power className="w-3.5 h-3.5" />
                                          </button>
                                        ) : null}
                                      </div>
                                    )}
                                  </div>
                                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500">
                                    <span>
                                      {d.leaveQuota}d leave •{' '}
                                      {d.wfhEligible !== false ? 'WFH' : 'On-site'}
                                    </span>
                                    <span>{d._count?.users ?? 0} users</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : desigs.length === 0 ? (
              <div className="text-center py-20 text-sm text-slate-500">
                No designations match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="text-left px-5 py-3 font-semibold">Designation</th>
                      <th className="text-left px-4 py-3 font-semibold">Category &amp; Track</th>
                      {canManage && <th className="text-left px-4 py-3 font-semibold">Level</th>}
                      {canManage && <th className="text-left px-4 py-3 font-semibold">Leave / WFH</th>}
                      <th className="text-left px-4 py-3 font-semibold hidden md:table-cell">Members</th>
                      {canManage && <th className="text-left px-4 py-3 font-semibold">Status</th>}
                      {canManage && <th className="text-right px-5 py-3 font-semibold">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {desigs.map((d) => {
                      const canActivateThis = !d.isActive && (isSuperAdmin || !d.isPreset);
                      const trackShort =
                        TRACK_OPTIONS.find((t) => t.value === d.track)?.short ?? 'IC';
                      return (
                        <tr
                          key={d.id}
                          onClick={() => navigate(`/designations/${d.id}`)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                        >
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-white text-xs">
                                {d.name}
                              </span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {d.code}
                              </span>
                              {d.isPreset && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                  Preset
                                </span>
                              )}
                            </div>
                            {d.department && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Building2 className="w-3 h-3" /> {d.department.name}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                                {d.category ?? 'GENERAL'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                                {trackShort}
                              </span>
                            </div>
                          </td>
                          {canManage && (
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                                L{d.level}
                              </span>
                            </td>
                          )}
                          {canManage && (
                            <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                              <div className="flex items-center gap-2">
                                <span>{d.leaveQuota}d</span>
                                {d.wfhEligible !== false ? (
                                  <span
                                    title="WFH Eligible"
                                    className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-semibold"
                                  >
                                    <Home className="w-3 h-3" /> WFH
                                  </span>
                                ) : (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500 font-semibold">
                                    On-site
                                  </span>
                                )}
                              </div>
                            </td>
                          )}
                          <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-700 dark:text-slate-300">
                            {d._count?.users ?? 0}
                          </td>
                          {canManage && (
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  d.isActive
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}
                              >
                                {d.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          )}
                          {canManage && (
                            <td className="px-5 py-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setModalDesig(d);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60 transition"
                                  title="Edit"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {d.isActive ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deactivateMutation.reset();
                                      setDeactivateTarget(d);
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 transition"
                                    title="Deactivate"
                                  >
                                    <PowerOff className="w-3.5 h-3.5" />
                                  </button>
                                ) : canActivateThis ? (
                                  <button
                                    type="button"
                                    disabled={reactivateMutation.isPending}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      reactivateMutation.mutate(d);
                                    }}
                                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition"
                                    title="Activate Designation"
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}
        </main>
      </div>

      {modalDesig !== undefined && (
        <DesigFormModal
          desig={modalDesig}
          departments={departments}
          onClose={() => setModalDesig(undefined)}
        />
      )}

      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setDeactivateTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Deactivate Designation?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to deactivate <strong>{deactivateTarget.name}</strong>? It will
              be hidden from new user assignments (blocked if still referenced by active users,
              leave policies, or salary grades).
            </p>
            {deactivateMutation.isError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400">
                {(deactivateMutation.error as { response?: { data?: { message?: string } } })
                  ?.response?.data?.message ?? 'Failed to deactivate designation'}
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => deactivateMutation.mutate(deactivateTarget.id)}
                disabled={deactivateMutation.isPending}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {deactivateMutation.isPending ? 'Deactivating…' : 'Yes, Deactivate'}
              </button>
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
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
