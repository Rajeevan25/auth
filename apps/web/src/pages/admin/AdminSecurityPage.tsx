import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSliders, Network, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  createIpRule,
  deleteIpRule,
  listCompanySettings,
  listIpRules,
  listSecurityEvents,
  updateCompanySetting,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type SecuritySection = 'policies' | 'ip-rules' | 'events';

export const AdminSecurityPage: React.FC<{ section: SecuritySection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['admin-company-settings'],
    queryFn: () => listCompanySettings().then((r) => r.data.settings),
    enabled: section === 'policies',
  });

  const [policy, setPolicy] = useState({
    minPasswordLength: 8,
    requireUppercase: true,
    requireNumber: true,
    requireSymbol: false,
    passwordExpiryDays: 90,
    maxFailedAttempts: 5,
    lockoutDurationMinutes: 30,
    sessionTimeoutMinutes: 480,
    mfaRequiredForAdmins: false,
    mfaRequiredForAll: false,
  });

  useEffect(() => {
    const found = settingsQuery.data?.find(
      (s) => s.key === 'company.security_policy',
    )?.value as Partial<typeof policy> | undefined;
    if (found) setPolicy((p) => ({ ...p, ...found }));
  }, [settingsQuery.data]);

  const savePolicyMutation = useMutation({
    mutationFn: () =>
      updateCompanySetting('company.security_policy', policy),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-company-settings'] });
      setSavedMsg('Security policy saved.');
      setTimeout(() => setSavedMsg(''), 3000);
    },
  });

  const ipQuery = useQuery({
    queryKey: ['admin-ip-rules'],
    queryFn: () => listIpRules().then((r) => r.data.rules),
    enabled: section === 'ip-rules',
  });
  const [ipForm, setIpForm] = useState({
    cidrOrIp: '',
    ruleType: 'ALLOW' as 'ALLOW' | 'BLOCK',
    description: '',
  });
  const createIpMutation = useMutation({
    mutationFn: () => createIpRule(ipForm),
    onSuccess: () => {
      setErrorMsg('');
      setIpForm({ cidrOrIp: '', ruleType: 'ALLOW', description: '' });
      qc.invalidateQueries({ queryKey: ['admin-ip-rules'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Failed to add IP rule';
      setErrorMsg(msg);
    },
  });
  const deleteIpMutation = useMutation({
    mutationFn: (id: string) => deleteIpRule(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-ip-rules'] }),
  });

  const eventsQuery = useQuery({
    queryKey: ['admin-security-events'],
    queryFn: () => listSecurityEvents({ limit: 50 }).then((r) => r.data.events),
    enabled: section === 'events',
  });

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {savedMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
            {savedMsg}
          </div>
        )}
        {errorMsg && (
          <div className="px-4 py-2 rounded-lg bg-rose-500/10 text-rose-600 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {section === 'policies' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <FileSliders className="w-6 h-6 text-indigo-500" />
                Password, MFA & Session Policies
              </h1>
              <p className="text-sm text-slate-500">
                Define organization-wide password complexity, lockout thresholds, and MFA rules.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  savePolicyMutation.mutate();
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Min Password Length</span>
                    <input
                      type="number"
                      min={6}
                      max={64}
                      value={policy.minPasswordLength}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          minPasswordLength: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Password Expiry (Days)</span>
                    <input
                      type="number"
                      min={0}
                      value={policy.passwordExpiryDays}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          passwordExpiryDays: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Max Failed Attempts</span>
                    <input
                      type="number"
                      min={1}
                      value={policy.maxFailedAttempts}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          maxFailedAttempts: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Session Timeout (Min)</span>
                    <input
                      type="number"
                      min={15}
                      value={policy.sessionTimeoutMinutes}
                      onChange={(e) =>
                        setPolicy((p) => ({
                          ...p,
                          sessionTimeoutMinutes: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {(
                    [
                      ['requireUppercase', 'Require uppercase character'],
                      ['requireNumber', 'Require numeric digit'],
                      ['requireSymbol', 'Require special symbol'],
                      ['mfaRequiredForAdmins', 'Require MFA for Admin roles'],
                      ['mfaRequiredForAll', 'Require MFA for all employees'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={policy[key]}
                        onChange={(e) =>
                          setPolicy((p) => ({ ...p, [key]: e.target.checked }))
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Save Security Policy
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'ip-rules' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Network className="w-6 h-6 text-indigo-500" />
                IP Restrictions
              </h1>
              <p className="text-sm text-slate-500">
                Manage IP allowlists and blocklists with built-in self-lockout protection.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createIpMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                required
                placeholder="IP or CIDR (e.g. 203.94.12.0/24)"
                value={ipForm.cidrOrIp}
                onChange={(e) => setIpForm((p) => ({ ...p, cidrOrIp: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <select
                value={ipForm.ruleType}
                onChange={(e) =>
                  setIpForm((p) => ({
                    ...p,
                    ruleType: e.target.value as 'ALLOW' | 'BLOCK',
                  }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="ALLOW">ALLOW</option>
                <option value="BLOCK">BLOCK</option>
              </select>
              <input
                placeholder="Description (e.g. Colombo Office VPN)"
                value={ipForm.description}
                onChange={(e) =>
                  setIpForm((p) => ({ ...p, description: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Add Rule
              </button>
            </form>

            {ipQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(ipQuery.data ?? []).map((r) => (
                  <div
                    key={r.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono font-semibold">
                          {r.cidrOrIp}
                        </code>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            r.ruleType === 'ALLOW'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : 'bg-rose-500/10 text-rose-600'
                          }`}
                        >
                          {r.ruleType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {r.description || 'No description'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteIpMutation.mutate(r.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {(ipQuery.data ?? []).length === 0 && (
                  <p className="p-6 text-xs text-slate-500">No IP rules configured.</p>
                )}
              </div>
            )}
          </>
        )}

        {section === 'events' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <ShieldAlert className="w-6 h-6 text-indigo-500" />
                Security Events
              </h1>
              <p className="text-sm text-slate-500">
                Recent authentication, lockout, and policy enforcement events.
              </p>
            </div>
            {eventsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(eventsQuery.data ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">
                    No security events recorded yet.
                  </p>
                ) : (
                  (eventsQuery.data ?? []).map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-mono font-bold">{ev.eventType}</p>
                        <p className="text-xs text-slate-500">
                          {ev.email ?? 'Unknown'} • {ev.ipAddress ?? 'No IP'}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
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
