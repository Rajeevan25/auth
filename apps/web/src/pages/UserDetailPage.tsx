import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  DollarSign,
  Edit2,
  FolderKanban,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  Unlock,
  User as UserIcon,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  getAssignableRoles,
  getDepartments,
  getDesignations,
  getUserActivitySummary,
  getUserById,
  getUsers,
  isLeadershipRole,
  updateUserOrg,
  updateUserStatus,
} from '../lib/hrm-api';
import type { UserRole } from '../types';
import {
  EmploymentRecordItem,
  getEmployeeRecords,
  getEmployeeTimeline,
  LifecycleEventItem,
} from '../lib/lifecycle-api';
import {
  getUserCustomRoles,
  listRolesAndPermissions,
  setUserCustomRoles,
} from '../lib/admin-console-api';
import {
  getUserQuickInspect,
  revokeUserSessions,
} from '../lib/super-admin-api';
import {
  formatLkr,
  getUserSalaryHistory,
  listHrPayslips,
} from '../lib/payroll-api';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';

const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'];
const HR_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'];
const ACTIVITY_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'HR_EXECUTIVE',
  'MANAGER',
  'TEAM_LEAD',
];
const PAYROLL_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'];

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

type TabKey = 'overview' | 'organization' | 'work' | 'employment' | 'activity' | 'payroll' | 'security';

function formatDate(val?: string | null): string {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

function InfoRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
      <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-xs font-medium text-slate-900 dark:text-slate-100 text-right">
        {value ?? '—'}
      </span>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <Icon className="w-4 h-4 text-brand-500" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export const UserDetailPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [asOfDate, setAsOfDate] = useState('');
  const [editingManager, setEditingManager] = useState(false);
  const [selectedManagerId, setSelectedManagerId] = useState<string>('');

  const actorRole = currentUser?.role ?? '';
  const isAdmin = ADMIN_ROLES.includes(actorRole);
  const canSeePersonal = HR_ROLES.includes(actorRole) || currentUser?.id === id;
  const canSeeEmergency =
    canSeePersonal || actorRole === 'MANAGER' || actorRole === 'TEAM_LEAD';
  const canSeeActivity = ACTIVITY_ROLES.includes(actorRole) || currentUser?.id === id;
  const canSeePayroll = PAYROLL_ROLES.includes(actorRole);
  const canManageCustomRoles = actorRole === 'SUPER_ADMIN' || actorRole === 'ADMIN';
  const isSuperAdminActor = actorRole === 'SUPER_ADMIN';
  const [newCustomRoleId, setNewCustomRoleId] = useState('');
  const [newCustomRoleExpiry, setNewCustomRoleExpiry] = useState('');
  const [newCustomRoleReason, setNewCustomRoleReason] = useState('');

  const {
    data: user,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['user-detail', id],
    queryFn: () => getUserById(id).then((r) => r.data.user),
    enabled: Boolean(id),
  });

  const activityQuery = useQuery({
    queryKey: ['user-activity', id],
    queryFn: () => getUserActivitySummary(id).then((r) => r.data),
    enabled: Boolean(id) && canSeeActivity && activeTab === 'activity',
  });

  const salaryHistoryQuery = useQuery({
    queryKey: ['user-salary-history', id],
    queryFn: () => getUserSalaryHistory(id),
    enabled: Boolean(id) && canSeePayroll && activeTab === 'payroll',
  });

  const payslipsQuery = useQuery({
    queryKey: ['user-payslips', id],
    queryFn: () => listHrPayslips({ userId: id }),
    enabled: Boolean(id) && canSeePayroll && activeTab === 'payroll',
  });

  const quickInspectQuery = useQuery({
    queryKey: ['user-quick-inspect', id],
    queryFn: () => getUserQuickInspect(id).then((r) => r.data),
    enabled: Boolean(id) && isSuperAdminActor && (activeTab === 'work' || activeTab === 'security'),
  });

  const revokeSessionsMutation = useMutation({
    mutationFn: () => revokeUserSessions(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-quick-inspect', id] });
      qc.invalidateQueries({ queryKey: ['super-admin-users-pulse'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { isActive?: boolean; unlockAccount?: boolean }) =>
      updateUserStatus(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-detail', id] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const managersQuery = useQuery({
    queryKey: ['users', 'manager-options'],
    queryFn: () =>
      getUsers({ isActive: true, limit: 100 }).then((r) =>
        (r.data.users ?? []).filter((u) => isLeadershipRole(u.role)),
      ),
    enabled: isAdmin && editingManager,
  });

  const updateManagerMutation = useMutation({
    mutationFn: (managerId: string | null) => updateUserOrg(id, { managerId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-detail', id] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['employee-timeline', id] });
      setEditingManager(false);
    },
  });

  const [showEditOrgModal, setShowEditOrgModal] = useState(false);
  const [orgForm, setOrgForm] = useState<{
    role: string;
    departmentId: string;
    designationId: string;
    managerId: string;
  }>({ role: '', departmentId: '', designationId: '', managerId: '' });

  const editOrgDeptsQuery = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
    enabled: showEditOrgModal,
  });
  const editOrgDesigsQuery = useQuery({
    queryKey: ['designations-all'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
    enabled: showEditOrgModal,
  });
  const editOrgRolesQuery = useQuery({
    queryKey: ['roles-assignable'],
    queryFn: () => getAssignableRoles().then((r) => r.data.roles),
    enabled: showEditOrgModal,
  });
  const editOrgManagersQuery = useQuery({
    queryKey: ['users-managers'],
    queryFn: () =>
      getUsers({ isActive: true, limit: 100 }).then((r) =>
        (r.data.users ?? []).filter((u) => isLeadershipRole(u.role)),
      ),
    enabled: showEditOrgModal,
  });

  const saveOrgPlacementMutation = useMutation({
    mutationFn: () =>
      updateUserOrg(id, {
        role: (orgForm.role || undefined) as UserRole | undefined,
        departmentId: orgForm.departmentId || null,
        designationId: orgForm.designationId || null,
        managerId: orgForm.managerId || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-detail', id] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['users-hierarchy'] });
      qc.invalidateQueries({ queryKey: ['designation-unassigned-users'] });
      qc.invalidateQueries({ queryKey: ['employee-timeline', id] });
      setShowEditOrgModal(false);
    },
  });

  const userCustomRolesQuery = useQuery({
    queryKey: ['user-custom-roles', id],
    queryFn: () => getUserCustomRoles(id).then((r) => r.data.assignments),
    enabled: Boolean(id) && canManageCustomRoles && activeTab === 'organization',
  });

  const allRolesForCustomQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => listRolesAndPermissions().then((r) => r.data.roles),
    enabled: canManageCustomRoles && activeTab === 'organization',
  });

  const saveUserCustomRolesMutation = useMutation({
    mutationFn: (
      assignments: Array<{ roleId: string; expiresAt?: string | null; reason?: string | null }>,
    ) => setUserCustomRoles(id, assignments),
    onSuccess: () => {
      setNewCustomRoleId('');
      setNewCustomRoleExpiry('');
      setNewCustomRoleReason('');
      qc.invalidateQueries({ queryKey: ['user-custom-roles', id] });
      qc.invalidateQueries({ queryKey: ['admin-roles'] });
      qc.invalidateQueries({ queryKey: ['my-permissions'] });
    },
  });

  const employmentTimelineQuery = useQuery<{
    records: EmploymentRecordItem[];
    events: LifecycleEventItem[];
  }>({
    queryKey: ['employee-timeline', id],
    queryFn: () => getEmployeeTimeline(id).then((r) => r.data.data),
    enabled: Boolean(id) && activeTab === 'employment',
  });

  const asOfRecordsQuery = useQuery<EmploymentRecordItem[]>({
    queryKey: ['employee-records-asof', id, asOfDate],
    queryFn: () => getEmployeeRecords(id, asOfDate).then((r) => r.data.data),
    enabled: Boolean(id) && activeTab === 'employment' && Boolean(asOfDate),
  });

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview', icon: UserIcon },
    { key: 'organization', label: 'Org & Team', icon: Users },
    ...(isSuperAdminActor ? [{ key: 'work' as const, label: 'Work & Projects', icon: FolderKanban }] : []),
    { key: 'employment', label: 'Employment History', icon: Briefcase },
    ...(canSeeActivity ? [{ key: 'activity' as const, label: 'Leave & Attendance', icon: Calendar }] : []),
    ...(canSeePayroll ? [{ key: 'payroll' as const, label: 'Payroll', icon: DollarSign }] : []),
    ...(isSuperAdminActor ? [{ key: 'security' as const, label: 'Sessions & Security', icon: ShieldAlert }] : []),
  ];

  const isLocked = Boolean(user?.lockedUntil && new Date(user.lockedUntil) > new Date());

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <DashboardNavbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6 max-w-6xl mx-auto space-y-6">
          {/* Back Link */}
          <div className="flex items-center justify-between">
            <Link
              to="/users"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Users Directory
            </Link>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-24">
              <LoadingSpinner size="lg" />
            </div>
          ) : isError || !user ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-900/50 p-8 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-red-500 mx-auto" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Unable to load user profile
              </h2>
              <p className="text-xs text-slate-500">
                {(error as { response?: { data?: { message?: string } } })?.response?.data
                  ?.message ?? 'You may not have permission to view this user.'}
              </p>
            </div>
          ) : (
            <>
              {/* Header Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-brand-100 dark:bg-brand-950/60 flex items-center justify-center text-brand-600 dark:text-brand-400 text-xl font-bold shrink-0">
                    {user.name[0]?.toUpperCase()}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                        {user.name}
                      </h1>
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${ROLE_BADGE[user.role] ?? ''}`}
                      >
                        {user.role.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          user.isActive
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {isLocked && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          <Lock className="w-3 h-3" />
                          Locked
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" />
                        {user.email}
                      </span>
                      {user.profile?.employeeCode && (
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {user.profile.employeeCode}
                        </span>
                      )}
                      {user.department && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          {user.department.name}
                        </span>
                      )}
                      {user.designation && (
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3.5 h-3.5" />
                          {user.designation.name}
                          {typeof user.designation.level === 'number' && (
                            <span className="text-[11px] text-slate-400">
                              (L{user.designation.level})
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        saveOrgPlacementMutation.reset();
                        setOrgForm({
                          role: user.role ?? '',
                          departmentId: user.departmentId ?? '',
                          designationId: user.designationId ?? '',
                          managerId: user.managerId ?? '',
                        });
                        setShowEditOrgModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300 text-xs font-semibold hover:bg-brand-50 dark:hover:bg-brand-950/40 transition"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {isLocked && (
                      <button
                        type="button"
                        onClick={() => statusMutation.mutate({ unlockAccount: true })}
                        disabled={statusMutation.isPending}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/40 transition"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unlock
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ isActive: !user.isActive })}
                      disabled={statusMutation.isPending}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                        user.isActive
                          ? 'border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40'
                          : 'border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      {user.isActive ? (
                        <>
                          <UserX className="w-3.5 h-3.5" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          Activate
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition whitespace-nowrap ${
                        active
                          ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                          : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <SectionCard title="Employment Details" icon={Briefcase}>
                    <InfoRow label="Employee Code" value={user.profile?.employeeCode} />
                    <InfoRow
                      label="Employment Type"
                      value={user.profile?.employmentType?.replace(/_/g, ' ')}
                    />
                    <InfoRow label="Joining Date" value={formatDate(user.profile?.joiningDate)} />
                    <InfoRow label="Work Location" value={user.profile?.workLocation} />
                    <InfoRow label="Department" value={user.department?.name} />
                    <InfoRow
                      label="Designation"
                      value={
                        user.designation
                          ? `${user.designation.name}${typeof user.designation.level === 'number' ? ` (L${user.designation.level})` : ''}`
                          : 'Unassigned'
                      }
                    />
                    {user.designation?.track && (
                      <InfoRow
                        label="Career Track"
                        value={user.designation.track.replace(/_/g, ' ')}
                      />
                    )}
                    {user.designation && typeof user.designation.wfhEligible === 'boolean' && (
                      <InfoRow
                        label="WFH Eligibility"
                        value={user.designation.wfhEligible ? 'Eligible' : 'On-site Only'}
                      />
                    )}
                    <InfoRow label="Account Created" value={formatDate(user.createdAt)} />
                  </SectionCard>

                  {canSeePersonal && (
                    <SectionCard title="Personal Information" icon={UserIcon}>
                      <InfoRow label="Phone" value={user.profile?.phone} />
                      <InfoRow label="Personal Email" value={user.profile?.personalEmail} />
                      <InfoRow label="Date of Birth" value={formatDate(user.profile?.dateOfBirth)} />
                      <InfoRow label="Gender" value={user.profile?.gender?.replace(/_/g, ' ')} />
                      <InfoRow label="Marital Status" value={user.profile?.maritalStatus} />
                      {typeof user.failedAttempts === 'number' && (
                        <InfoRow label="Failed Login Attempts" value={user.failedAttempts} />
                      )}
                      {typeof user.mustChangePassword === 'boolean' && (
                        <InfoRow
                          label="Must Change Password"
                          value={user.mustChangePassword ? 'Yes' : 'No'}
                        />
                      )}
                    </SectionCard>
                  )}

                  {canSeePersonal && (
                    <SectionCard title="Address" icon={MapPin}>
                      <InfoRow label="Street Address" value={user.profile?.address} />
                      <InfoRow label="City" value={user.profile?.city} />
                      <InfoRow label="State" value={user.profile?.state} />
                      <InfoRow label="Country" value={user.profile?.country} />
                      <InfoRow label="Postal Code" value={user.profile?.postalCode} />
                    </SectionCard>
                  )}

                  {canSeeEmergency && (
                    <SectionCard title="Emergency Contact" icon={Phone}>
                      {!canSeePersonal && user.profile?.phone && (
                        <InfoRow label="Phone" value={user.profile.phone} />
                      )}
                      <InfoRow label="Contact Name" value={user.profile?.emergencyContactName} />
                      <InfoRow label="Contact Phone" value={user.profile?.emergencyContactPhone} />
                      <InfoRow
                        label="Relationship"
                        value={user.profile?.emergencyContactRelation}
                      />
                    </SectionCard>
                  )}
                </div>
              )}

              {activeTab === 'organization' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <SectionCard title="Reporting Manager" icon={UserIcon}>
                    {editingManager && isAdmin ? (
                      <div className="space-y-3">
                        {updateManagerMutation.isError && (
                          <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
                            {(
                              updateManagerMutation.error as {
                                response?: { data?: { message?: string } };
                              }
                            )?.response?.data?.message ?? 'Failed to update manager'}
                          </div>
                        )}
                        <select
                          value={selectedManagerId}
                          onChange={(e) => setSelectedManagerId(e.target.value)}
                          disabled={managersQuery.isLoading || updateManagerMutation.isPending}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
                        >
                          <option value="">— No Manager —</option>
                          {(managersQuery.data ?? [])
                            .filter((m) => m.id !== user.id)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.email})
                              </option>
                            ))}
                        </select>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateManagerMutation.mutate(selectedManagerId || null)}
                            disabled={updateManagerMutation.isPending}
                            className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition disabled:opacity-60"
                          >
                            {updateManagerMutation.isPending ? 'Saving…' : 'Save Manager'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingManager(false);
                              updateManagerMutation.reset();
                            }}
                            disabled={updateManagerMutation.isPending}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {user.manager ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/users/${user.manager!.id}`)}
                            className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition flex items-center justify-between"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {user.manager.name}
                              </p>
                              <p className="text-[11px] text-slate-500">{user.manager.email}</p>
                            </div>
                            {user.manager.role && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_BADGE[user.manager.role] ?? ''}`}
                              >
                                {user.manager.role.replace(/_/g, ' ')}
                              </span>
                            )}
                          </button>
                        ) : (
                          <p className="text-xs text-slate-500">No manager assigned.</p>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedManagerId(user.managerId ?? '');
                              updateManagerMutation.reset();
                              setEditingManager(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Change Manager
                          </button>
                        )}
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard
                    title={`Direct Reports (${user.directReports?.length ?? 0})`}
                    icon={Users}
                  >
                    {user.directReports && user.directReports.length > 0 ? (
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {user.directReports.map((rep) => (
                          <button
                            key={rep.id}
                            type="button"
                            onClick={() => navigate(`/users/${rep.id}`)}
                            className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition flex items-center justify-between"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {rep.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {rep.designation?.name ?? rep.email}
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_BADGE[rep.role] ?? ''}`}
                            >
                              {rep.role.replace(/_/g, ' ')}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No direct reports.</p>
                    )}
                  </SectionCard>

                  {canManageCustomRoles && (
                    <div className="lg:col-span-2">
                      <SectionCard
                        title={`Additional Roles (${userCustomRolesQuery.data?.length ?? 0})`}
                        icon={KeyRound}
                      >
                        <div className="space-y-4">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newCustomRoleId) return;
                              const current = (userCustomRolesQuery.data ?? [])
                                .filter((a) => a.roleId !== newCustomRoleId)
                                .map((a) => ({
                                  roleId: a.roleId,
                                  expiresAt: a.expiresAt,
                                  reason: a.reason,
                                }));
                              current.push({
                                roleId: newCustomRoleId,
                                expiresAt: newCustomRoleExpiry
                                  ? new Date(newCustomRoleExpiry).toISOString()
                                  : null,
                                reason: newCustomRoleReason.trim() || null,
                              });
                              saveUserCustomRolesMutation.mutate(current);
                            }}
                            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
                          >
                            <select
                              required
                              value={newCustomRoleId}
                              onChange={(e) => setNewCustomRoleId(e.target.value)}
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            >
                              <option value="">Select active role...</option>
                              {(() => {
                                const assignable = (allRolesForCustomQuery.data ?? []).filter(
                                  (r) =>
                                    r.isActive &&
                                    !r.isCore &&
                                    r.code !== 'SUPER_ADMIN' &&
                                    r.code !== 'ADMIN' &&
                                    r.code !== 'EMPLOYEE' &&
                                    r.code !== user?.role &&
                                    (actorRole === 'SUPER_ADMIN' ||
                                      (!r.isProtected && r.level < 90)),
                                );
                                const activePresets = assignable.filter((r) => r.isSystem);
                                const activeCustom = assignable.filter((r) => !r.isSystem);
                                return (
                                  <>
                                    {activePresets.length > 0 && (
                                      <optgroup label="Activated Presets">
                                        {activePresets.map((r) => (
                                          <option key={r.id} value={r.id}>
                                            {r.name} ({r.code})
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {activeCustom.length > 0 && (
                                      <optgroup label="Custom Roles">
                                        {activeCustom.map((r) => (
                                          <option key={r.id} value={r.id}>
                                            {r.name} ({r.code})
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </>
                                );
                              })()}
                            </select>
                            <input
                              type="datetime-local"
                              value={newCustomRoleExpiry}
                              onChange={(e) => setNewCustomRoleExpiry(e.target.value)}
                              title="Optional expiration date"
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <input
                              value={newCustomRoleReason}
                              onChange={(e) => setNewCustomRoleReason(e.target.value)}
                              placeholder="Reason (optional)"
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={saveUserCustomRolesMutation.isPending}
                              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                            >
                              Assign Role
                            </button>
                          </form>

                          {userCustomRolesQuery.isLoading ? (
                            <LoadingSpinner size="sm" />
                          ) : (userCustomRolesQuery.data ?? []).length > 0 ? (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                              {(userCustomRolesQuery.data ?? []).map((a) => {
                                const expired =
                                  Boolean(a.expiresAt) && new Date(a.expiresAt!) <= new Date();
                                return (
                                  <div
                                    key={a.id}
                                    className="p-3 flex items-center justify-between gap-3 text-xs"
                                  >
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                          {a.role.name}
                                        </span>
                                        <code className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                          {a.role.code}
                                        </code>
                                        {!a.role.isActive && (
                                          <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 text-[10px] font-semibold">
                                            Role Inactive
                                          </span>
                                        )}
                                        {a.expiresAt && (
                                          <span
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                              expired
                                                ? 'bg-rose-500/10 text-rose-600'
                                                : 'bg-amber-500/10 text-amber-600'
                                            }`}
                                          >
                                            {expired ? 'Expired' : 'Expires'}{' '}
                                            {new Date(a.expiresAt).toLocaleString()}
                                          </span>
                                        )}
                                      </div>
                                      {a.reason && (
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                          Reason: {a.reason}
                                        </p>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        saveUserCustomRolesMutation.mutate(
                                          (userCustomRolesQuery.data ?? [])
                                            .filter((x) => x.roleId !== a.roleId)
                                            .map((x) => ({
                                              roleId: x.roleId,
                                              expiresAt: x.expiresAt,
                                              reason: x.reason,
                                            })),
                                        )
                                      }
                                      className="text-rose-600 hover:underline font-semibold"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              No additive custom roles assigned.
                            </p>
                          )}
                        </div>
                      </SectionCard>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'activity' && canSeeActivity && (
                <div className="space-y-6">
                  {activityQuery.isLoading ? (
                    <div className="flex justify-center py-12">
                      <LoadingSpinner size="md" />
                    </div>
                  ) : activityQuery.isError ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-900/50 p-6 text-xs text-red-600">
                      Unable to load activity summary.
                    </div>
                  ) : (
                    <>
                      <SectionCard title="Current Year Leave Balances" icon={Calendar}>
                        {activityQuery.data?.leaveBalances.length ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {activityQuery.data.leaveBalances.map((lb) => {
                              const available =
                                Number(lb.entitled) +
                                Number(lb.carriedForward) +
                                Number(lb.accrued) +
                                Number(lb.adjusted) -
                                Number(lb.used) -
                                Number(lb.pending);
                              return (
                                <div
                                  key={lb.id}
                                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                                >
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                                    {lb.leaveType.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-1">
                                    Available: <strong className="text-slate-900 dark:text-white">{available}</strong> · Used: {lb.used} · Pending: {lb.pending}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">No leave balances for this year.</p>
                        )}
                      </SectionCard>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SectionCard title="Recent Leave Requests" icon={Calendar}>
                          {activityQuery.data?.leaveRequests.length ? (
                            <div className="space-y-2">
                              {activityQuery.data.leaveRequests.map((lr) => (
                                <div
                                  key={lr.id}
                                  className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {lr.leaveType.name} ({lr.totalDays}d)
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {formatDate(lr.startDate)} – {formatDate(lr.endDate)}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {lr.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No leave requests found.</p>
                          )}
                        </SectionCard>

                        <SectionCard title="Recent Timesheets" icon={Clock}>
                          {activityQuery.data?.timesheets.length ? (
                            <div className="space-y-2">
                              {activityQuery.data.timesheets.map((ts) => (
                                <div
                                  key={ts.id}
                                  className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {formatDate(ts.periodStart)} – {formatDate(ts.periodEnd)}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Total: {formatMinutes(ts.totalMinutes)} · Billable:{' '}
                                      {formatMinutes(ts.billableMinutes)}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {ts.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No timesheets found.</p>
                          )}
                        </SectionCard>
                      </div>

                      <SectionCard title="Recent Attendance (Last 30 Records)" icon={Clock}>
                        {activityQuery.data?.attendanceRecords.length ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                                  <th className="text-left py-2 pr-4 font-semibold">Date</th>
                                  <th className="text-left py-2 pr-4 font-semibold">Status</th>
                                  <th className="text-left py-2 pr-4 font-semibold">Worked</th>
                                  <th className="text-left py-2 pr-4 font-semibold">Late</th>
                                  <th className="text-left py-2 font-semibold">Overtime</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {activityQuery.data.attendanceRecords.map((att) => (
                                  <tr key={att.id}>
                                    <td className="py-2 pr-4">{formatDate(att.workDate)}</td>
                                    <td className="py-2 pr-4 font-semibold">{att.status}</td>
                                    <td className="py-2 pr-4">
                                      {formatMinutes(att.totalWorkingMinutes)}
                                    </td>
                                    <td className="py-2 pr-4">{att.lateMinutes}m</td>
                                    <td className="py-2">{att.overtimeMinutes}m</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">No attendance records found.</p>
                        )}
                      </SectionCard>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'payroll' && canSeePayroll && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <SectionCard title="Salary Structure History" icon={DollarSign}>
                    {salaryHistoryQuery.isLoading ? (
                      <LoadingSpinner size="sm" />
                    ) : salaryHistoryQuery.data?.length ? (
                      <div className="space-y-3">
                        {salaryHistoryQuery.data.map((s) => (
                          <div
                            key={s.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-white">
                                Gross: {formatLkr(s.grossSalary)}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800">
                                {s.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Basic: {formatLkr(s.basicSalary)} · Effective:{' '}
                              {formatDate(s.effectiveFrom)}
                            </p>
                            {s.revisionReason && (
                              <p className="text-[11px] text-slate-400">{s.revisionReason}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No salary structures found.</p>
                    )}
                  </SectionCard>

                  <SectionCard title="Recent Payslips" icon={DollarSign}>
                    {payslipsQuery.isLoading ? (
                      <LoadingSpinner size="sm" />
                    ) : payslipsQuery.data?.length ? (
                      <div className="space-y-2">
                        {payslipsQuery.data.slice(0, 12).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {p.payslipNumber}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Net: {formatLkr(p.netSalary)} · Gross: {formatLkr(p.grossEarnings)}
                              </p>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              v{p.version}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No payslips found.</p>
                    )}
                  </SectionCard>
                </div>
              )}

              {activeTab === 'work' && isSuperAdminActor && (
                <div className="space-y-6">
                  {quickInspectQuery.isLoading ? (
                    <div className="flex justify-center py-12">
                      <LoadingSpinner size="md" />
                    </div>
                  ) : quickInspectQuery.data ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs text-slate-500">Assigned Tasks</p>
                          <p className="text-xl font-bold mt-1">{quickInspectQuery.data.taskMetrics.assigned}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs text-slate-500">In Progress</p>
                          <p className="text-xl font-bold text-indigo-600 mt-1">
                            {quickInspectQuery.data.taskMetrics.inProgress}
                          </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs text-slate-500">Overdue Tasks</p>
                          <p className="text-xl font-bold text-rose-600 mt-1">
                            {quickInspectQuery.data.taskMetrics.overdue}
                          </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs text-slate-500">Project Allocation</p>
                          <p
                            className={`text-xl font-bold mt-1 ${
                              quickInspectQuery.data.totalAllocationPercent > 100
                                ? 'text-rose-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            {quickInspectQuery.data.totalAllocationPercent}%
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SectionCard title="Assigned Tasks" icon={Briefcase}>
                          {quickInspectQuery.data.tasks.length ? (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                              {quickInspectQuery.data.tasks.map((t) => (
                                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                                      <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                                        {t.taskCode}
                                      </span>
                                      {t.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                      {t.project?.name ?? 'No project'}
                                      {t.dueDate ? ` · Due ${formatDate(t.dueDate)}` : ''}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {t.isOverdue && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                        <AlertTriangle className="w-2.5 h-2.5" /> Overdue
                                      </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                                      {t.status}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No active tasks assigned.</p>
                          )}
                        </SectionCard>

                        <SectionCard title="Projects & Teams" icon={FolderKanban}>
                          {quickInspectQuery.data.projects.length ? (
                            <div className="space-y-2.5">
                              {quickInspectQuery.data.projects.map((p) => (
                                <Link
                                  key={p.teamId}
                                  to={`/projects/${p.project.id}`}
                                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 transition text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {p.project.name}{' '}
                                      <span className="font-mono text-[10px] text-slate-400">
                                        ({p.project.code})
                                      </span>
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Team: {p.teamName} · {p.roleInTeam}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                                    {p.allocationPercent !== null ? `${p.allocationPercent}%` : 'Lead'}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No active project or team memberships.</p>
                          )}
                        </SectionCard>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              {activeTab === 'security' && isSuperAdminActor && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {quickInspectQuery.isLoading ? (
                    <div className="lg:col-span-2 flex justify-center py-12">
                      <LoadingSpinner size="md" />
                    </div>
                  ) : quickInspectQuery.data ? (
                    <>
                      <SectionCard title="Active Login Sessions" icon={ShieldAlert}>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-slate-500">
                              {quickInspectQuery.data.sessions.length} active refresh session(s)
                            </p>
                            {quickInspectQuery.data.sessions.length > 0 && (
                              <button
                                type="button"
                                disabled={revokeSessionsMutation.isPending}
                                onClick={() => revokeSessionsMutation.mutate()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                                Force Logout All
                              </button>
                            )}
                          </div>
                          {quickInspectQuery.data.sessions.length === 0 ? (
                            <p className="text-xs text-slate-500">No active sessions.</p>
                          ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                              {quickInspectQuery.data.sessions.map((s) => (
                                <div key={s.id} className="p-3 flex items-center justify-between text-xs">
                                  <div>
                                    <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                      Session {s.id.slice(0, 8)}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Started: {new Date(s.createdAt).toLocaleString()}
                                    </p>
                                  </div>
                                  <span className="text-[11px] text-slate-400">
                                    Expires {new Date(s.expiresAt).toLocaleDateString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </SectionCard>

                      <SectionCard title="Recent Audit Activity" icon={Clock}>
                        {quickInspectQuery.data.recentAuditLogs.length === 0 ? (
                          <p className="text-xs text-slate-500">No recent audit logs for this user.</p>
                        ) : (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {quickInspectQuery.data.recentAuditLogs.map((log) => (
                              <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                                    {log.action}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {log.entityType} {log.entityId ? `· ${log.entityId}` : ''}
                                  </p>
                                </div>
                                <span className="text-[11px] text-slate-400 shrink-0">
                                  {new Date(log.createdAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </SectionCard>
                    </>
                  ) : null}
                </div>
              )}

              {activeTab === 'employment' && (
                <div className="space-y-6">
                  <SectionCard title="As-Of Employment Lookup" icon={Briefcase}>
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Inspect effective record as of:
                      </label>
                      <input
                        type="date"
                        value={asOfDate}
                        onChange={(e) => setAsOfDate(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                      />
                      {asOfDate && (
                        <button
                          type="button"
                          onClick={() => setAsOfDate('')}
                          className="text-xs text-slate-500 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {asOfDate && asOfRecordsQuery.data && (
                      <div className="space-y-2">
                        {asOfRecordsQuery.data.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No employment record active on {asOfDate}.
                          </p>
                        ) : (
                          asOfRecordsQuery.data.map((r) => (
                            <div
                              key={r.id}
                              className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 text-xs flex flex-wrap justify-between gap-2"
                            >
                              <span>
                                <strong>{r.assignmentType}</strong> · {r.legalEntity?.legalName ?? r.legalEntityId} ·{' '}
                                {r.employmentStatus} ({r.employmentType})
                              </span>
                              <span className="text-slate-500">
                                {r.validFrom.slice(0, 10)} → {r.validTo ? r.validTo.slice(0, 10) : 'Present'}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="Effective-Dated Employment Records" icon={Briefcase}>
                    {employmentTimelineQuery.isLoading ? (
                      <p className="text-xs text-slate-500">Loading history...</p>
                    ) : !employmentTimelineQuery.data?.records.length ? (
                      <p className="text-xs text-slate-500">No employment records yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {employmentTimelineQuery.data.records.map((rec) => (
                          <div
                            key={rec.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {rec.legalEntity?.legalName ?? 'Entity'} · {rec.assignmentType}
                              </span>
                              <div className="text-[11px] text-slate-500">
                                Status: {rec.employmentStatus} · Type: {rec.employmentType}
                              </div>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500">
                              {rec.validFrom.slice(0, 10)} →{' '}
                              {rec.validTo ? rec.validTo.slice(0, 10) : 'Present'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="Lifecycle Events" icon={Calendar}>
                    {!employmentTimelineQuery.data?.events.length ? (
                      <p className="text-xs text-slate-500">No lifecycle events recorded.</p>
                    ) : (
                      <div className="space-y-2">
                        {employmentTimelineQuery.data.events.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                {ev.eventNumber}
                              </span>{' '}
                              · {ev.eventType.replace(/_/g, ' ')}
                              {ev.reason && (
                                <p className="text-[11px] text-slate-500">{ev.reason}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800">
                                {ev.status}
                              </span>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {ev.effectiveDate.slice(0, 10)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {showEditOrgModal && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowEditOrgModal(false)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Edit Org Placement — {user.name}
              </h2>
              <button
                type="button"
                onClick={() => setShowEditOrgModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveOrgPlacementMutation.mutate();
              }}
              className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {saveOrgPlacementMutation.isError && (
                <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
                  {(saveOrgPlacementMutation.error as { response?: { data?: { message?: string } } })
                    ?.response?.data?.message ?? 'Failed to update org placement'}
                </div>
              )}

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Primary Role
                </label>
                <select
                  value={orgForm.role}
                  onChange={(e) => setOrgForm((p) => ({ ...p, role: e.target.value }))}
                  disabled={user.id === currentUser?.id}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm disabled:opacity-60"
                >
                  {(editOrgRolesQuery.data ?? []).map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                  {!(editOrgRolesQuery.data ?? []).some((r) => r.code === orgForm.role) &&
                    orgForm.role && <option value={orgForm.role}>{orgForm.role}</option>}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Department
                </label>
                <select
                  value={orgForm.departmentId}
                  onChange={(e) => setOrgForm((p) => ({ ...p, departmentId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">— None —</option>
                  {(editOrgDeptsQuery.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Designation
                </label>
                {(() => {
                  const allDesigs = editOrgDesigsQuery.data ?? [];
                  const deptSpec = allDesigs.filter(
                    (d) => orgForm.departmentId && d.departmentId === orgForm.departmentId,
                  );
                  const companyWide = allDesigs.filter((d) => !d.departmentId);
                  const chosen = allDesigs.find((d) => d.id === orgForm.designationId);
                  const mismatch = Boolean(
                    chosen?.departmentId && chosen.departmentId !== orgForm.departmentId,
                  );
                  return (
                    <>
                      <select
                        value={orgForm.designationId}
                        onChange={(e) =>
                          setOrgForm((p) => ({ ...p, designationId: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                      >
                        <option value="">— No designation —</option>
                        {deptSpec.length > 0 && (
                          <optgroup label="Selected Department">
                            {deptSpec.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} (L{d.level})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {companyWide.length > 0 && (
                          <optgroup label="Company-Wide">
                            {companyWide.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} (L{d.level})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      {mismatch && (
                        <p className="text-[11px] text-amber-600">
                          Current designation belongs to another department. Choose a company-wide
                          or matching designation.
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Manager
                </label>
                <select
                  value={orgForm.managerId}
                  onChange={(e) => setOrgForm((p) => ({ ...p, managerId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">— None —</option>
                  {(editOrgManagersQuery.data ?? [])
                    .filter((u) => u.id !== user.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                </select>
              </div>

              <div className="sm:col-span-2 flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saveOrgPlacementMutation.isPending}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition disabled:opacity-60"
                >
                  {saveOrgPlacementMutation.isPending ? 'Saving…' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditOrgModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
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
