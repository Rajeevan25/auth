import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Power,
  PowerOff,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  bulkUpdatePresetStatus,
  cloneRole,
  createCustomRole,
  deleteCustomRole,
  getRoleDetail,
  IndustryRolePack,
  listAdminDirectoryUsers,
  listRolesAndPermissions,
  PermissionItem,
  PermissionScope,
  resetPresetRole,
  RoleCategory,
  RolePermissionAssignment,
  RoleWithPermissions,
  setRoleUsers,
  updateRole,
  updateRolePermissions,
  updateRoleStatus,
} from '../../lib/admin-console-api';
import { useAuth } from '../../hooks/useAuth';
import { LoadingSpinner } from '../common/LoadingSpinner';

type RoleFilterTab = 'library' | 'all' | 'custom' | 'system' | 'inactive';
type InspectorTab = 'permissions' | 'members';

const SCOPE_OPTIONS: PermissionScope[] = ['ALL', 'ENTITY', 'DEPARTMENT', 'TEAM', 'OWN'];
const CATEGORY_OPTIONS: Array<{ label: string; value: RoleCategory }> = [
  { label: 'Custom', value: 'CUSTOM' },
  { label: 'HR & People', value: 'HR' },
  { label: 'Finance & Payroll', value: 'FINANCE' },
  { label: 'Operations', value: 'OPERATIONS' },
  { label: 'Governance & Audit', value: 'GOVERNANCE' },
];
const LANDING_ROUTE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Default (Role Fallback)', value: '' },
  { label: 'General Dashboard (/dashboard)', value: '/dashboard' },
  { label: 'Employee Dashboard (/employee/dashboard)', value: '/employee/dashboard' },
  { label: 'HR Dashboard (/hr/dashboard)', value: '/hr/dashboard' },
  { label: 'Employee Directory (/users)', value: '/users' },
  { label: 'Finance Dashboard (/finance/dashboard)', value: '/finance/dashboard' },
  { label: 'Payroll (/finance/payroll)', value: '/finance/payroll' },
  { label: 'Expense Claims (/finance/expenses)', value: '/finance/expenses' },
  { label: 'Manager Team (/manager/team)', value: '/manager/team' },
  { label: 'Team Lead Tasks (/team-lead/tasks)', value: '/team-lead/tasks' },
  { label: 'Shift Rostering (/hr/workforce/rostering)', value: '/hr/workforce/rostering' },
  { label: 'Onboarding (/hr/lifecycle/onboarding)', value: '/hr/lifecycle/onboarding' },
  { label: 'Recruitment (/recruitment)', value: '/recruitment' },
  { label: 'Asset Management (/hr/assets)', value: '/hr/assets' },
  { label: 'Benefits Admin (/hr/benefits)', value: '/hr/benefits' },
  { label: 'HR Helpdesk (/hr/helpdesk)', value: '/hr/helpdesk' },
  { label: 'LMS & Training (/hr/lms)', value: '/hr/lms' },
  { label: 'Company Policies (/hr/policies)', value: '/hr/policies' },
  { label: 'Audit Logs (/admin/audit)', value: '/admin/audit' },
];
const COLOR_OPTIONS = [
  { label: 'Indigo', value: '#6366f1' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#f43f5e' },
  { label: 'Cyan', value: '#06b6d4' },
  { label: 'Violet', value: '#8b5cf6' },
];

const CORE_NON_DEACTIVATABLE = new Set(['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE']);

function extractErrorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
}

export interface RolesPermissionsWorkspaceProps {
  mode?: 'admin' | 'super-admin';
}

export const RolesPermissionsWorkspace: React.FC<RolesPermissionsWorkspaceProps> = ({
  mode = 'admin',
}) => {
  const qc = useQueryClient();
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isSuperAdminMode = mode === 'super-admin';
  const maxAllowedLevel = isSuperAdmin ? 99 : 89;

  const [filterTab, setFilterTab] = useState<RoleFilterTab>(
    isSuperAdminMode ? 'library' : 'custom',
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showIndustryPacks, setShowIndustryPacks] = useState<boolean>(isSuperAdminMode);
  const [roleSearch, setRoleSearch] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('permissions');
  const [permSearch, setPermSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Draft permission assignments for selected role
  const [draftPerms, setDraftPerms] = useState<Map<string, PermissionScope>>(new Map());
  const [permsDirty, setPermsDirty] = useState(false);

  // Modals
  const [roleModal, setRoleModal] = useState<{
    mode: 'create' | 'edit' | 'clone';
    role?: RoleWithPermissions;
  } | null>(null);
  const [formState, setFormState] = useState({
    code: '',
    name: '',
    description: '',
    color: '#6366f1',
    level: 25,
    isSystem: false,
    isProtected: false,
    category: 'CUSTOM' as RoleCategory,
    defaultRoute: '',
  });

  // Member assignment form
  const [memberUserId, setMemberUserId] = useState('');
  const [memberExpiresAt, setMemberExpiresAt] = useState('');
  const [memberReason, setMemberReason] = useState('');

  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => listRolesAndPermissions().then((r) => r.data),
  });

  const roles = rolesQuery.data?.roles ?? [];
  const allPermissions = rolesQuery.data?.permissions ?? [];
  const industryPacks: IndustryRolePack[] = rolesQuery.data?.industryPacks ?? [];

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return roles.filter((r) => {
      if (filterTab === 'library' && !r.isPreset) return false;
      if (filterTab === 'custom' && r.isSystem) return false;
      if (filterTab === 'system' && !r.isSystem) return false;
      if (filterTab === 'inactive' && r.isActive) return false;
      if (categoryFilter !== 'all' && (r.category ?? 'CUSTOM') !== categoryFilter) {
        return false;
      }
      if (q) {
        return (
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roles, filterTab, categoryFilter, roleSearch]);

  useEffect(() => {
    if (!selectedRoleId && roles.length > 0) {
      const preferred = isSuperAdminMode
        ? roles.find((r) => r.isSystem) ?? roles[0]
        : roles.find((r) => !r.isSystem) ?? roles[0];
      setSelectedRoleId(preferred.id);
    } else if (selectedRoleId && roles.length > 0 && !roles.some((r) => r.id === selectedRoleId)) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId, isSuperAdminMode]);

  const selectedRoleSummary = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? null,
    [roles, selectedRoleId],
  );

  const roleDetailQuery = useQuery({
    queryKey: ['admin-role-detail', selectedRoleId],
    queryFn: () => getRoleDetail(selectedRoleId!).then((r) => r.data.role),
    enabled: Boolean(selectedRoleId),
  });

  const directoryQuery = useQuery({
    queryKey: ['admin-directory-users'],
    queryFn: () => listAdminDirectoryUsers().then((r) => r.data.users),
    enabled: inspectorTab === 'members' && Boolean(selectedRoleSummary && !selectedRoleSummary.isCore && !CORE_NON_DEACTIVATABLE.has(selectedRoleSummary.code)),
  });

  const activeRole = roleDetailQuery.data ?? selectedRoleSummary;

  const isSelectedCore = Boolean(
    activeRole && (activeRole.isCore || CORE_NON_DEACTIVATABLE.has(activeRole.code)),
  );

  useEffect(() => {
    if (!activeRole) return;
    const map = new Map<string, PermissionScope>();
    const assignments = activeRole.permissionAssignments ?? [];
    if (assignments.length > 0) {
      for (const a of assignments) map.set(a.key, a.scope);
    } else {
      for (const key of activeRole.permissionKeys ?? []) map.set(key, 'ALL');
    }
    setDraftPerms(map);
    setPermsDirty(false);
  }, [activeRole?.id, activeRole?.permissionKeys?.join(','), JSON.stringify(activeRole?.permissionAssignments)]);

  const canModifySelectedRole = Boolean(
    activeRole && (!activeRole.isSystem || isSuperAdmin),
  );
  const canEditSelectedPermissions = Boolean(
    canModifySelectedRole && activeRole?.code !== 'SUPER_ADMIN',
  );

  const canCloneSelectedRole = Boolean(
    activeRole && (!activeRole.isSystem || isSuperAdmin),
  );
  const canDeleteSelectedRole = Boolean(
    activeRole &&
      !isSelectedCore &&
      !activeRole.isPreset &&
      (!activeRole.isSystem || isSuperAdmin),
  );
  const canAssignUsersToSelectedRole = Boolean(
    activeRole &&
      !isSelectedCore &&
      activeRole.isActive &&
      (isSuperAdmin || (!activeRole.isProtected && activeRole.level < 90)),
  );

  const invalidateAllRoleQueries = (roleId?: string) => {
    qc.invalidateQueries({ queryKey: ['admin-roles'] });
    qc.invalidateQueries({ queryKey: ['my-permissions'] });
    if (roleId) {
      qc.invalidateQueries({ queryKey: ['admin-role-detail', roleId] });
    }
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createCustomRole({
        code: formState.code,
        name: formState.name,
        description: formState.description || undefined,
        color: formState.color,
        level: formState.level,
        isSystem: isSuperAdmin ? formState.isSystem : false,
        isProtected: isSuperAdmin ? formState.isProtected : false,
        category: formState.category,
        defaultRoute: formState.defaultRoute || null,
      }),
    onSuccess: (res) => {
      setRoleModal(null);
      setSelectedRoleId(res.data.role.id);
      setFeedback({
        type: 'ok',
        text: `${res.data.role.isSystem ? 'System' : 'Custom'} role "${res.data.role.name}" created.`,
      });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to create role') }),
  });

  const editMutation = useMutation({
    mutationFn: () =>
      updateRole(roleModal!.role!.id, {
        name: formState.name,
        description: formState.description || null,
        color: formState.color,
        level: roleModal!.role!.isSystem ? undefined : formState.level,
        isProtected: isSuperAdmin ? formState.isProtected : undefined,
        category: roleModal!.role!.isCore ? undefined : formState.category,
        defaultRoute: formState.defaultRoute || null,
      }),
    onSuccess: (res) => {
      setRoleModal(null);
      setFeedback({ type: 'ok', text: `Role "${res.data.role.name}" updated.` });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to update role') }),
  });

  const cloneMutation = useMutation({
    mutationFn: () =>
      cloneRole(roleModal!.role!.id, {
        code: formState.code,
        name: formState.name,
        description: formState.description || undefined,
        color: formState.color,
        level: formState.level,
      }),
    onSuccess: (res) => {
      setRoleModal(null);
      setSelectedRoleId(res.data.role.id);
      setFeedback({ type: 'ok', text: `Cloned into custom role "${res.data.role.name}".` });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to clone role') }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ roleId, isActive, force }: { roleId: string; isActive: boolean; force?: boolean }) =>
      updateRoleStatus(roleId, isActive, Boolean(force)),
    onSuccess: (res) => {
      setFeedback({
        type: 'ok',
        text: `Role "${res.data.role.name}" ${res.data.role.isActive ? 'activated' : 'deactivated'}.`,
      });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err, vars) => {
      const status = (err as { response?: { status?: number; data?: { activeUserCount?: number; message?: string } } })?.response;
      if (status?.status === 409 && !vars.force && !vars.isActive) {
        const count = status.data?.activeUserCount ?? 1;
        if (
          window.confirm(
            `${status.data?.message || `This role has ${count} active user assignment(s).`}\n\nConfirm forced deactivation?`,
          )
        ) {
          statusMutation.mutate({ roleId: vars.roleId, isActive: false, force: true });
          return;
        }
      }
      setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to update status') });
    },
  });

  const bulkPresetMutation = useMutation({
    mutationFn: (payload: { roleIds: string[]; isActive: boolean; force?: boolean }) =>
      bulkUpdatePresetStatus(payload),
    onSuccess: (res) => {
      setFeedback({
        type: 'ok',
        text: `${res.data.updatedCount} preset role(s) ${res.data.isActive ? 'activated' : 'deactivated'}.`,
      });
      invalidateAllRoleQueries(selectedRoleId ?? undefined);
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to update preset pack') }),
  });

  const resetPresetMutation = useMutation({
    mutationFn: (roleId: string) => resetPresetRole(roleId),
    onSuccess: (res) => {
      setFeedback({
        type: 'ok',
        text: `Preset "${res.data.role.name}" restored to factory defaults.`,
      });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to reset preset') }),
  });

  const savePermsMutation = useMutation({
    mutationFn: ({
      roleId,
      assignments,
    }: {
      roleId: string;
      assignments: RolePermissionAssignment[];
    }) => updateRolePermissions(roleId, assignments),
    onSuccess: (res) => {
      setPermsDirty(false);
      setFeedback({ type: 'ok', text: 'Role permissions updated and cache invalidated.' });
      invalidateAllRoleQueries(res.data.roleId);
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to save permissions') }),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ roleId, force }: { roleId: string; force: boolean }) =>
      deleteCustomRole(roleId, force),
    onSuccess: () => {
      setSelectedRoleId(null);
      setFeedback({ type: 'ok', text: 'Custom role deleted.' });
      invalidateAllRoleQueries();
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to delete role') }),
  });

  const setMembersMutation = useMutation({
    mutationFn: ({
      roleId,
      assignments,
    }: {
      roleId: string;
      assignments: Array<{ userId: string; expiresAt?: string | null; reason?: string | null }>;
    }) => setRoleUsers(roleId, assignments),
    onSuccess: (res) => {
      setMemberUserId('');
      setMemberExpiresAt('');
      setMemberReason('');
      setFeedback({ type: 'ok', text: 'Role user assignments updated.' });
      invalidateAllRoleQueries(res.data.role.id);
    },
    onError: (err) => setFeedback({ type: 'err', text: extractErrorMessage(err, 'Failed to update role members') }),
  });

  const modules = useMemo(
    () => Array.from(new Set(allPermissions.map((p) => p.module))).sort(),
    [allPermissions],
  );

  const groupedPermissions = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const groups = new Map<string, PermissionItem[]>();
    for (const p of allPermissions) {
      if (moduleFilter !== 'all' && p.module !== moduleFilter) continue;
      if (
        q &&
        !p.key.toLowerCase().includes(q) &&
        !(p.description ?? '').toLowerCase().includes(q) &&
        !p.module.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = groups.get(p.module) ?? [];
      list.push(p);
      groups.set(p.module, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [allPermissions, permSearch, moduleFilter]);

  const togglePermission = (perm: PermissionItem) => {
    if (!canEditSelectedPermissions) return;
    if (perm.superAdminOnly && !isSuperAdmin) return;
    setDraftPerms((prev) => {
      const next = new Map(prev);
      if (next.has(perm.key)) next.delete(perm.key);
      else next.set(perm.key, 'ALL');
      return next;
    });
    setPermsDirty(true);
  };

  const setPermissionScope = (key: string, scope: PermissionScope) => {
    if (!canEditSelectedPermissions) return;
    setDraftPerms((prev) => {
      const next = new Map(prev);
      next.set(key, scope);
      return next;
    });
    setPermsDirty(true);
  };

  const toggleModuleAll = (perms: PermissionItem[], selectAll: boolean) => {
    if (!canEditSelectedPermissions) return;
    setDraftPerms((prev) => {
      const next = new Map(prev);
      for (const p of perms) {
        if (p.superAdminOnly && !isSuperAdmin) continue;
        if (selectAll) {
          if (!next.has(p.key)) next.set(p.key, 'ALL');
        } else {
          next.delete(p.key);
        }
      }
      return next;
    });
    setPermsDirty(true);
  };

  const openCreateModal = () => {
    setFormState({
      code: '',
      name: '',
      description: '',
      color: '#6366f1',
      level: isSuperAdminMode ? 60 : 25,
      isSystem: isSuperAdminMode && isSuperAdmin,
      isProtected: false,
      category: isSuperAdminMode ? 'OPERATIONS' : 'CUSTOM',
      defaultRoute: '',
    });
    setRoleModal({ mode: 'create' });
  };

  const openEditModal = (role: RoleWithPermissions) => {
    setFormState({
      code: role.code,
      name: role.name,
      description: role.description ?? '',
      color: role.color || '#6366f1',
      level: role.level,
      isSystem: role.isSystem,
      isProtected: Boolean(role.isProtected),
      category: (role.category ?? (role.isSystem ? 'OPERATIONS' : 'CUSTOM')) as RoleCategory,
      defaultRoute: role.defaultRoute ?? '',
    });
    setRoleModal({ mode: 'edit', role });
  };

  const openCloneModal = (role: RoleWithPermissions) => {
    setFormState({
      code: `${role.code}_CUSTOM`,
      name: `${role.name} (Custom)`,
      description: role.description ?? '',
      color: role.color || '#6366f1',
      level: Math.min(role.level, maxAllowedLevel),
      isSystem: false,
      isProtected: false,
      category: 'CUSTOM',
      defaultRoute: role.defaultRoute ?? '',
    });
    setRoleModal({ mode: 'clone', role });
  };

  const handleDeleteRole = () => {
    if (!activeRole || !canDeleteSelectedRole) return;
    const assigned = activeRole.assignedUserCount ?? 0;
    if (assigned > 0) {
      if (
        !window.confirm(
          `"${activeRole.name}" is currently assigned to ${assigned} user(s). Unassign all users and permanently delete this role?`,
        )
      ) {
        return;
      }
      deleteMutation.mutate({ roleId: activeRole.id, force: true });
      return;
    }
    if (!window.confirm(`Permanently delete role "${activeRole.name}"?`)) {
      return;
    }
    deleteMutation.mutate({ roleId: activeRole.id, force: false });
  };

  const handleToggleStatus = () => {
    if (!activeRole) return;
    if (!activeRole.isActive) {
      statusMutation.mutate({ roleId: activeRole.id, isActive: true, force: false });
      return;
    }
    const activeUsers = activeRole.userCount ?? 0;
    if (activeUsers > 0) {
      if (
        !window.confirm(
          `Deactivating "${activeRole.name}" will immediately suspend its permissions for ${activeUsers} active user(s). Confirm forced deactivation?`,
        )
      ) {
        return;
      }
      statusMutation.mutate({ roleId: activeRole.id, isActive: false, force: true });
      return;
    }
    statusMutation.mutate({ roleId: activeRole.id, isActive: false, force: false });
  };

  const handleResetPreset = () => {
    if (!activeRole || !activeRole.isPreset || !isSuperAdmin) return;
    if (
      !window.confirm(
        `Restore "${activeRole.name}" back to its factory preset name, description, default route, and permissions? (Its Active/Inactive status will not change.)`,
      )
    ) {
      return;
    }
    resetPresetMutation.mutate(activeRole.id);
  };

  const handleActivateIndustryPack = (pack: IndustryRolePack) => {
    const inactiveIds = roles
      .filter((r) => pack.recommendedRoleCodes.includes(r.code) && !r.isActive)
      .map((r) => r.id);
    if (inactiveIds.length === 0) {
      setFeedback({ type: 'ok', text: `All roles in "${pack.name}" pack are already active.` });
      return;
    }
    if (
      !window.confirm(
        `Activate ${inactiveIds.length} inactive preset role(s) recommended for "${pack.name}"? You can inspect or deactivate any role individually afterward.`,
      )
    ) {
      return;
    }
    bulkPresetMutation.mutate({ roleIds: inactiveIds, isActive: true });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRole || !memberUserId) return;
    const existing = (activeRole.assignedUsers ?? []).map((u) => ({
      userId: u.userId,
      expiresAt: u.expiresAt,
      reason: u.reason,
    }));
    const filtered = existing.filter((u) => u.userId !== memberUserId);
    filtered.push({
      userId: memberUserId,
      expiresAt: memberExpiresAt ? new Date(memberExpiresAt).toISOString() : null,
      reason: memberReason.trim() || null,
    });
    setMembersMutation.mutate({ roleId: activeRole.id, assignments: filtered });
  };

  const handleRemoveMember = (userId: string) => {
    if (!activeRole) return;
    const next = (activeRole.assignedUsers ?? [])
      .filter((u) => u.userId !== userId)
      .map((u) => ({
        userId: u.userId,
        expiresAt: u.expiresAt,
        reason: u.reason,
      }));
    setMembersMutation.mutate({ roleId: activeRole.id, assignments: next });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <KeyRound
              className={`w-6 h-6 ${isSuperAdminMode ? 'text-amber-500' : 'text-indigo-500'}`}
            />
            {isSuperAdminMode ? 'Platform & System Roles' : 'Custom Roles & Permissions'}
          </h1>
          <p className="text-sm text-slate-500">
            {isSuperAdminMode
              ? 'Manage built-in system roles, system.* permissions, and custom roles across the platform.'
              : 'Create, edit, clone, deactivate, or delete custom roles with scoped permissions and user assignments.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl text-white shadow-sm ${
            isSuperAdminMode
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          <Plus className="w-4 h-4" />
          {isSuperAdminMode ? 'Create Role' : 'Create Custom Role'}
        </button>
      </div>

      {/* Role Governance Notice */}
      {isSuperAdminMode ? (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Shield className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
          <span>
            <strong>Super Admin Governance:</strong> Activate industry presets from the{' '}
            <strong>Role Library</strong>, create protected <strong>System Roles</strong>, or grant{' '}
            <code className="font-mono">system.*</code> permissions. Review any inactive preset&apos;s
            permissions in the matrix before activating. Core roles (
            <code className="font-mono">SUPER_ADMIN</code>, <code className="font-mono">ADMIN</code>,{' '}
            <code className="font-mono">EMPLOYEE</code>) cannot be deleted or deactivated.
          </span>
        </div>
      ) : !isSuperAdmin ? (
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-start gap-2.5 text-xs text-indigo-800 dark:text-indigo-200">
          <Shield className="w-4 h-4 mt-0.5 shrink-0 text-indigo-500" />
          <span>
            <strong>Company Admin Governance:</strong> You can manage <strong>Custom Roles</strong>{' '}
            (levels 1–89) and assign active, non-protected presets within your own permission scope.
            Editing, cloning, activating, or deactivating System/Preset roles is reserved for Super Admin.
          </span>
        </div>
      ) : null}

      {/* Industry Pack Quick-Select (Super Admin Mode) */}
      {isSuperAdminMode && industryPacks.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowIndustryPacks((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-bold">Industry Role Packs</span>
              <span className="text-xs text-slate-500">
                Quickly activate recommended preset roles for your company&apos;s industry
              </span>
            </div>
            {showIndustryPacks ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {showIndustryPacks && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 border-t border-slate-100 dark:border-slate-800">
              {industryPacks.map((pack) => {
                const inactiveCount = roles.filter(
                  (r) => pack.recommendedRoleCodes.includes(r.code) && !r.isActive,
                ).length;
                return (
                  <div
                    key={pack.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {pack.name}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {pack.recommendedRoleCodes.length} roles
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                        {pack.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={inactiveCount === 0 || bulkPresetMutation.isPending}
                      onClick={() => handleActivateIndustryPack(pack)}
                      className={`w-full py-1.5 px-2.5 text-[11px] font-semibold rounded-lg transition ${
                        inactiveCount === 0
                          ? 'bg-emerald-500/10 text-emerald-600 cursor-default'
                          : 'bg-amber-600 hover:bg-amber-700 text-white'
                      }`}
                    >
                      {inactiveCount === 0
                        ? 'All Activated'
                        : `Activate ${inactiveCount} Role${inactiveCount > 1 ? 's' : ''}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {rolesQuery.isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Role Directory */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-3">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Search roles..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-[11px] font-semibold">
                {(
                  isSuperAdminMode
                    ? (['library', 'system', 'custom', 'inactive'] as RoleFilterTab[])
                    : (['custom', 'system', 'all', 'inactive'] as RoleFilterTab[])
                ).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`py-1 rounded-md capitalize transition ${
                      filterTab === tab
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab === 'library' ? 'Library' : tab}
                  </button>
                ))}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <option value="all">All Categories</option>
                <option value="CORE">Core Tiers</option>
                <option value="HR">HR &amp; People</option>
                <option value="FINANCE">Finance &amp; Payroll</option>
                <option value="OPERATIONS">Operations</option>
                <option value="GOVERNANCE">Governance &amp; Audit</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </div>

            <div className="space-y-2 lg:max-h-[calc(100vh-16rem)] lg:overflow-y-auto lg:pr-1">
              {filteredRoles.map((role) => {
                const selected = role.id === activeRole?.id;
                const isCoreRole = Boolean(role.isCore || CORE_NON_DEACTIVATABLE.has(role.code));
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      if (isCoreRole) setInspectorTab('permissions');
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      selected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-500 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: role.color || (role.isSystem ? '#64748b' : '#6366f1') }}
                          />
                          <span className="font-semibold text-sm truncate">{role.name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {role.code}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              isCoreRole
                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300'
                                : role.isPreset
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                : role.isSystem
                                ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                            }`}
                          >
                            {isCoreRole ? 'Core' : role.isPreset ? 'Preset' : role.isSystem ? 'System' : 'Custom'}
                          </span>
                          {role.isProtected && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600">
                              Protected
                            </span>
                          )}
                          {!role.isActive && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-400 shrink-0">
                        L{role.level}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{role.permissionKeys.length} permissions</span>
                      <span>{role.userCount} users</span>
                    </div>
                  </button>
                );
              })}
              {filteredRoles.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  No roles match your filter.
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Selected Role Inspector */}
          <div className="lg:col-span-8">
            {activeRole ? (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {/* Role Header */}
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: activeRole.color || '#6366f1' }}
                      />
                      <h2 className="text-lg font-bold">{activeRole.name}</h2>
                      <code className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {activeRole.code}
                      </code>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          activeRole.isActive
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-rose-500/10 text-rose-600'
                        }`}
                      >
                        {activeRole.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {activeRole.category && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {activeRole.category}
                        </span>
                      )}
                      {activeRole.isProtected && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600">
                          <Lock className="w-3 h-3" /> Super Admin Assignable Only
                        </span>
                      )}
                      {activeRole.isSystem && !isSuperAdmin && !activeRole.isProtected && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">
                          <Lock className="w-3 h-3" /> View-Only Preset
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {activeRole.description || 'No description provided'} • Hierarchy Level{' '}
                      {activeRole.level}
                      {activeRole.defaultRoute ? ` • Landing: ${activeRole.defaultRoute}` : ''} •{' '}
                      {activeRole.primaryUserCount ?? 0} primary /{' '}
                      {activeRole.assignedUserCount ?? 0} assigned users
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canCloneSelectedRole && (
                      <button
                        type="button"
                        onClick={() => openCloneModal(activeRole)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" /> Clone
                      </button>
                    )}

                    {canModifySelectedRole && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(activeRole)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>

                        {activeRole.isPreset && isSuperAdmin && (
                          <button
                            type="button"
                            onClick={handleResetPreset}
                            disabled={resetPresetMutation.isPending}
                            title="Restore factory preset name, landing route, and permissions"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
                          </button>
                        )}

                        {!isSelectedCore && (
                          <button
                            type="button"
                            onClick={handleToggleStatus}
                            disabled={statusMutation.isPending}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                              activeRole.isActive
                                ? 'border-amber-500/30 text-amber-600 hover:bg-amber-500/10'
                                : 'border-emerald-500/30 bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {activeRole.isActive ? (
                              <>
                                <PowerOff className="w-3.5 h-3.5" /> Deactivate
                              </>
                            ) : (
                              <>
                                <Power className="w-3.5 h-3.5" /> Activate Role
                              </>
                            )}
                          </button>
                        )}

                        {canDeleteSelectedRole && (
                          <button
                            type="button"
                            onClick={handleDeleteRole}
                            disabled={deleteMutation.isPending}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Inactive Preset Preview Banner */}
                {!activeRole.isActive && activeRole.isPreset && (
                  <div className="px-5 py-3 bg-amber-500/10 border-b border-amber-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <span className="flex items-center gap-2">
                      <Layers className="w-4 h-4 shrink-0 text-amber-600" />
                      <strong>Inactive Preset Preview:</strong> Review the {draftPerms.size}{' '}
                      permissions and scopes below before activating this role for your organization.
                    </span>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={handleToggleStatus}
                        disabled={statusMutation.isPending}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shrink-0"
                      >
                        <Power className="w-3.5 h-3.5" /> Activate Now
                      </button>
                    )}
                  </div>
                )}

                {/* Sub-tabs */}
                <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4 text-sm font-semibold">
                  <button
                    type="button"
                    onClick={() => setInspectorTab('permissions')}
                    className={`pb-2.5 border-b-2 transition ${
                      inspectorTab === 'permissions'
                        ? 'border-indigo-600 text-indigo-600'
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Permissions Matrix ({draftPerms.size})
                  </button>
                  {!isSelectedCore && (
                    <button
                      type="button"
                      onClick={() => setInspectorTab('members')}
                      className={`pb-2.5 border-b-2 transition inline-flex items-center gap-1.5 ${
                        inspectorTab === 'members'
                          ? 'border-indigo-600 text-indigo-600'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      Assigned Users ({activeRole.assignedUserCount ?? 0})
                    </button>
                  )}
                </div>

                {/* Tab Body */}
                {inspectorTab === 'permissions' ? (
                  <div className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          value={permSearch}
                          onChange={(e) => setPermSearch(e.target.value)}
                          placeholder="Filter permissions by key or description..."
                          className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        />
                      </div>
                      <select
                        value={moduleFilter}
                        onChange={(e) => setModuleFilter(e.target.value)}
                        className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="all">All Modules ({modules.length})</option>
                        {modules.map((m) => (
                          <option key={m} value={m}>
                            {m.toUpperCase()}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                        <button
                          type="button"
                          onClick={() => setCollapsedModules({})}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          Expand All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            for (const [m] of groupedPermissions) next[m] = true;
                            setCollapsedModules(next);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          Collapse All
                        </button>
                      </div>
                    </div>

                    {permsDirty && canEditSelectedPermissions && (
                      <div className="sticky top-20 z-20 p-3 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-500/40 shadow-md flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-200">
                          You have unsaved permission changes ({draftPerms.size} selected).
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const map = new Map<string, PermissionScope>();
                              for (const a of activeRole.permissionAssignments ?? []) {
                                map.set(a.key, a.scope);
                              }
                              setDraftPerms(map);
                              setPermsDirty(false);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                          >
                            Discard
                          </button>
                          <button
                            type="button"
                            disabled={savePermsMutation.isPending}
                            onClick={() =>
                              savePermsMutation.mutate({
                                roleId: activeRole.id,
                                assignments: Array.from(draftPerms.entries()).map(([key, scope]) => ({
                                  key,
                                  scope,
                                })),
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Save Permissions
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      {groupedPermissions.map(([mod, perms]) => {
                        const isCollapsed = Boolean(collapsedModules[mod]);
                        const selectedInMod = perms.filter((p) => draftPerms.has(p.key)).length;
                        return (
                          <div
                            key={mod}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                          >
                            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedModules((prev) => ({
                                    ...prev,
                                    [mod]: !prev[mod],
                                  }))
                                }
                                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                              >
                                {isCollapsed ? (
                                  <ChevronRight className="w-4 h-4 text-slate-400" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-slate-400" />
                                )}
                                <span>
                                  {mod} ({selectedInMod}/{perms.length})
                                </span>
                              </button>
                              {canEditSelectedPermissions && (
                                <div className="flex items-center gap-2 text-[11px] font-semibold">
                                  <button
                                    type="button"
                                    onClick={() => toggleModuleAll(perms, true)}
                                    className="text-indigo-600 hover:underline"
                                  >
                                    Select all
                                  </button>
                                  <span className="text-slate-300">|</span>
                                  <button
                                    type="button"
                                    onClick={() => toggleModuleAll(perms, false)}
                                    className="text-slate-500 hover:underline"
                                  >
                                    Clear
                                  </button>
                                </div>
                              )}
                            </div>
                            {!isCollapsed && (
                              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {perms.map((perm) => {
                              const checked =
                                activeRole.code === 'SUPER_ADMIN' || draftPerms.has(perm.key);
                              const scope = draftPerms.get(perm.key) ?? 'ALL';
                              const locked =
                                !canEditSelectedPermissions ||
                                (Boolean(perm.superAdminOnly) && !isSuperAdmin);
                              return (
                                <div
                                  key={perm.id}
                                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                                >
                                  <label
                                    className={`flex items-start gap-2.5 flex-1 min-w-0 ${
                                      locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={locked}
                                      checked={checked}
                                      onChange={() => togglePermission(perm)}
                                      className="mt-0.5 rounded border-slate-300 text-indigo-600"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <code className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                                          {perm.key}
                                        </code>
                                        {perm.superAdminOnly && (
                                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600">
                                            Super Admin Only
                                          </span>
                                        )}
                                      </div>
                                      {perm.description && (
                                        <p className="text-[11px] text-slate-500 truncate">
                                          {perm.description}
                                        </p>
                                      )}
                                    </div>
                                  </label>

                                  {checked && activeRole.code !== 'SUPER_ADMIN' && (
                                    <select
                                      disabled={locked}
                                      value={scope}
                                      onChange={(e) =>
                                        setPermissionScope(
                                          perm.key,
                                          e.target.value as PermissionScope,
                                        )
                                      }
                                      className="px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    >
                                      {SCOPE_OPTIONS.map((s) => (
                                        <option key={s} value={s}>
                                          Scope: {s}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </div>
                              );
                            })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 space-y-4">
                    <form
                      onSubmit={handleAddMember}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-2.5"
                    >
                      <select
                        required
                        value={memberUserId}
                        onChange={(e) => setMemberUserId(e.target.value)}
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">Select employee...</option>
                        {(directoryQuery.data ?? []).map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.role})
                          </option>
                        ))}
                      </select>
                      <input
                        type="datetime-local"
                        value={memberExpiresAt}
                        onChange={(e) => setMemberExpiresAt(e.target.value)}
                        title="Optional expiration date"
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <input
                        value={memberReason}
                        onChange={(e) => setMemberReason(e.target.value)}
                        placeholder="Reason (optional)"
                        className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={!canAssignUsersToSelectedRole || setMembersMutation.isPending}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Assign User
                      </button>
                    </form>

                    {!activeRole.isActive ? (
                      <p className="text-xs text-amber-600">
                        This role is currently inactive. {isSuperAdmin ? 'Activate it before assigning users.' : 'It must be activated by a Super Admin before assignment.'}
                      </p>
                    ) : activeRole.isProtected && !isSuperAdmin ? (
                      <p className="text-xs text-purple-600">
                        This is a protected governance role. Only Super Admin can assign or remove users.
                      </p>
                    ) : null}

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                      {(activeRole.assignedUsers ?? []).map((m) => {
                        const isExpired =
                          Boolean(m.expiresAt) && new Date(m.expiresAt!) <= new Date();
                        return (
                          <div
                            key={m.assignmentId}
                            className="p-3.5 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-semibold">
                                {m.user.name}{' '}
                                <span className="text-xs font-normal text-slate-500">
                                  ({m.user.email})
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                Primary Role: {m.user.role}
                                {m.user.department ? ` • ${m.user.department.name}` : ''}
                                {m.expiresAt && (
                                  <span
                                    className={`ml-2 font-semibold ${
                                      isExpired ? 'text-rose-600' : 'text-amber-600'
                                    }`}
                                  >
                                    • {isExpired ? 'Expired' : 'Expires'}{' '}
                                    {new Date(m.expiresAt).toLocaleString()}
                                  </span>
                                )}
                                {m.reason && ` • "${m.reason}"`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.userId)}
                              className="px-2.5 py-1 text-xs font-semibold rounded-lg text-rose-600 hover:bg-rose-500/10"
                            >
                              Unassign
                            </button>
                          </div>
                        );
                      })}
                      {(activeRole.assignedUsers ?? []).length === 0 && (
                        <div className="p-6 text-center text-xs text-slate-500">
                          No users currently assigned to this custom role.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Select a role from the list or create a new custom role.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit / Clone Modal */}
      {roleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (roleModal.mode === 'create') createMutation.mutate();
              else if (roleModal.mode === 'edit') editMutation.mutate();
              else cloneMutation.mutate();
            }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold capitalize">
                {roleModal.mode === 'create'
                  ? isSuperAdmin && formState.isSystem
                    ? 'Create Protected System Role'
                    : 'Create Custom Role'
                  : roleModal.mode === 'edit'
                  ? `Edit Role: ${roleModal.role?.name}`
                  : `Clone Role: ${roleModal.role?.name}`}
              </h3>
              <button type="button" onClick={() => setRoleModal(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {roleModal.mode === 'create' && isSuperAdmin && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setFormState((p) => ({
                      ...p,
                      isSystem: true,
                      category: p.category === 'CUSTOM' ? 'OPERATIONS' : p.category,
                    }))
                  }
                  className={`py-2 rounded-lg transition ${
                    formState.isSystem
                      ? 'bg-white dark:bg-slate-900 text-amber-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  System Role (Super Admin)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFormState((p) => ({
                      ...p,
                      isSystem: false,
                      isProtected: false,
                      category: 'CUSTOM',
                    }))
                  }
                  className={`py-2 rounded-lg transition ${
                    !formState.isSystem
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Custom Role (Company)
                </button>
              </div>
            )}

            {roleModal.mode !== 'edit' && (
              <div>
                <label className="block text-xs font-semibold mb-1">Role Code</label>
                <input
                  required
                  placeholder="e.g. IT_AUDITOR"
                  value={formState.code}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Display Name</label>
              <input
                required
                placeholder="e.g. IT Security Auditor"
                value={formState.name}
                onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                rows={2}
                placeholder="Purpose and scope of this role..."
                value={formState.description}
                onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            {!(roleModal.mode === 'edit' && roleModal.role?.isSystem) && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Hierarchy Level (1–{maxAllowedLevel})
                </label>
                <input
                  type="number"
                  min={1}
                  max={maxAllowedLevel}
                  value={formState.level}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      level: Math.min(maxAllowedLevel, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}

            {roleModal.mode !== 'clone' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!(roleModal.mode === 'edit' && roleModal.role?.isCore) && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Category</label>
                    <select
                      value={formState.category}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          category: e.target.value as RoleCategory,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={roleModal.mode === 'edit' && roleModal.role?.isCore ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-semibold mb-1">Default Landing Page</label>
                  <select
                    value={formState.defaultRoute}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, defaultRoute: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {LANDING_ROUTE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {isSuperAdmin &&
              roleModal.mode !== 'clone' &&
              !(roleModal.mode === 'edit' && (roleModal.role?.code === 'SUPER_ADMIN' || roleModal.role?.code === 'ADMIN')) && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isProtected}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, isProtected: e.target.checked }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-amber-600"
                  />
                  <span className="text-xs">
                    <strong className="block text-slate-800 dark:text-slate-200">
                      Protected (Super Admin Assignable Only)
                    </strong>
                    <span className="text-slate-500">
                      Prevents Company Admins from assigning this role to users.
                    </span>
                  </span>
                </label>
              )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">Badge Color</label>
              <div className="flex items-center gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setFormState((p) => ({ ...p, color: c.value }))}
                    title={c.label}
                    className={`w-7 h-7 rounded-full border-2 transition ${
                      formState.color === c.value
                        ? 'border-slate-900 dark:border-white scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || editMutation.isPending || cloneMutation.isPending}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {roleModal.mode === 'create'
                  ? 'Create Role'
                  : roleModal.mode === 'edit'
                  ? 'Save Changes'
                  : 'Clone Role'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
