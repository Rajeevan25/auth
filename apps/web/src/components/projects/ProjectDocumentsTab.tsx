import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  deleteProjectDocument,
  downloadProjectDocument,
  uploadProjectDocument,
} from '../../lib/projects-api';
import type { ProjectDocumentItem } from '../../types';
import { formatShortDate } from '../departments/department-ui.utils';

interface ProjectDocumentsTabProps {
  projectId: string;
  documents: ProjectDocumentItem[];
  canManage: boolean;
  currentUserId?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export const ProjectDocumentsTab: React.FC<ProjectDocumentsTabProps> = ({
  projectId,
  documents,
  canManage,
  currentUserId,
}) => {
  const qc = useQueryClient();
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('CHARTER');
  const [file, setFile] = useState<File | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Please choose a file');
      const contentBase64 = await readFileAsBase64(file);
      return uploadProjectDocument(projectId, {
        title: title.trim() || file.name,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        category: category.trim() || null,
        contentBase64,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      setShowUpload(false);
      setTitle('');
      setFile(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => deleteProjectDocument(projectId, docId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
  });

  const handleDownload = async (doc: ProjectDocumentItem) => {
    const res = await downloadProjectDocument(projectId, doc.id);
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Project Documents ({documents.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowUpload(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Upload Document
        </button>
      </div>

      {documents.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center text-sm text-slate-500">
          No documents uploaded to this project yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {documents.map((doc) => {
            const canDelete = canManage || doc.uploadedById === currentUserId;
            return (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {doc.title}
                    </span>
                    {doc.category && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {doc.category}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
                    <span className="font-mono">{doc.fileName}</span>
                    <span>{formatFileSize(doc.sizeBytes)}</span>
                    <span>Uploaded by {doc.uploadedBy?.name ?? 'User'}</span>
                    <span>{formatShortDate(doc.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(doc.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60"
                      title="Delete Document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowUpload(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Upload Project Document
              </h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                uploadMutation.mutate();
              }}
              className="space-y-3"
            >
              {uploadMutation.isError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600">
                  {(uploadMutation.error as { response?: { data?: { message?: string } }; message?: string })
                    ?.response?.data?.message ??
                    uploadMutation.error?.message ??
                    'Upload failed'}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Document Title *
                </label>
                <input
                  required
                  minLength={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Architecture Charter v1"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="CHARTER">Charter</option>
                  <option value="SPECIFICATION">Specification</option>
                  <option value="BUDGET">Budget</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="REPORT">Report</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  File (max 10 MB) *
                </label>
                <input
                  type="file"
                  required
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploadMutation.isPending}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadMutation.isPending ? 'Uploading…' : 'Upload'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
