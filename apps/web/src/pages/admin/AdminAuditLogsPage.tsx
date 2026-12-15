import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Search } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import { AuditLogEntry, getAdminAuditLogs } from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { TabbedPage } from '../../components/common/TabbedPage';
import { useAuth } from '../../hooks/useAuth';
import { SuperAdminSettingsPage } from '../super-admin/SuperAdminSettingsPage';

export const AdminAuditLogsPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'company';

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit-logs', search, page],
    queryFn: () =>
      getAdminAuditLogs({ search: search || undefined, page, limit: 20 }).then(
        (r) => r.data,
      ),
    enabled: !isSuperAdmin || activeTab === 'company',
  });

  const companyAuditContent = (
    <div className="space-y-4">
      <div className="flex justify-end">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by actor, action, entity..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.items ?? []).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {log.actorEmail ?? 'System'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {log.entityType}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(log)}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
                {(data?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      No audit log entries found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span>
                Page {data.page} of {data.totalPages} ({data.total} entries)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">{selected.action}</h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="font-semibold mb-1 text-slate-500">Before</p>
                <pre className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
                  {JSON.stringify(selected.beforeJson, null, 2)}
                </pre>
              </div>
              <div>
                <p className="font-semibold mb-1 text-slate-500">After</p>
                <pre className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
                  {JSON.stringify(selected.afterJson, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isSuperAdmin) {
    return (
      <AdminConsoleLayout>
        <TabbedPage
          title="Audit Logs"
          subtitle="Unified immutable trail across company administration and system-level platform operations."
          defaultTab="company"
          tabs={[
            {
              key: 'company',
              label: 'Company & Admin Logs',
              render: () => companyAuditContent,
            },
            {
              key: 'system',
              label: 'System Audit Logs',
              render: () => <SuperAdminSettingsPage section="audit" embedded />,
            },
          ]}
        />
      </AdminConsoleLayout>
    );
  }

  return (
    <AdminConsoleLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900 dark:text-white">
            <ClipboardList className="w-6 h-6 text-indigo-500" />
            Audit Logs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Immutable trail of administrative actions, role changes, and profile updates.
          </p>
        </div>
        {companyAuditContent}
      </div>
    </AdminConsoleLayout>
  );
};
