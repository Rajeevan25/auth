import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ClipboardList, Eye, Search, X } from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import {
  getSystemAuditLogs,
  listSystemSettings,
  updateSystemSetting,
} from '../../lib/super-admin-api';
import type { AuditLogEntry } from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { TabbedPage } from '../../components/common/TabbedPage';

type SuperSection = 'settings' | 'audit';

export const SuperAdminSettingsPage: React.FC<{
  section?: SuperSection;
  embedded?: boolean;
}> = ({ section = 'settings', embedded = false }) => {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditEntityType, setAuditEntityType] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['super-admin-settings'],
    queryFn: () => listSystemSettings().then((r) => r.data.settings),
    enabled: section !== 'audit',
  });

  const auditQuery = useQuery({
    queryKey: ['super-admin-audit', auditSearch, auditAction, auditEntityType, auditPage],
    queryFn: () =>
      getSystemAuditLogs({
        search: auditSearch.trim() || undefined,
        action: auditAction || undefined,
        entityType: auditEntityType || undefined,
        page: auditPage,
        limit: 25,
      }).then((r) => r.data),
    enabled: section === 'audit',
  });

  const saveMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, unknown> }) =>
      updateSystemSetting(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-settings'] });
      qc.invalidateQueries({ queryKey: ['super-admin-dashboard'] });
      qc.invalidateQueries({ queryKey: ['system-status'] });
      setSavedMsg('System setting saved.');
      setTimeout(() => setSavedMsg(''), 3000);
    },
  });

  const getSetting = (key: string) =>
    settingsQuery.data?.find((s) => s.key === key)?.value ?? {};

  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [newFlagKey, setNewFlagKey] = useState('');
  const [maintenance, setMaintenance] = useState({
    enabled: false,
    message: '',
    retryAfterSeconds: 300,
  });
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
    smtpUser: '',
    smtpFrom: '',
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
      retryAfterSeconds?: number;
    };
    setMaintenance({
      enabled: !!m.enabled,
      message: m.message ?? 'Scheduled maintenance is in progress.',
      retryAfterSeconds: m.retryAfterSeconds ?? 300,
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

  if (section === 'audit') {
    const items = auditQuery.data?.items ?? [];
    const totalPages = auditQuery.data?.totalPages ?? 1;
    const total = auditQuery.data?.total ?? 0;

    const auditBody = (
      <>
        <div className="space-y-6">
          {!embedded && (
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <ClipboardList className="w-6 h-6 text-amber-500" />
                System Audit Logs
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                High-privilege system configuration, maintenance, and security changes.
              </p>
            </div>
          )}

          {/* Search & Filters */}
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={auditSearch}
                onChange={(e) => {
                  setAuditSearch(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Search by actor email, action, or entity ID..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <select
              value={auditAction}
              onChange={(e) => {
                setAuditAction(e.target.value);
                setAuditPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Actions</option>
              <option value="SYSTEM_SETTING_UPDATED">SYSTEM_SETTING_UPDATED</option>
              <option value="SUPPORT_TICKET_CREATED">SUPPORT_TICKET_CREATED</option>
              <option value="SUPPORT_TICKET_UPDATED">SUPPORT_TICKET_UPDATED</option>
              <option value="USER_SESSIONS_REVOKED">USER_SESSIONS_REVOKED</option>
            </select>
            <div className="flex items-center gap-2">
              <select
                value={auditEntityType}
                onChange={(e) => {
                  setAuditEntityType(e.target.value);
                  setAuditPage(1);
                }}
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">All Entity Types</option>
                <option value="SystemSetting">SystemSetting</option>
                <option value="SupportTicket">SupportTicket</option>
                <option value="User">User</option>
              </select>
              {(auditSearch || auditAction || auditEntityType) && (
                <button
                  type="button"
                  onClick={() => {
                    setAuditSearch('');
                    setAuditAction('');
                    setAuditEntityType('');
                    setAuditPage(1);
                  }}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {auditQuery.isLoading ? (
            <LoadingSpinner />
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {items.length === 0 ? (
                <p className="p-6 text-xs text-slate-500">
                  No system audit logs match the current filters.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {log.action}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                            {log.entityType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {log.actorEmail ?? 'System'} • {log.entityId ?? '—'}
                          {log.ipAddress ? ` • IP ${log.ipAddress}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] text-slate-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 text-xs font-semibold transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Diff
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <span>
                    Page {auditPage} of {totalPages} ({total} events)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={auditPage >= totalPages}
                      onClick={() => setAuditPage((p) => p + 1)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Before / After Diff Modal */}
        {selectedLog && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedLog.action}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedLog.actorEmail ?? 'System'} · {selectedLog.entityType} (
                    {selectedLog.entityId ?? '—'}) ·{' '}
                    {new Date(selectedLog.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                    Before
                  </p>
                  <pre className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto text-[11px] font-mono">
                    {selectedLog.beforeJson
                      ? JSON.stringify(selectedLog.beforeJson, null, 2)
                      : 'null'}
                  </pre>
                </div>
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                    After
                  </p>
                  <pre className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto text-[11px] font-mono">
                    {selectedLog.afterJson
                      ? JSON.stringify(selectedLog.afterJson, null, 2)
                      : 'null'}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    );

    if (embedded) {
      return auditBody;
    }

    return <SuperAdminLayout>{auditBody}</SuperAdminLayout>;
  }

  return (
    <SuperAdminLayout>
      <div className="space-y-4">
        {savedMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
            {savedMsg}
          </div>
        )}

        <TabbedPage
          title="Platform Settings"
          subtitle="Manage global feature flags, maintenance banners, system providers, and API rate limits."
          defaultTab="feature-flags"
          tabs={[
            {
              key: 'feature-flags',
              label: 'Feature Flags',
              render: () =>
                settingsQuery.isLoading ? (
                  <LoadingSpinner />
                ) : (
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const cleaned = newFlagKey
                          .trim()
                          .toLowerCase()
                          .replace(/[^a-z0-9_.-]/g, '');
                        if (!cleaned || cleaned in flags) return;
                        const next = { ...flags, [cleaned]: true };
                        setFlags(next);
                        setNewFlagKey('');
                        saveMutation.mutate({
                          key: 'system.feature_flags',
                          value: next,
                        });
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        value={newFlagKey}
                        onChange={(e) => setNewFlagKey(e.target.value)}
                        placeholder="Add custom flag key (e.g. ai_assistant)"
                        className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                      >
                        Add Flag
                      </button>
                    </form>

                    {Object.entries(flags).length === 0 ? (
                      <p className="text-xs text-slate-500">No feature flags configured yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  </div>
                ),
            },
            {
              key: 'maintenance',
              label: 'Maintenance & Banners',
              render: () =>
                settingsQuery.isLoading ? (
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
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-500">
                          Retry-After Header (seconds)
                        </span>
                        <input
                          type="number"
                          min={30}
                          value={maintenance.retryAfterSeconds}
                          onChange={(e) =>
                            setMaintenance((p) => ({
                              ...p,
                              retryAfterSeconds: Number(e.target.value) || 300,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        />
                      </label>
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
                      <select
                        value={announcement.severity}
                        onChange={(e) =>
                          setAnnouncement((p) => ({ ...p, severity: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="INFO">INFO (Blue)</option>
                        <option value="WARNING">WARNING (Amber)</option>
                        <option value="CRITICAL">CRITICAL (Red)</option>
                      </select>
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
                ),
            },
            {
              key: 'providers',
              label: 'Email, OAuth & Storage',
              render: () =>
                settingsQuery.isLoading ? (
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
                      <span className="text-xs font-medium">Email Provider</span>
                      <select
                        value={providers.emailProvider}
                        onChange={(e) =>
                          setProviders((p) => ({ ...p, emailProvider: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="SMTP">SMTP</option>
                        <option value="SENDGRID">SendGrid</option>
                        <option value="SES">Amazon SES</option>
                        <option value="RESEND">Resend</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium">Storage Provider</span>
                      <select
                        value={providers.storageProvider}
                        onChange={(e) =>
                          setProviders((p) => ({ ...p, storageProvider: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="LOCAL">Local Filesystem</option>
                        <option value="S3">Amazon S3</option>
                        <option value="GCS">Google Cloud Storage</option>
                        <option value="AZURE">Azure Blob</option>
                      </select>
                    </label>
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
                    <label className="space-y-1">
                      <span className="text-xs font-medium">SMTP Username</span>
                      <input
                        value={providers.smtpUser}
                        onChange={(e) =>
                          setProviders((p) => ({ ...p, smtpUser: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium">From Address</span>
                      <input
                        placeholder="no-reply@company.com"
                        value={providers.smtpFrom}
                        onChange={(e) =>
                          setProviders((p) => ({ ...p, smtpFrom: e.target.value }))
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
                ),
            },
            {
              key: 'rate-limits',
              label: 'Rate Limits',
              render: () =>
                settingsQuery.isLoading ? (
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
                ),
            },
          ]}
        />
      </div>
    </SuperAdminLayout>
  );
};
