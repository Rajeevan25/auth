import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, RefreshCw, Terminal } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  listBackgroundJobs,
  listSystemLogs,
  retryBackgroundJob,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type MonitoringSection = 'logs' | 'jobs';

export const AdminMonitoringPage: React.FC<{ section: MonitoringSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();
  const [levelFilter, setLevelFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  const logsQuery = useQuery({
    queryKey: ['admin-monitoring-logs', levelFilter, sourceFilter],
    queryFn: () =>
      listSystemLogs({
        level: levelFilter || undefined,
        source: sourceFilter || undefined,
      }).then((r) => r.data.logs),
    enabled: section === 'logs',
  });

  const jobsQuery = useQuery({
    queryKey: ['admin-monitoring-jobs'],
    queryFn: () => listBackgroundJobs().then((r) => r.data.jobs),
    enabled: section === 'jobs',
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => retryBackgroundJob(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-monitoring-jobs'] }),
  });

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {section === 'logs' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Terminal className="w-6 h-6 text-indigo-500" />
                  Application, Error & Email Logs
                </h1>
                <p className="text-sm text-slate-500">
                  Filter runtime logs across API, Auth, Mail, and Background Jobs.
                </p>
              </div>
              <div className="flex gap-2">
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">All Levels</option>
                  <option value="INFO">INFO</option>
                  <option value="WARN">WARN</option>
                  <option value="ERROR">ERROR</option>
                </select>
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">All Sources</option>
                  <option value="API">API</option>
                  <option value="AUTH">AUTH</option>
                  <option value="MAIL">MAIL</option>
                  <option value="JOB">JOB</option>
                </select>
              </div>
            </div>

            {logsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(logsQuery.data ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">
                    No system logs recorded matching the current filter.
                  </p>
                ) : (
                  (logsQuery.data ?? []).map((log) => (
                    <div
                      key={log.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              log.level === 'ERROR'
                                ? 'bg-rose-500/10 text-rose-600'
                                : log.level === 'WARN'
                                  ? 'bg-amber-500/10 text-amber-600'
                                  : 'bg-sky-500/10 text-sky-600'
                            }`}
                          >
                            {log.level}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            [{log.source}]
                          </span>
                        </div>
                        <p className="text-sm mt-1 truncate">{log.message}</p>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}

        {section === 'jobs' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Cpu className="w-6 h-6 text-indigo-500" />
                Background Jobs
              </h1>
              <p className="text-sm text-slate-500">
                Monitor queued, completed, and failed background tasks with retry controls.
              </p>
            </div>

            {jobsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(jobsQuery.data ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No background jobs recorded yet.</p>
                ) : (
                  (jobsQuery.data ?? []).map((j) => (
                    <div
                      key={j.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          {j.jobName}{' '}
                          <span className="text-xs font-mono text-slate-400">
                            ({j.queueName})
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Status: <strong>{j.status}</strong> • Attempts: {j.attempts}
                          {j.lastError ? ` • Error: ${j.lastError}` : ''}
                        </p>
                      </div>
                      {j.status === 'FAILED' && (
                        <button
                          type="button"
                          onClick={() => retryMutation.mutate(j.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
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
