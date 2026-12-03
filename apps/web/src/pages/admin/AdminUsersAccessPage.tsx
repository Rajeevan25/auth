import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  KeyRound,
  Lock,
  MailPlus,
  Plus,
  Trash2,
  Unlock,
  UsersRound,
} from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  createCustomRole,
  createGroup,
  createInvite,
  deleteCustomRole,
  deleteGroup,
  listGroups,
  listInvites,
  listLockouts,
  listRolesAndPermissions,
  listSessions,
  revokeInvite,
  revokeSession,
  unlockUserAccount,
  updateRolePermissions,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type AccessSection = 'invites' | 'groups' | 'roles' | 'sessions' | 'lockouts';

export const AdminUsersAccessPage: React.FC<{ section: AccessSection }> = ({
  section,
}) => {
  const qc = useQueryClient();

  // Invites
  const invitesQuery = useQuery({
    queryKey: ['admin-invites'],
    queryFn: () => listInvites().then((r) => r.data.invites),
    enabled: section === 'invites',
  });
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', roleCode: 'EMPLOYEE' });
  const [lastToken, setLastToken] = useState('');
  const inviteMutation = useMutation({
    mutationFn: () => createInvite(inviteForm),
    onSuccess: (res) => {
      setLastToken(res.data.inviteToken);
      setInviteForm({ email: '', name: '', roleCode: 'EMPLOYEE' });
      qc.invalidateQueries({ queryKey: ['admin-invites'] });
    },
  });
  const revokeInviteMutation = useMutation({
    mutationFn: (id: string) => revokeInvite(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-invites'] }),
  });

  // Groups
  const groupsQuery = useQuery({
    queryKey: ['admin-groups'],
    queryFn: () => listGroups().then((r) => r.data.groups),
    enabled: section === 'groups',
  });
  const [groupForm, setGroupForm] = useState({ name: '', description: '' });
  const createGroupMutation = useMutation({
    mutationFn: () => createGroup(groupForm),
    onSuccess: () => {
      setGroupForm({ name: '', description: '' });
      qc.invalidateQueries({ queryKey: ['admin-groups'] });
    },
  });
  const deleteGroupMutation = useMutation({
    mutationFn: (id: string) => deleteGroup(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-groups'] }),
  });

  // Roles & Permissions
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => listRolesAndPermissions().then((r) => r.data),
    enabled: section === 'roles',
  });
  const [newRole, setNewRole] = useState({ code: '', name: '', description: '' });
  const createRoleMutation = useMutation({
    mutationFn: () => createCustomRole(newRole),
    onSuccess: () => {
      setNewRole({ code: '', name: '', description: '' });
      qc.invalidateQueries({ queryKey: ['admin-roles'] });
    },
  });
  const togglePermMutation = useMutation({
    mutationFn: ({ roleId, keys }: { roleId: string; keys: string[] }) =>
      updateRolePermissions(roleId, keys),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-roles'] }),
  });
  const deleteRoleMutation = useMutation({
    mutationFn: (id: string) => deleteCustomRole(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-roles'] }),
  });

  // Sessions
  const sessionsQuery = useQuery({
    queryKey: ['admin-sessions'],
    queryFn: () => listSessions().then((r) => r.data.sessions),
    enabled: section === 'sessions',
  });
  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => revokeSession(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sessions'] }),
  });

  // Lockouts
  const lockoutsQuery = useQuery({
    queryKey: ['admin-lockouts'],
    queryFn: () => listLockouts().then((r) => r.data.users),
    enabled: section === 'lockouts',
  });
  const unlockMutation = useMutation({
    mutationFn: (id: string) => unlockUserAccount(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-lockouts'] }),
  });

  return (
    <AdminConsoleLayout>
      <div className="space-y-6">
        {section === 'invites' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <MailPlus className="w-6 h-6 text-indigo-500" />
                Invite Users
              </h1>
              <p className="text-sm text-slate-500">
                Issue time-limited onboarding invitations with pre-assigned roles.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                required
                type="email"
                placeholder="Email address"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="Full Name (optional)"
                value={inviteForm.name}
                onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <select
                value={inviteForm.roleCode}
                onChange={(e) =>
                  setInviteForm((p) => ({ ...p, roleCode: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="EMPLOYEE">EMPLOYEE</option>
                <option value="TEAM_LEAD">TEAM_LEAD</option>
                <option value="MANAGER">MANAGER</option>
                <option value="HR_EXECUTIVE">HR_EXECUTIVE</option>
                <option value="HR_MANAGER">HR_MANAGER</option>
                <option value="FINANCE_EXECUTIVE">FINANCE_EXECUTIVE</option>
                <option value="FINANCE_MANAGER">FINANCE_MANAGER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <button
                type="submit"
                disabled={inviteMutation.isPending}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Send Invite
              </button>
            </form>

            {lastToken && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                Invite created! One-time token:{' '}
                <code className="font-mono font-bold select-all">{lastToken}</code>
              </div>
            )}

            {invitesQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(invitesQuery.data ?? []).map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{inv.email}</p>
                      <p className="text-xs text-slate-500">
                        Role: {inv.roleCode} • Expires{' '}
                        {new Date(inv.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeInviteMutation.mutate(inv.id)}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'groups' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <UsersRound className="w-6 h-6 text-indigo-500" />
                User Groups
              </h1>
              <p className="text-sm text-slate-500">
                Organize users into cross-functional groups for access and notifications.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createGroupMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                required
                placeholder="Group Name"
                value={groupForm.name}
                onChange={(e) => setGroupForm((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="Description"
                value={groupForm.description}
                onChange={(e) =>
                  setGroupForm((p) => ({ ...p, description: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Create Group
              </button>
            </form>

            {groupsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(groupsQuery.data ?? []).map((g) => (
                  <div
                    key={g.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between"
                  >
                    <div>
                      <h3 className="font-semibold text-sm">{g.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {g.description || 'No description'} • {g.members.length} members
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGroupMutation.mutate(g.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'roles' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <KeyRound className="w-6 h-6 text-indigo-500" />
                Roles & Permissions Matrix
              </h1>
              <p className="text-sm text-slate-500">
                Create custom roles and toggle granular permissions per role.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createRoleMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                required
                placeholder="Code (e.g. IT_AUDITOR)"
                value={newRole.code}
                onChange={(e) => setNewRole((p) => ({ ...p, code: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                placeholder="Display Name"
                value={newRole.name}
                onChange={(e) => setNewRole((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="Description"
                value={newRole.description}
                onChange={(e) =>
                  setNewRole((p) => ({ ...p, description: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Create Custom Role
              </button>
            </form>

            {rolesQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="space-y-4">
                {(rolesQuery.data?.roles ?? []).map((role) => (
                  <div
                    key={role.id}
                    className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm">{role.name}</h3>
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {role.code}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({role.userCount} users)
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">{role.description}</p>
                      </div>
                      {!role.isSystem && (
                        <button
                          type="button"
                          onClick={() => deleteRoleMutation.mutate(role.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(rolesQuery.data?.permissions ?? []).map((perm) => {
                        const checked = role.permissionKeys.includes(perm.key);
                        const disabled = role.code === 'SUPER_ADMIN';
                        return (
                          <label
                            key={perm.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition ${
                              checked
                                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? role.permissionKeys.filter((k) => k !== perm.key)
                                  : [...role.permissionKeys, perm.key];
                                togglePermMutation.mutate({
                                  roleId: role.id,
                                  keys: next,
                                });
                              }}
                            />
                            {perm.key}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'sessions' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Activity className="w-6 h-6 text-indigo-500" />
                Active Login Sessions
              </h1>
              <p className="text-sm text-slate-500">
                Inspect active refresh-token sessions and revoke access immediately.
              </p>
            </div>
            {sessionsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(sessionsQuery.data ?? []).map((s) => (
                  <div
                    key={s.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {s.user.name} ({s.user.email})
                      </p>
                      <p className="text-xs text-slate-500">
                        Role: {s.user.role} • Started{' '}
                        {new Date(s.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeSessionMutation.mutate(s.id)}
                      className="px-3 py-1 text-xs font-semibold rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'lockouts' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Lock className="w-6 h-6 text-indigo-500" />
                Account Lockouts
              </h1>
              <p className="text-sm text-slate-500">
                Accounts with failed login attempts or active lockouts.
              </p>
            </div>
            {lockoutsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(lockoutsQuery.data ?? []).length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No locked accounts or failed attempts.
                  </p>
                ) : (
                  (lockoutsQuery.data ?? []).map((u) => (
                    <div
                      key={u.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          {u.name} ({u.email})
                        </p>
                        <p className="text-xs text-slate-500">
                          Failed attempts: {u.failedAttempts}
                          {u.lockedUntil
                            ? ` • Locked until ${new Date(u.lockedUntil).toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => unlockMutation.mutate(u.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unlock
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
