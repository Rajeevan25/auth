import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, Send, X } from 'lucide-react';
import {
  createCommunicationTemplate,
  getCandidates,
  getCommunicationLogs,
  getCommunicationTemplates,
  sendCommunication,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentCommunicationTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();
  const [sendOpen, setSendOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);

  const [sendForm, setSendForm] = useState({
    candidateId: '',
    templateId: '',
    subject: '',
    body: '',
  });

  const [tplForm, setTplForm] = useState({
    code: '',
    name: '',
    subject: '',
    bodyTemplate: '',
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['recruitment-comm-templates'],
    queryFn: async () => (await getCommunicationTemplates()).data.templates,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['recruitment-comm-logs'],
    queryFn: async () => (await getCommunicationLogs()).data.logs,
  });

  const { data: candidates = [] } = useQuery({
    queryKey: ['recruitment-candidates-comm'],
    queryFn: async () => (await getCandidates()).data.candidates,
    enabled: canManage,
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      sendCommunication({
        candidateId: sendForm.candidateId,
        templateId: sendForm.templateId || undefined,
        channel: 'EMAIL',
        subject: sendForm.subject,
        body: sendForm.body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-comm-logs'] });
      setSendOpen(false);
    },
  });

  const tplMutation = useMutation({
    mutationFn: () =>
      createCommunicationTemplate({
        code: tplForm.code,
        name: tplForm.name,
        channel: 'EMAIL',
        subject: tplForm.subject,
        bodyTemplate: tplForm.bodyTemplate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-comm-templates'] });
      setTplOpen(false);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Candidate Communication & Email Templates
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Supports placeholders like {'{{candidate_name}}'}, {'{{job_title}}'}, and{' '}
            {'{{company_name}}'}.
          </p>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTplForm({ code: '', name: '', subject: '', bodyTemplate: '' });
                setTplOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Plus className="h-4 w-4" />
              New Template
            </button>
            <button
              type="button"
              onClick={() => {
                setSendForm({
                  candidateId: candidates[0]?.id ?? '',
                  templateId: '',
                  subject: '',
                  body: '',
                });
                setSendOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <Send className="h-4 w-4" />
              Send Email
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h4 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Templates ({templates.length})
          </h4>
          {templates.length === 0 ? (
            <p className="text-xs text-slate-500">No templates yet.</p>
          ) : (
            <div className="space-y-2">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border border-slate-100 p-3 dark:border-slate-800"
                >
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    {t.name}
                  </div>
                  <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                    {t.code}
                  </div>
                  <div className="mt-1 truncate text-xs text-slate-500">{t.subject}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h4 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Communication History
          </h4>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">No outgoing communications logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <div key={log.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-indigo-500" />
                      <span className="text-sm font-medium text-slate-900 dark:text-white">
                        {log.subject}
                      </span>
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {log.status}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    To: {log.recipient} · {new Date(log.sentAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {sendOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Send Candidate Email
              </h3>
              <button
                type="button"
                onClick={() => setSendOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Candidate *
                </label>
                <select
                  value={sendForm.candidateId}
                  onChange={(e) =>
                    setSendForm({ ...sendForm, candidateId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select candidate</option>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
              {templates.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Use Template (optional)
                  </label>
                  <select
                    value={sendForm.templateId}
                    onChange={(e) => {
                      const tpl = templates.find((t) => t.id === e.target.value);
                      setSendForm({
                        ...sendForm,
                        templateId: e.target.value,
                        subject: tpl ? tpl.subject : sendForm.subject,
                        body: tpl ? tpl.bodyTemplate : sendForm.body,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Custom message</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subject *
                </label>
                <input
                  type="text"
                  value={sendForm.subject}
                  onChange={(e) =>
                    setSendForm({ ...sendForm, subject: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Message *
                </label>
                <textarea
                  rows={5}
                  value={sendForm.body}
                  onChange={(e) => setSendForm({ ...sendForm, body: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSendOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  sendMutation.isPending ||
                  !sendForm.candidateId ||
                  !sendForm.subject.trim() ||
                  !sendForm.body.trim()
                }
                onClick={() => sendMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {sendMutation.isPending ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tplOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              Create Communication Template
            </h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Code *
                  </label>
                  <input
                    type="text"
                    value={tplForm.code}
                    onChange={(e) => setTplForm({ ...tplForm, code: e.target.value })}
                    placeholder="SCREENING_INVITE"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={tplForm.name}
                    onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                    placeholder="Screening Call Invite"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subject *
                </label>
                <input
                  type="text"
                  value={tplForm.subject}
                  onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })}
                  placeholder="Screening Invitation for {{job_title}}"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Body *
                </label>
                <textarea
                  rows={4}
                  value={tplForm.bodyTemplate}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, bodyTemplate: e.target.value })
                  }
                  placeholder="Hi {{candidate_name}}, we would love to schedule a screening call for {{job_title}}."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTplOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  tplMutation.isPending ||
                  !tplForm.code.trim() ||
                  !tplForm.name.trim() ||
                  !tplForm.subject.trim()
                }
                onClick={() => tplMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
