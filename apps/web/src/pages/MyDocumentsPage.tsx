import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Upload, Download, FileSignature } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import {
  DocumentCategoryItem,
  DocumentRequestItem,
  issueVaultDownloadLink,
  listDocumentCategories,
  listDocumentRequests,
  listVaultDocuments,
  uploadVaultDocument,
  VaultDocumentItem,
} from '../lib/documents-api';
import { getMyPendingSignatures } from '../lib/platform-api';

export const MyDocumentsPage: React.FC = () => {
  const qc = useQueryClient();
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const { data: categories = [] } = useQuery<DocumentCategoryItem[]>({
    queryKey: ['docs-categories'],
    queryFn: () => listDocumentCategories().then((r) => r.data.data),
  });

  const { data: docs = [] } = useQuery<VaultDocumentItem[]>({
    queryKey: ['my-docs'],
    queryFn: () => listVaultDocuments().then((r) => r.data.data),
  });

  const { data: requests = [] } = useQuery<DocumentRequestItem[]>({
    queryKey: ['my-doc-requests'],
    queryFn: () => listDocumentRequests().then((r) => r.data.data),
  });

  const { data: pendingSigns = [] } = useQuery<
    Array<{ id: string; requestId: string; request: { document: { documentNumber: string } } }>
  >({
    queryKey: ['my-pending-signs'],
    queryFn: () => getMyPendingSignatures().then((r) => r.data.data),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) return;
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      const base64Content = btoa(binary);
      return uploadVaultDocument({
        categoryId,
        title,
        fileName: file.name,
        base64Content,
        expiryDate: expiryDate || undefined,
      });
    },
    onSuccess: () => {
      setTitle('');
      setFile(null);
      qc.invalidateQueries({ queryKey: ['my-docs'] });
    },
  });

  const handleDownload = async (docId: string) => {
    const res = await issueVaultDownloadLink(docId);
    window.open(res.data.data.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Documents & E-Signatures
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Securely upload personal documents, fulfill HR requests, and sign pending letters.
          </p>
        </div>

        {pendingSigns.length > 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2 text-xs">
            <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <FileSignature className="w-4 h-4" /> Pending E-Signature Requests ({pendingSigns.length})
            </div>
            {pendingSigns.map((s) => (
              <div key={s.id} className="flex items-center justify-between">
                <span>Document {s.request.document.documentNumber}</span>
                <Link
                  to={`/sign/${s.requestId}`}
                  className="px-3 py-1 rounded bg-amber-600 text-white font-semibold"
                >
                  Review & Sign
                </Link>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {requests.filter((r) => r.status === 'PENDING').length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
                <h2 className="font-bold">Requested by HR</h2>
                {requests
                  .filter((r) => r.status === 'PENDING')
                  .map((r) => (
                    <div key={r.id} className="flex justify-between py-1">
                      <span>{r.title} ({r.category.name})</span>
                      <span className="text-amber-600 font-semibold">{r.status}</span>
                    </div>
                  ))}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {docs.length === 0 ? (
                <div className="p-6 text-slate-500">No documents uploaded yet.</div>
              ) : (
                docs.map((d) => (
                  <div key={d.id} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {d.title} ({d.documentCode})
                      </div>
                      <div className="text-slate-500">
                        {d.category.name} · Verification: {d.versions[0]?.verificationStatus ?? '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownload(d.id)}
                      className="inline-flex items-center gap-1 text-brand-600 hover:underline font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
            <h2 className="font-bold flex items-center gap-1.5">
              <Upload className="w-4 h-4" /> Upload Document
            </h2>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Document title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-[11px]"
            />
            <button
              type="button"
              disabled={!categoryId || !title.trim() || !file || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              {uploadMutation.isPending ? 'Encrypting & Uploading...' : 'Upload to Vault'}
            </button>
          </div>
        </div>
      </div>
    </AppPageShell>
  );
};
