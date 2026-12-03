import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Flag, Gauge, Megaphone, Plug } from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import {
  getSystemAuditLogs,
  listSystemSettings,
  updateSystemSetting,
} from '../../lib/super-admin-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type SuperSection = 'feature-flags' | 'maintenance' | 'providers' | 'rate-limits' | 'audit';

export const SuperAdminSettingsPage: React.FC<{ section: SuperSection }> = ({
  section,
}) => {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['super-admin-settings'],
    queryFn: () => listSystemSettings().then((r) => r.data.settings),
    enabled: section !== 'audit',
  });

  const auditQuery = useQuery({
    queryKey: ['super-admin-audit'],
    queryFn: () => getSystemAuditLogs({ limit: 30 }).then((r) => r.data),
    enabled: section === 'audit',
  });

  const saveMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, unknown> }) =>
      updateSystemSetting(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-settings'] });
      qc.invalidateQueries({ queryKey: ['super-admin-dashboard'] });
      setSavedMsg('System setting saved.');
      setTimeout(() => setSavedMsg(''), 3000);
    },
  });

  const getSetting = (key: string) =>
    settingsQuery.data?.find((s) => s.key === key)?.value ?? {};

  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [maintenance, setMaintenance] = useState({ enabled: false, message: '' });
  const [announcement, setAnnouncement] = useState({
    enabled: false,
    title: '',
    message: '',
    severity: 'INFO',
  });
  const [providers, setProviders] = useState({
    emailProvider: 'SMTP',
    smtpHost: '',
    smtpPort: 587,
    oauthGoogleEnabled: false,
    oauthMicrosoftEnabled: false,
    storageProvider: 'LOCAL',
  });
  const [rateLimits, setRateLimits] = useState({
    globalRpm: 120,
    authLoginRpm: 10,
    apiBurstLimit: 30,
    enforceStrictIpThrottling: false,
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    setFlags(getSetting('system.feature_flags') as Record<string, boolean>);
    const m = getSetting('system.maintenance_mode') as {
      enabled?: boolean;
      message?: string;
    };
    setMaintenance({
      enabled: !!m.enabled,
      message: m.message ?? 'Scheduled maintenance is in progress.',
    });
    const a = getSetting('system.announcement') as {
      enabled?: boolean;
      title?: string;
      message?: string;
      severity?: string;
    };
    setAnnouncement({
      enabled: !!a.enabled,
      title: a.title ?? '',
      message: a.message ?? '',
      severity: a.severity ?? 'INFO',
    });
    const p = getSetting('system.providers') as Partial<typeof providers>;
    setProviders((prev) => ({ ...prev, ...p }));
    const rl = getSetting('system.rate_limits') as Partial<typeof rateLimits>;
    setRateLimits((prev) => ({ ...prev, ...rl }));
  }, [settingsQuery.data]);

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        {savedMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
            {savedMsg}
          </div>
        )}

        {section === 'feature-flags' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Flag className="w-6 h-6 text-amber-500" />
                Feature Flags
              </h1>
              <p className="text-sm text-slate-500">
                Enable or disable major system modules for the company.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                {Object.entries(flags).map(([key, enabled]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer"
                  >
                    <span className="text-sm font-medium font-mono">{key}</span>
                    <input
                      type="checkbox"
                      checked={!!enabled}
                      onChange={(e) => {
                        const next = { ...flags, [key]: e.target.checked };
                        setFlags(next);
                        saveMutation.mutate({
                          key: 'system.feature_flags',
                          value: next,
                        });
                      }}
                    />
                  </label>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'maintenance' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Megaphone className="w-6 h-6 text-amber-500" />
                Maintenance Mode & Announcements
              </h1>
              <p className="text-sm text-slate-500">
                Control system maintenance banners and company-wide notices.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveMutation.mutate({
                      key: 'system.maintenance_mode',
                      value: maintenance,
                    });
                  }}
                  className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <h2 className="font-bold text-sm">System Maintenance Mode</h2>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={maintenance.enabled}
                      onChange={(e) =>
                        setMaintenance((p) => ({ ...p, enabled: e.target.checked }))
                      }
                    />
                    Enable Maintenance Mode
                  </label>
                  <textarea
                    rows={3}
                    value={maintenance.message}
                    onChange={(e) =>
                      setMaintenance((p) => ({ ...p, message: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Save Maintenance State
                  </button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveMutation.mutate({
                      key: 'system.announcement',
                      value: announcement,
                    });
                  }}
                  className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <h2 className="font-bold text-sm">Company-Wide Announcement</h2>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={announcement.enabled}
                      onChange={(e) =>
                        setAnnouncement((p) => ({ ...p, enabled: e.target.checked }))
                      }
                    />
                    Show Banner to All Users
                  </label>
                  <input
                    placeholder="Banner Title"
                    value={announcement.title}
                    onChange={(e) =>
                      setAnnouncement((p) => ({ ...p, title: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <textarea
                    rows={2}
                    placeholder="Announcement message"
                    value={announcement.message}
                    onChange={(e) =>
                      setAnnouncement((p) => ({ ...p, message: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Save Announcement
                  </button>
                </form>
              </div>
            )}
          </>
        )}

        {section === 'providers' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Plug className="w-6 h-6 text-amber-500" />
                System Integrations & Providers
              </h1>
              <p className="text-sm text-slate-500">
                Configure Email (SMTP), OAuth/SSO, and Storage providers.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveMutation.mutate({ key: 'system.providers', value: providers });
                }}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <label className="space-y-1">
                  <span className="text-xs font-medium">SMTP Host</span>
                  <input
                    value={providers.smtpHost}
                    onChange={(e) =>
                      setProviders((p) => ({ ...p, smtpHost: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">SMTP Port</span>
                  <input
                    type="number"
                    value={providers.smtpPort}
                    onChange={(e) =>
                      setProviders((p) => ({
                        ...p,
                        smtpPort: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={providers.oauthGoogleEnabled}
                    onChange={(e) =>
                      setProviders((p) => ({
                        ...p,
                        oauthGoogleEnabled: e.target.checked,
                      }))
                    }
                  />
                  Google OAuth Enabled
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={providers.oauthMicrosoftEnabled}
                    onChange={(e) =>
                      setProviders((p) => ({
                        ...p,
                        oauthMicrosoftEnabled: e.target.checked,
                      }))
                    }
                  />
                  Microsoft OAuth Enabled
                </label>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Save Provider Settings
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'rate-limits' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Gauge className="w-6 h-6 text-amber-500" />
                API & Auth Rate Limits
              </h1>
              <p className="text-sm text-slate-500">
                Configure global request throttling and login brute-force protections.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveMutation.mutate({
                    key: 'system.rate_limits',
                    value: rateLimits,
                  });
                }}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4"
              >
                <label className="space-y-1">
                  <span className="text-xs font-medium">Global API (req/min)</span>
                  <input
                    type="number"
                    min={10}
                    value={rateLimits.globalRpm}
                    onChange={(e) =>
                      setRateLimits((p) => ({ ...p, globalRpm: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Auth Login (req/min)</span>
                  <input
                    type="number"
                    min={3}
                    value={rateLimits.authLoginRpm}
                    onChange={(e) =>
                      setRateLimits((p) => ({
                        ...p,
                        authLoginRpm: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Burst Limit</span>
                  <input
                    type="number"
                    min={5}
                    value={rateLimits.apiBurstLimit}
                    onChange={(e) =>
                      setRateLimits((p) => ({
                        ...p,
                        apiBurstLimit: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="md:col-span-3 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={rateLimits.enforceStrictIpThrottling}
                    onChange={(e) =>
                      setRateLimits((p) => ({
                        ...p,
                        enforceStrictIpThrottling: e.target.checked,
                      }))
                    }
                  />
                  Enforce strict per-IP throttling across all endpoints
                </label>
                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Save Rate Limits
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'audit' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <ClipboardList className="w-6 h-6 text-amber-500" />
                System Audit Logs
              </h1>
              <p className="text-sm text-slate-500">
                High-privilege system configuration and maintenance changes.
              </p>
            </div>
            {auditQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(auditQuery.data?.items ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">
                    No system audit logs recorded yet.
                  </p>
                ) : (
                  (auditQuery.data?.items ?? []).map((log) => (
                    <div
                      key={log.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold">{log.action}</p>
                        <p className="text-xs text-slate-500">
                          {log.actorEmail ?? 'System'} • {log.entityId ?? log.entityType}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </SuperAdminLayout>
  );
};
