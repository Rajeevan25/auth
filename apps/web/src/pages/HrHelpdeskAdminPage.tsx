import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Lock, Plus, Send, ShieldAlert } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Overview {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  slaBreached: number;
  avgRating: number | null;
}

interface HrCase {
  id: string;
  caseNumber: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  isConfidential: boolean;
  slaBreached: boolean;
  createdAt: string;
  category?: { name: string } | null;
}

export const HrHelpdeskAdminPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'cases' | 'kb'>('cases');
  const [scope, setScope] = useState<'all' | 'unassigned' | 'assigned_to_me'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState('Payroll');
  const [kbContent, setKbContent] = useState('');

  const { data: overview } = useQuery<Overview>({
    queryKey: ['hr-helpdesk-overview'],
    queryFn: () => api.get('/hr-helpdesk/overview').then((r) => r.data.data),
  });

  const { data: cases = [] } = useQuery<HrCase[]>({
    queryKey: ['hr-helpdesk-cases', scope],
    queryFn: () =>
      api.get('/hr-helpdesk/cases', { params: { scope } }).then((r) => r.data.data ?? []),
  });

  const { data: caseDetail } = useQuery<
    HrCase & {
      messages: Array<{
        id: string;
        body: string;
        isInternalNote: boolean;
        createdAt: string;
      }>;
    }
  >({
    queryKey: ['hr-case-detail', selectedId],
    queryFn: () => api.get(`/hr-helpdesk/cases/${selectedId}`).then((r) => r.data.data),
    enabled: Boolean(selectedId),
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) =>
      api.patch(`/hr-helpdesk/cases/${selectedId}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-case-detail', selectedId] });
      qc.invalidateQueries({ queryKey: ['hr-helpdesk-cases'] });
      qc.invalidateQueries({ queryKey: ['hr-helpdesk-overview'] });
    },
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      api.post(`/hr-helpdesk/cases/${selectedId}/messages`, {
        body: replyBody,
        isInternalNote,
      }),
    onSuccess: () => {
      setReplyBody('');
      qc.invalidateQueries({ queryKey: ['hr-case-detail', selectedId] });
    },
  });

  const createKbMutation = useMutation({
    mutationFn: () =>
      api.post('/hr-helpdesk/kb/articles', {
        title: kbTitle,
        category: kbCategory,
        content: kbContent,
      }),
    onSuccess: () => {
      setKbTitle('');
      setKbContent('');
      qc.invalidateQueries({ queryKey: ['hr-kb-articles'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              HR Service Desk
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage employee HR cases, SLA targets, confidential ethical-wall queues, and KB articles.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                tab === 'cases'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Case Queue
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
              Publish KB Article
            </button>
          </div>
        </div>

        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Open', value: overview.open },
              { label: 'In Progress', value: overview.inProgress },
              { label: 'Resolved', value: overview.resolved },
              { label: 'SLA Breached', value: overview.slaBreached, warn: overview.slaBreached > 0 },
              { label: 'Avg CSAT', value: overview.avgRating ? `${overview.avgRating}/5` : '—' },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                <div className="text-[11px] text-slate-500">{k.label}</div>
                <div
                  className={`text-xl font-bold mt-1 ${
                    k.warn ? 'text-rose-600' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {k.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'cases' ? (
          <div className="space-y-4">
            <div className="flex gap-2 text-xs">
              {(
                [
                  { id: 'all', label: 'All Visible' },
                  { id: 'unassigned', label: 'Unassigned' },
                  { id: 'assigned_to_me', label: 'Assigned to Me' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScope(s.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold ${
                    scope === s.id
                      ? 'bg-brand-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="space-y-2.5">
                {cases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left rounded-xl border p-4 text-xs space-y-1.5 ${
                      selectedId === c.id
                        ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-500">
                        {c.caseNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                        {c.status}
                      </span>
                    </div>
                    <div className="font-bold flex items-center gap-1.5">
                      {c.isConfidential && <Lock className="w-3.5 h-3.5 text-amber-500" />}
                      {c.slaBreached && <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />}
                      {c.subject}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.category?.name ?? 'General'} · {c.priority}
                    </div>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-2">
                {caseDetail ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div>
                        <div className="text-xs font-mono text-slate-500">
                          {caseDetail.caseNumber} · {caseDetail.priority}
                        </div>
                        <h3 className="text-base font-bold">{caseDetail.subject}</h3>
                      </div>
                      <select
                        value={caseDetail.status}
                        onChange={(e) => statusMutation.mutate(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs font-semibold"
                      >
                        {[
                          'OPEN',
                          'TRIAGED',
                          'ASSIGNED',
                          'IN_PROGRESS',
                          'WAITING_FOR_EMPLOYEE',
                          'WAITING_FOR_DEPARTMENT',
                          'ESCALATED',
                          'RESOLVED',
                          'CLOSED',
                        ].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      {caseDetail.description}
                    </p>

                    <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {caseDetail.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg p-3 text-xs space-y-1 ${
                            m.isInternalNote
                              ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800'
                              : 'bg-slate-50 dark:bg-slate-800/60'
                          }`}
                        >
                          <div className="text-[10px] text-slate-400 flex items-center justify-between">
                            <span>{new Date(m.createdAt).toLocaleString()}</span>
                            {m.isInternalNote && (
                              <span className="font-bold text-amber-700">INTERNAL NOTE</span>
                            )}
                          </div>
                          <div>{m.body}</div>
                        </div>
                      ))}

                      <div className="space-y-2 pt-2">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={isInternalNote}
                            onChange={(e) => setIsInternalNote(e.target.checked)}
                          />
                          Post as internal HR note (hidden from employee)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder={
                              isInternalNote ? 'Add internal HR note...' : 'Reply to employee...'
                            }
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
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
                    Select a case to triage, reply, or update status.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs max-w-2xl">
            <div className="font-bold text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand-500" /> Publish Knowledge Base Article
            </div>
            <input
              type="text"
              placeholder="Article title (e.g. How to Download Monthly Payslips)"
              value={kbTitle}
              onChange={(e) => setKbTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <input
              type="text"
              placeholder="Category (e.g. Payroll, Leave, Benefits)"
              value={kbCategory}
              onChange={(e) => setKbCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <textarea
              rows={5}
              placeholder="Step-by-step instructions for employees..."
              value={kbContent}
              onChange={(e) => setKbContent(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <button
              type="button"
              disabled={!kbTitle.trim() || !kbContent.trim() || createKbMutation.isPending}
              onClick={() => createKbMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Publish Article
            </button>
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
