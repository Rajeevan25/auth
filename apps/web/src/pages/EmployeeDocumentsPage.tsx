import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, CheckCircle2, XCircle, Plus, Lock } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import {
  createDocumentRequest,
  DocumentCategoryItem,
  DocumentRequestItem,
  getDocumentsOverview,
  issueVaultDownloadLink,
  listDocumentAccessLogs,
  listDocumentCategories,
  listDocumentRequests,
  listVaultDocuments,
  VaultDocumentItem,
  verifyDocumentVersion,
} from '../lib/documents-api';
import { apiClient as api } from '../lib/api';

export const EmployeeDocumentsPage: React.FC = () => {
  const qc = useQueryClient();
  const [reqEmpId, setReqEmpId] = useState('');
  const [reqCatId, setReqCatId] = useState('');
  const [reqTitle, setReqTitle] = useState('');

  const { data: overview } = useQuery({
    queryKey: ['docs-overview'],
    queryFn: () => getDocumentsOverview().then((r) => r.data.data),
  });

  const { data: categories = [] } = useQuery<DocumentCategoryItem[]>({
    queryKey: ['docs-categories'],
    queryFn: () => listDocumentCategories().then((r) => r.data.data),
  });

  const { data: docs = [] } = useQuery<VaultDocumentItem[]>({
    queryKey: ['docs-all'],
    queryFn: () => listVaultDocuments().then((r) => r.data.data),
  });

  const { data: requests = [] } = useQuery<DocumentRequestItem[]>({
    queryKey: ['docs-requests'],
    queryFn: () => listDocumentRequests().then((r) => r.data.data),
  });

  const { data: accessLogs = [] } = useQuery({
    queryKey: ['docs-access-logs'],
    queryFn: () => listDocumentAccessLogs().then((r) => r.data.data),
  });

  const { data: templates = [] } = useQuery<Array<{ id: string; key: string; name: string; category: string }>>({
    queryKey: ['letter-templates'],
    queryFn: () => api.get('/templates').then((r) => r.data.data ?? []),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const verifyMutation = useMutation({
    mutationFn: (p: { versionId: string; status: 'VERIFIED' | 'REJECTED' }) =>
      verifyDocumentVersion(p.versionId, { status: p.status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs-all'] });
      qc.invalidateQueries({ queryKey: ['docs-overview'] });
    },
  });

  const requestMutation = useMutation({
    mutationFn: () =>
      createDocumentRequest({ employeeId: reqEmpId, categoryId: reqCatId, title: reqTitle }),
    onSuccess: () => {
      setReqTitle('');
      qc.invalidateQueries({ queryKey: ['docs-requests'] });
      qc.invalidateQueries({ queryKey: ['docs-overview'] });
    },
  });

  const handleDownload = async (docId: string) => {
    const res = await issueVaultDownloadLink(docId);
    window.open(res.data.data.url, '_blank', 'noopener,noreferrer');
  };

  const renderDocsTable = (rows: VaultDocumentItem[]) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Code</th>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Sensitivity</th>
            <th className="px-4 py-3">Verification</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((d) => {
            const latest = d.versions[0];
            return (
              <tr key={d.id}>
                <td className="px-4 py-3 font-mono font-semibold">{d.documentCode}</td>
                <td className="px-4 py-3 font-semibold">{d.title}</td>
                <td className="px-4 py-3">{d.employee?.name ?? d.employeeId}</td>
                <td className="px-4 py-3">{d.category.name}</td>
                <td className="px-4 py-3">{d.category.sensitivity}</td>
                <td className="px-4 py-3">{d.isMasked ? 'Restricted' : latest?.verificationStatus ?? '—'}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  {d.isMasked ? (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Lock className="w-3.5 h-3.5" /> Masked
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownload(d.id)}
                        className="inline-flex items-center gap-1 text-brand-600 hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                      {latest?.verificationStatus === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              verifyMutation.mutate({ versionId: latest.id, status: 'VERIFIED' })
                            }
                            className="inline-flex items-center gap-1 text-emerald-600"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              verifyMutation.mutate({ versionId: latest.id, status: 'REJECTED' })
                            }
                            className="inline-flex items-center gap-1 text-red-600"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <AppPageShell>
      <TabbedPage
        title="Employee Document Vault"
        subtitle="Encrypted private document storage, verification queue, expiry tracking, templates, and access audit logs."
        tabs={[
          {
            key: 'overview',
            label: 'Document Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Documents', value: overview?.totalDocuments ?? 0 },
                  { label: 'Pending Verification', value: overview?.pendingVerification ?? 0 },
                  { label: 'Expiring (30d)', value: overview?.expiringSoon ?? 0 },
                  { label: 'Open Requests', value: overview?.openRequests ?? 0 },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold mt-2">{c.value}</div>
                  </div>
                ))}
              </div>
            ),
          },
          { key: 'all', label: 'All Employee Documents', badge: docs.length, render: () => renderDocsTable(docs) },
          {
            key: 'pending',
            label: 'Pending Verification',
            render: () =>
              renderDocsTable(docs.filter((d) => d.versions[0]?.verificationStatus === 'PENDING')),
          },
          {
            key: 'expiring',
            label: 'Expiring Documents',
            render: () => renderDocsTable(docs.filter((d) => Boolean(d.expiryDate))),
          },
          {
            key: 'categories',
            label: 'Document Categories',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs"
                  >
                    <div className="font-bold">{c.name} ({c.code})</div>
                    <div className="text-slate-500 mt-1">
                      Sensitivity: {c.sensitivity} · Verify: {c.requiresVerification ? 'Yes' : 'No'} · Expiry:{' '}
                      {c.trackExpiry ? 'Tracked' : 'No'}
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'requests',
            label: 'Document Requests',
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-2">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold">{r.title}</div>
                        <div className="text-slate-500">{r.category.name}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 h-fit">
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
                  <h4 className="font-bold flex items-center gap-1.5">
                    <Plus className="w-4 h-4" /> Request Document
                  </h4>
                  <select
                    value={reqEmpId}
                    onChange={(e) => setReqEmpId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Employee...</option>
                    {usersList.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                  <select
                    value={reqCatId}
                    onChange={(e) => setReqCatId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Document title (e.g. Passport Copy)"
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <button
                    type="button"
                    disabled={!reqEmpId || !reqCatId || !reqTitle.trim()}
                    onClick={() => requestMutation.mutate()}
                    className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
                  >
                    Send Request
                  </button>
                </div>
              </div>
            ),
          },
          {
            key: 'templates',
            label: 'Letter Templates',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs"
                  >
                    <div className="font-bold">{t.name}</div>
                    <div className="text-slate-500 font-mono mt-1">{t.key} · {t.category}</div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'logs',
            label: 'Access & Sharing History',
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {accessLogs.map((l) => (
                  <div key={l.id} className="p-3 flex justify-between">
                    <span>
                      <strong>{l.action}</strong> · {l.document.documentCode} ({l.document.title})
                    </span>
                    <span className="text-slate-500">{new Date(l.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            ),
          },
        ]}
      />
    </AppPageShell>
  );
};
