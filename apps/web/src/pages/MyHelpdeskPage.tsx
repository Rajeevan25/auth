import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Category {
  id: string;
  code: string;
  name: string;
  defaultPriority: string;
  isConfidential: boolean;
  subcategories: string[];
}

interface HrCase {
  id: string;
  caseNumber: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  isConfidential: boolean;
  createdAt: string;
  rating?: number | null;
  category?: { name: string } | null;
}

interface KbArticle {
  id: string;
  title: string;
  category: string;
  summary?: string | null;
  content: string;
  helpfulCount: number;
  notHelpfulCount: number;
}

export const MyHelpdeskPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'cases' | 'kb'>('cases');
  const [showNew, setShowNew] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryName, setSubcategoryName] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [replyBody, setReplyBody] = useState('');
  const [kbSearch, setKbSearch] = useState('');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['hr-helpdesk-categories'],
    queryFn: () => api.get('/hr-helpdesk/categories').then((r) => r.data.data ?? []),
  });

  const { data: cases = [] } = useQuery<HrCase[]>({
    queryKey: ['my-hr-cases'],
    queryFn: () => api.get('/hr-helpdesk/cases?scope=mine').then((r) => r.data.data ?? []),
  });

  const { data: caseDetail } = useQuery<
    HrCase & {
      messages: Array<{ id: string; senderId: string; body: string; createdAt: string }>;
    }
  >({
    queryKey: ['hr-case-detail', selectedId],
    queryFn: () => api.get(`/hr-helpdesk/cases/${selectedId}`).then((r) => r.data.data),
    enabled: Boolean(selectedId),
  });

  const deflectionQuery = showNew && subject.trim().length >= 3 ? subject.trim() : kbSearch.trim();
  const { data: articles = [] } = useQuery<KbArticle[]>({
    queryKey: ['hr-kb-articles', deflectionQuery],
    queryFn: () =>
      api
        .get('/hr-helpdesk/kb/articles', {
          params: deflectionQuery ? { search: deflectionQuery } : undefined,
        })
        .then((r) => r.data.data ?? []),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/hr-helpdesk/cases', {
        categoryId: categoryId || undefined,
        subcategoryName: subcategoryName || undefined,
        subject,
        description,
        priority,
      }),
    onSuccess: (res) => {
      setShowNew(false);
      setSubject('');
      setDescription('');
      setSelectedId(res.data.data.id);
      qc.invalidateQueries({ queryKey: ['my-hr-cases'] });
    },
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      api.post(`/hr-helpdesk/cases/${selectedId}/messages`, { body: replyBody }),
    onSuccess: () => {
      setReplyBody('');
      qc.invalidateQueries({ queryKey: ['hr-case-detail', selectedId] });
    },
  });

  const rateMutation = useMutation({
    mutationFn: (rating: number) =>
      api.post(`/hr-helpdesk/cases/${selectedId}/feedback`, { rating }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-case-detail', selectedId] });
      qc.invalidateQueries({ queryKey: ['my-hr-cases'] });
    },
  });

  const voteMutation = useMutation({
    mutationFn: ({ id, helpful }: { id: string; helpful: boolean }) =>
      api.post(`/hr-helpdesk/kb/articles/${id}/vote`, { helpful }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr-kb-articles'] }),
  });

  const selectedCategory = categories.find((c) => c.id === categoryId);

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              HR Helpdesk & Knowledge Base
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Submit HR requests, track SLA progress, or search self-service guides.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                tab === 'cases'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              My Requests ({cases.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('kb')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                tab === 'kb'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Knowledge Base
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('cases');
                setShowNew(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              New HR Request
            </button>
          </div>
        </div>

        {tab === 'cases' && showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Submit HR Request</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <select
                value={categoryId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setCategoryId(nextId);
                  setSubcategoryName('');
                  const cat = categories.find((c) => c.id === nextId);
                  if (cat) setPriority(cat.defaultPriority);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.isConfidential ? '(Confidential)' : ''}
                  </option>
                ))}
              </select>
              <select
                value={subcategoryName}
                onChange={(e) => setSubcategoryName(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="">Select Subcategory</option>
                {(selectedCategory?.subcategories ?? []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="LOW">Low Priority</option>
                <option value="NORMAL">Normal Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="CRITICAL">Critical Priority</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Subject (e.g. How to download payslip or request salary letter)"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
            />

            {subject.trim().length >= 3 && articles.length > 0 && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 space-y-1.5">
                <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Suggested Knowledge Base Articles (may answer your question immediately)
                </div>
                {articles.slice(0, 3).map((a) => (
                  <div key={a.id} className="text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">{a.title}:</span>{' '}
                    {a.summary || a.content.slice(0, 120)}
                  </div>
                ))}
              </div>
            )}

            <textarea
              rows={4}
              placeholder="Describe your request in detail..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={createMutation.isPending || !subject.trim() || !description.trim()}
                onClick={() => createMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                {createMutation.isPending ? 'Submitting...' : 'Submit Case'}
              </button>
            </div>
          </div>
        )}

        {tab === 'cases' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="space-y-2.5">
              {cases.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-xs text-slate-500">
                  No HR requests yet. Click "New HR Request" to create one.
                </div>
              ) : (
                cases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left rounded-xl border p-4 text-xs space-y-1.5 transition ${
                      selectedId === c.id
                        ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-500">
                        {c.caseNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                        {c.status}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {c.isConfidential && <Lock className="w-3.5 h-3.5 text-amber-500" />}
                      {c.subject}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.category?.name ?? 'General'} · {c.priority}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-2">
              {caseDetail ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        {caseDetail.caseNumber} · {caseDetail.priority}
                      </div>
                      <h3 className="text-base font-bold mt-0.5">{caseDetail.subject}</h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                      {caseDetail.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {caseDetail.description}
                  </p>

                  <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" /> Conversation
                    </div>
                    {caseDetail.messages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1"
                      >
                        <div className="text-[10px] text-slate-400">
                          {new Date(m.createdAt).toLocaleString()}
                        </div>
                        <div>{m.body}</div>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Write a reply to HR..."
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!replyBody.trim() || replyMutation.isPending}
                        onClick={() => replyMutation.mutate()}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" /> Send
                      </button>
                    </div>
                  </div>

                  {(caseDetail.status === 'RESOLVED' || caseDetail.status === 'CLOSED') && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between text-xs">
                      <span className="font-semibold">Rate resolution:</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => rateMutation.mutate(star)}
                            className={`p-1 ${
                              (caseDetail.rating ?? 0) >= star
                                ? 'text-amber-500'
                                : 'text-slate-300'
                            }`}
                          >
                            <Star className="w-4 h-4 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
                  Select a case from the left to view updates and reply.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'kb' && (
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Search HR Knowledge Base (leave, payslip, letters, expenses...)"
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {articles.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-xs"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-brand-600">
                    {a.category}
                  </div>
                  <h3 className="text-sm font-bold">{a.title}</h3>
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {a.content}
                  </p>
                  <div className="flex items-center gap-3 pt-2 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => voteMutation.mutate({ id: a.id, helpful: true })}
                      className="inline-flex items-center gap-1 hover:text-emerald-600"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Helpful ({a.helpfulCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => voteMutation.mutate({ id: a.id, helpful: false })}
                      className="inline-flex items-center gap-1 hover:text-rose-600"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> ({a.notHelpfulCount})
                    </button>
                  </div>
                </div>
              ))}
              {articles.length === 0 && (
                <div className="col-span-2 text-center text-xs text-slate-500 py-8">
                  No knowledge base articles found.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
