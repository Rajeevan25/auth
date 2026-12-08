import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Link2, CheckCircle2, UserPlus, Eye } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import {
  assignOnboardingBuddy,
  completeOnboardingTask,
  createOnboardingCase,
  getOnboardingOverview,
  issuePreboardingLink,
  listOnboardingCases,
  listOnboardingTemplates,
  OnboardingCaseItem,
  OnboardingTemplateItem,
} from '../lib/onboarding-api';
import { apiClient as api } from '../lib/api';

const extractApiError = (error: unknown, fallback: string): string => {
  const data = (
    error as {
      response?: {
        data?: {
          message?: string;
          details?: Array<{ field?: string; message?: string }>;
        };
      };
    }
  )?.response?.data;
  const detailText = data?.details
    ?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
    .filter(Boolean)
    .join(', ');
  return detailText || data?.message || fallback;
};

export const OnboardingManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [issuedPortalUrl, setIssuedPortalUrl] = useState('');

  const { data: overview } = useQuery<Record<string, number>>({
    queryKey: ['onboarding-overview'],
    queryFn: () => getOnboardingOverview().then((r) => r.data.data),
  });

  const { data: cases = [] } = useQuery<OnboardingCaseItem[]>({
    queryKey: ['onboarding-cases'],
    queryFn: () => listOnboardingCases().then((r) => r.data.data),
  });

  const { data: templates = [] } = useQuery<OnboardingTemplateItem[]>({
    queryKey: ['onboarding-templates'],
    queryFn: () => listOnboardingTemplates().then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createOnboardingCase({
        candidateName: candName.trim(),
        candidateEmail: candEmail.trim(),
        joiningDate,
      }),
    onSuccess: () => {
      setShowCreate(false);
      setCandName('');
      setCandEmail('');
      qc.invalidateQueries({ queryKey: ['onboarding-cases'] });
      qc.invalidateQueries({ queryKey: ['onboarding-overview'] });
    },
  });

  const linkMutation = useMutation({
    mutationFn: (caseId: string) => issuePreboardingLink(caseId),
    onSuccess: (res) => {
      setIssuedPortalUrl(res.data.data.portalUrl);
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => completeOnboardingTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['onboarding-cases'] });
      qc.invalidateQueries({ queryKey: ['onboarding-overview'] });
    },
  });

  const buddyMutation = useMutation({
    mutationFn: (p: { caseId: string; buddyId: string }) =>
      assignOnboardingBuddy(p.caseId, p.buddyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['onboarding-cases'] }),
  });

  const allTasks = cases.flatMap((c) =>
    c.tasks.map((t) => ({ ...t, caseNumber: c.caseNumber, candidateName: c.candidateName })),
  );

  const renderTasksTable = (
    rows: Array<OnboardingCaseItem['tasks'][number] & { caseNumber: string; candidateName: string }>,
  ) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Case #</th>
            <th className="px-4 py-3">Joiner</th>
            <th className="px-4 py-3">Task</th>
            <th className="px-4 py-3">Phase</th>
            <th className="px-4 py-3">Owner</th>
            <th className="px-4 py-3">Due</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((t) => (
            <tr key={t.id}>
              <td className="px-4 py-3 font-mono">{t.caseNumber}</td>
              <td className="px-4 py-3 font-semibold">{t.candidateName}</td>
              <td className="px-4 py-3">{t.title}</td>
              <td className="px-4 py-3">{t.phase}</td>
              <td className="px-4 py-3">{t.ownerRole}</td>
              <td className="px-4 py-3">{t.dueDate.slice(0, 10)}</td>
              <td className="px-4 py-3">{t.status}</td>
              <td className="px-4 py-3 text-right">
                {t.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => completeTaskMutation.mutate(t.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Complete
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <AppPageShell>
      {issuedPortalUrl && (
        <div className="mb-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs flex items-center justify-between">
          <span>
            <strong>Pre-boarding Portal Link Issued:</strong>{' '}
            <a href={issuedPortalUrl} target="_blank" rel="noreferrer" className="underline">
              {issuedPortalUrl}
            </a>
          </span>
          <button type="button" onClick={() => setIssuedPortalUrl('')} className="text-slate-500">
            Dismiss
          </button>
        </div>
      )}

      <TabbedPage
        title="Onboarding Management"
        subtitle="Pre-boarding portal, versioned onboarding plans, IT & asset provisioning, buddy assignment, and Day 30/60/90 milestones."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> New Onboarding Case
          </button>
        }
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Cases', value: overview?.totalCases ?? 0 },
                  { label: 'Joining This Week', value: overview?.joiningThisWeek ?? 0 },
                  { label: 'In Progress', value: overview?.inProgress ?? 0 },
                  { label: 'Overdue Tasks', value: overview?.overdueTasks ?? 0 },
                  { label: 'Pending Documents', value: overview?.pendingDocs ?? 0 },
                  { label: 'Pending Policies', value: overview?.pendingPolicies ?? 0 },
                  { label: 'Asset Provisioning', value: overview?.pendingAssets ?? 0 },
                  { label: 'IT Provisioning', value: overview?.pendingIt ?? 0 },
                  { label: 'Completion Rate', value: `${overview?.completionRate ?? 0}%` },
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
          {
            key: 'joiners',
            label: 'New Joiners',
            badge: cases.length,
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Case #</th>
                      <th className="px-4 py-3">Joiner</th>
                      <th className="px-4 py-3">Joining Date</th>
                      <th className="px-4 py-3">Tasks</th>
                      <th className="px-4 py-3">Pre-boarding</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cases.map((c) => {
                      const done = c.tasks.filter((t) => t.status === 'COMPLETED').length;
                      const linkedUser = c.employeeId
                        ? usersList.find((u) => u.id === c.employeeId)
                        : undefined;
                      const p = c.preboardingProfile;
                      const hasProfileSubmitted = Boolean(
                        p?.phone ||
                          p?.address ||
                          p?.emergencyContactName ||
                          p?.bankName ||
                          p?.accountNumberMasked,
                      );
                      return (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-mono font-semibold">{c.caseNumber}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold">{c.candidateName}</div>
                            <div className="text-[11px] text-slate-500">{c.candidateEmail}</div>
                          </td>
                          <td className="px-4 py-3">{c.joiningDate.slice(0, 10)}</td>
                          <td className="px-4 py-3">{done}/{c.tasks.length}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                                hasProfileSubmitted
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {hasProfileSubmitted ? 'Submitted' : 'Pending'}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {c.policyAcks.length} {c.policyAcks.length === 1 ? 'policy' : 'policies'} acked
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div>{c.status}</div>
                            {c.employeeId && (
                              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                Linked{linkedUser ? `: ${linkedUser.name}` : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => navigate(`/hr/lifecycle/onboarding/${c.id}`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <Eye className="w-3 h-3" /> View
                              </button>
                              {!c.employeeId && (
                                <button
                                  type="button"
                                  onClick={() => linkMutation.mutate(c.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 text-white text-[11px] font-semibold"
                                >
                                  <Link2 className="w-3 h-3" /> Send Portal Link
                                </button>
                              )}
                              {c.employeeId && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                  <CheckCircle2 className="w-3 h-3" /> Activated
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            key: 'preboarding',
            label: 'Pre-boarding',
            render: () => renderTasksTable(allTasks.filter((t) => t.phase === 'PRE_BOARDING')),
          },
          {
            key: 'plans',
            label: 'Onboarding Plans',
            render: () => (
              <div className="space-y-4">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2"
                  >
                    <div className="font-bold text-sm">
                      {tpl.name} ({tpl.code})
                    </div>
                    {(tpl.versions[0]?.tasks ?? []).map((t) => (
                      <div key={t.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                        <span>{t.title}</span>
                        <span className="text-slate-500">
                          {t.phase} · {t.ownerRole} · Day {t.dueOffsetDays >= 0 ? `+${t.dueOffsetDays}` : t.dueOffsetDays}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ),
          },
          { key: 'checklists', label: 'Checklists', render: () => renderTasksTable(allTasks) },
          {
            key: 'documents',
            label: 'Document Collection',
            render: () => renderTasksTable(allTasks.filter((t) => t.actionType === 'DOCUMENT_REQUEST')),
          },
          {
            key: 'provisioning',
            label: 'IT & Asset Provisioning',
            render: () =>
              renderTasksTable(
                allTasks.filter(
                  (t) => t.actionType === 'ASSET_REQUEST' || t.actionType === 'IT_REQUEST',
                ),
              ),
          },
          {
            key: 'buddy',
            label: 'Buddy Assignment',
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {cases.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold">{c.candidateName} ({c.caseNumber})</div>
                      <div className="text-slate-500">
                        Buddy: {usersList.find((u) => u.id === c.buddyId)?.name ?? 'Not assigned'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-slate-400" />
                      <select
                        value={c.buddyId ?? ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            buddyMutation.mutate({ caseId: c.id, buddyId: e.target.value });
                          }
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                      >
                        <option value="">Assign buddy...</option>
                        {usersList.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'training',
            label: 'Training & Orientation',
            render: () => renderTasksTable(allTasks.filter((t) => t.actionType === 'TRAINING')),
          },
          {
            key: 'policies',
            label: 'Policy Acknowledgments',
            render: () => renderTasksTable(allTasks.filter((t) => t.actionType === 'POLICY_ACK')),
          },
          {
            key: 'milestones',
            label: 'Day 30/60/90',
            render: () =>
              renderTasksTable(
                allTasks.filter(
                  (t) => t.phase === 'DAY_30' || t.phase === 'DAY_60' || t.phase === 'DAY_90',
                ),
              ),
          },
        ]}
      />

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">New Onboarding Case</h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  createMutation.reset();
                }}
              >
                Close
              </button>
            </div>
            {createMutation.isError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300">
                {extractApiError(createMutation.error, 'Failed to create onboarding case')}
              </div>
            )}
            <input
              type="text"
              required
              minLength={2}
              placeholder="Candidate full name"
              value={candName}
              onChange={(e) => setCandName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="email"
              required
              placeholder="Personal email"
              value={candEmail}
              onChange={(e) => setCandEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="date"
              required
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="submit"
              disabled={
                candName.trim().length < 2 ||
                !candEmail.trim() ||
                joiningDate.length < 8 ||
                createMutation.isPending
              }
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Onboarding Case'}
            </button>
          </form>
        </div>
      )}
    </AppPageShell>
  );
};
