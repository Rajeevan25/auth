import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Key, Plus, Send, Trash2, Webhook } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  createApiKey,
  createWebhook,
  deleteWebhook,
  listApiKeys,
  listWebhookLogs,
  listWebhooks,
  revokeApiKey,
  testWebhook,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type IntegrationsSection = 'api-keys' | 'webhooks';

export const AdminIntegrationsPage: React.FC<{ section: IntegrationsSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();

  const keysQuery = useQuery({
    queryKey: ['admin-api-keys'],
    queryFn: () => listApiKeys().then((r) => r.data.keys),
    enabled: section === 'api-keys',
  });
  const [keyName, setKeyName] = useState('');
  const [newPlaintextKey, setNewPlaintextKey] = useState('');
  const createKeyMutation = useMutation({
    mutationFn: () => createApiKey({ name: keyName }),
    onSuccess: (res) => {
      setNewPlaintextKey(res.data.plaintextKey);
      setKeyName('');
      qc.invalidateQueries({ queryKey: ['admin-api-keys'] });
    },
  });
  const revokeKeyMutation = useMutation({
    mutationFn: (id: string) => revokeApiKey(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-api-keys'] }),
  });

  const webhooksQuery = useQuery({
    queryKey: ['admin-webhooks'],
    queryFn: () => listWebhooks().then((r) => r.data.webhooks),
    enabled: section === 'webhooks',
  });
  const logsQuery = useQuery({
    queryKey: ['admin-webhook-logs'],
    queryFn: () => listWebhookLogs().then((r) => r.data.logs),
    enabled: section === 'webhooks',
  });
  const [whForm, setWhForm] = useState({ name: '', url: '' });
  const [newSecret, setNewSecret] = useState('');
  const createWhMutation = useMutation({
    mutationFn: () => createWebhook(whForm),
    onSuccess: (res) => {
      setNewSecret(res.data.signingSecret);
      setWhForm({ name: '', url: '' });
      qc.invalidateQueries({ queryKey: ['admin-webhooks'] });
    },
  });
  const deleteWhMutation = useMutation({
    mutationFn: (id: string) => deleteWebhook(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-webhooks'] }),
  });
  const testWhMutation = useMutation({
    mutationFn: (id: string) => testWebhook(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-webhook-logs'] }),
  });

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {section === 'api-keys' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Key className="w-6 h-6 text-indigo-500" />
                API Credentials
              </h1>
              <p className="text-sm text-slate-500">
                Issue scoped API keys for internal scripts and connected applications.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createKeyMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3"
            >
              <input
                required
                placeholder="Credential Name (e.g. Payroll Sync Service)"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Generate API Key
              </button>
            </form>

            {newPlaintextKey && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                Copy this API key now (shown once):{' '}
                <code className="font-mono font-bold select-all">{newPlaintextKey}</code>
              </div>
            )}

            {keysQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(keysQuery.data ?? []).map((k) => (
                  <div
                    key={k.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{k.name}</p>
                      <p className="text-xs text-slate-500">
                        <code className="font-mono">{k.keyPrefix}...</code> • Scopes:{' '}
                        {k.scopes.join(', ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeKeyMutation.mutate(k.id)}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
                {(keysQuery.data ?? []).length === 0 && (
                  <p className="p-6 text-xs text-slate-500">No API keys created yet.</p>
                )}
              </div>
            )}
          </>
        )}

        {section === 'webhooks' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Webhook className="w-6 h-6 text-indigo-500" />
                Webhooks & Delivery Logs
              </h1>
              <p className="text-sm text-slate-500">
                Register outbound event webhooks and inspect delivery logs.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createWhMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                required
                placeholder="Endpoint Name"
                value={whForm.name}
                onChange={(e) => setWhForm((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                type="url"
                placeholder="https://example.com/webhooks/erp"
                value={whForm.url}
                onChange={(e) => setWhForm((p) => ({ ...p, url: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Add Webhook
              </button>
            </form>

            {newSecret && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                Signing secret (shown once):{' '}
                <code className="font-mono font-bold select-all">{newSecret}</code>
              </div>
            )}

            {webhooksQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {(webhooksQuery.data ?? []).map((w) => (
                    <div
                      key={w.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{w.name}</p>
                        <p className="text-xs text-slate-500 truncate">{w.url}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => testWhMutation.mutate(w.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20"
                        >
                          <Send className="w-3 h-3" />
                          Test
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteWhMutation.mutate(w.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <h2 className="text-sm font-bold">Recent Delivery Logs</h2>
                  {(logsQuery.data ?? []).map((l) => (
                    <div
                      key={l.id}
                      className="py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                    >
                      <span>
                        <strong>{l.webhook.name}</strong> • {l.event} (HTTP {l.statusCode})
                      </span>
                      <span className="text-slate-400">
                        {new Date(l.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
