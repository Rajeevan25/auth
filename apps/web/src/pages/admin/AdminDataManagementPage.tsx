import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Database, Download, Upload } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  exportData,
  importHolidays,
  listCompanySettings,
  listDataJobs,
  updateCompanySetting,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type DataSection = 'import-export' | 'retention';

export const AdminDataManagementPage: React.FC<{ section: DataSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();
  const [statusMsg, setStatusMsg] = useState('');

  const jobsQuery = useQuery({
    queryKey: ['admin-data-jobs'],
    queryFn: () => listDataJobs().then((r) => r.data.jobs),
    enabled: section === 'import-export',
  });

  const exportMutation = useMutation({
    mutationFn: (entityType: string) => exportData(entityType),
    onSuccess: (res) => {
      const blob = new Blob([JSON.stringify(res.data.rows, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data.job.fileName ?? 'export.json';
      a.click();
      URL.revokeObjectURL(url);
      qc.invalidateQueries({ queryKey: ['admin-data-jobs'] });
    },
  });

  const [importJson, setImportJson] = useState(
    '[\n  { "name": "Company Founder Day", "date": "2026-12-20", "isOptional": false }\n]',
  );
  const importMutation = useMutation({
    mutationFn: () => {
      const parsed = JSON.parse(importJson) as Array<{
        name: string;
        date: string;
        isOptional?: boolean;
      }>;
      return importHolidays(parsed);
    },
    onSuccess: (res) => {
      setStatusMsg(`Imported ${res.data.job.processedRows} holiday record(s).`);
      qc.invalidateQueries({ queryKey: ['admin-data-jobs'] });
    },
    onError: () => setStatusMsg('Invalid JSON format for import.'),
  });

  // Retention
  const settingsQuery = useQuery({
    queryKey: ['admin-company-settings'],
    queryFn: () => listCompanySettings().then((r) => r.data.settings),
    enabled: section === 'retention',
  });
  const [retention, setRetention] = useState({
    auditLogRetentionDays: 365,
    securityEventRetentionDays: 180,
    deletedUserArchiveDays: 90,
    autoBackupEnabled: true,
    backupFrequency: 'DAILY',
  });
  useEffect(() => {
    const found = settingsQuery.data?.find(
      (s) => s.key === 'company.data_retention',
    )?.value as Partial<typeof retention> | undefined;
    if (found) setRetention((p) => ({ ...p, ...found }));
  }, [settingsQuery.data]);

  const saveRetentionMutation = useMutation({
    mutationFn: () => updateCompanySetting('company.data_retention', retention),
    onSuccess: () => {
      setStatusMsg('Data retention policy saved.');
      qc.invalidateQueries({ queryKey: ['admin-company-settings'] });
    },
  });

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
            {statusMsg}
          </div>
        )}

        {section === 'import-export' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Database className="w-6 h-6 text-indigo-500" />
                Data Import & Export
              </h1>
              <p className="text-sm text-slate-500">
                Download company datasets or bulk-import records with job tracking.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Download className="w-4 h-4 text-indigo-500" />
                  Export Company Data (JSON)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {['USERS', 'DEPARTMENTS', 'HOLIDAYS'].map((entity) => (
                    <button
                      key={entity}
                      type="button"
                      onClick={() => exportMutation.mutate(entity)}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                    >
                      Export {entity}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Upload className="w-4 h-4 text-indigo-500" />
                  Bulk Import Holidays (JSON)
                </h2>
                <textarea
                  rows={4}
                  value={importJson}
                  onChange={(e) => setImportJson(e.target.value)}
                  className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => importMutation.mutate()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Run Import
                </button>
              </div>
            </div>

            {jobsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(jobsQuery.data ?? []).map((j) => (
                  <div
                    key={j.id}
                    className="p-4 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold">{j.jobType}</span> • {j.entityType} (
                      {j.processedRows}/{j.totalRows} rows)
                    </div>
                    <span className="text-slate-400">
                      {new Date(j.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'retention' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Archive className="w-6 h-6 text-indigo-500" />
                Data Retention & Backup Policy
              </h1>
              <p className="text-sm text-slate-500">
                Configure log retention windows and automated backup schedules.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveRetentionMutation.mutate();
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4"
              >
                <label className="space-y-1">
                  <span className="text-xs font-medium">Audit Log Retention (Days)</span>
                  <input
                    type="number"
                    value={retention.auditLogRetentionDays}
                    onChange={(e) =>
                      setRetention((p) => ({
                        ...p,
                        auditLogRetentionDays: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Security Event Retention (Days)</span>
                  <input
                    type="number"
                    value={retention.securityEventRetentionDays}
                    onChange={(e) =>
                      setRetention((p) => ({
                        ...p,
                        securityEventRetentionDays: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Backup Frequency</span>
                  <select
                    value={retention.backupFrequency}
                    onChange={(e) =>
                      setRetention((p) => ({ ...p, backupFrequency: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="DAILY">DAILY</option>
                    <option value="WEEKLY">WEEKLY</option>
                  </select>
                </label>
                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Save Retention Policy
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
