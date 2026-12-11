import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ClipboardCheck, GitPullRequest, Plus, Users } from 'lucide-react';
import {
  confirmProjectClosure,
  convertMeetingActionItemToTask,
  createProjectChangeRequest,
  createProjectIssue,
  createProjectMeeting,
  createProjectRisk,
  decideProjectChangeRequest,
  getProjectChangeRequests,
  getProjectClosure,
  getProjectIssues,
  getProjectMeetings,
  getProjectRisks,
  upsertProjectClosure,
} from '../../lib/projects-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatShortDate } from '../departments/department-ui.utils';

interface ProjectGovernanceTabProps {
  projectId: string;
  canManage: boolean;
}

export const ProjectGovernanceTab: React.FC<ProjectGovernanceTabProps> = ({
  projectId,
  canManage,
}) => {
  const qc = useQueryClient();
  const [riskTitle, setRiskTitle] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [crTitle, setCrTitle] = useState('');
  const [crDesc, setCrDesc] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingAction, setMeetingAction] = useState('');

  const risksQuery = useQuery({
    queryKey: ['project-risks', projectId],
    queryFn: () => getProjectRisks(projectId).then((r) => r.data.risks),
  });
  const issuesQuery = useQuery({
    queryKey: ['project-issues', projectId],
    queryFn: () => getProjectIssues(projectId).then((r) => r.data.issues),
  });
  const crQuery = useQuery({
    queryKey: ['project-crs', projectId],
    queryFn: () => getProjectChangeRequests(projectId).then((r) => r.data.changeRequests),
  });
  const closureQuery = useQuery({
    queryKey: ['project-closure', projectId],
    queryFn: () => getProjectClosure(projectId).then((r) => r.data.closure),
  });
  const meetingsQuery = useQuery({
    queryKey: ['project-meetings', projectId],
    queryFn: () => getProjectMeetings(projectId).then((r) => r.data.meetings),
  });

  const addRisk = useMutation({
    mutationFn: () => createProjectRisk(projectId, { title: riskTitle }),
    onSuccess: () => {
      setRiskTitle('');
      qc.invalidateQueries({ queryKey: ['project-risks', projectId] });
    },
  });

  const addIssue = useMutation({
    mutationFn: () => createProjectIssue(projectId, { title: issueTitle }),
    onSuccess: () => {
      setIssueTitle('');
      qc.invalidateQueries({ queryKey: ['project-issues', projectId] });
    },
  });

  const addCr = useMutation({
    mutationFn: () =>
      createProjectChangeRequest(projectId, { title: crTitle, description: crDesc || crTitle }),
    onSuccess: () => {
      setCrTitle('');
      setCrDesc('');
      qc.invalidateQueries({ queryKey: ['project-crs', projectId] });
    },
  });

  const decideCr = useMutation({
    mutationFn: (vars: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      decideProjectChangeRequest(projectId, vars.id, { decision: vars.decision }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-crs', projectId] });
    },
  });

  const toggleClosureField = useMutation({
    mutationFn: (patch: Record<string, boolean>) => upsertProjectClosure(projectId, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-closure', projectId] });
    },
  });

  const confirmClosure = useMutation({
    mutationFn: () => confirmProjectClosure(projectId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-closure', projectId] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
    },
  });

  const addMeeting = useMutation({
    mutationFn: () =>
      createProjectMeeting(projectId, {
        title: meetingTitle,
        scheduledAt: new Date().toISOString(),
        actionItems: meetingAction.trim() ? [{ title: meetingAction.trim() }] : [],
      }),
    onSuccess: () => {
      setMeetingTitle('');
      setMeetingAction('');
      qc.invalidateQueries({ queryKey: ['project-meetings', projectId] });
    },
  });

  const convertItem = useMutation({
    mutationFn: (vars: { meetingId: string; itemId: string }) =>
      convertMeetingActionItemToTask(projectId, vars.meetingId, vars.itemId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-meetings', projectId] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  if (risksQuery.isLoading || issuesQuery.isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-14 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const closure = closureQuery.data;
  const allChecked = Boolean(
    closure?.deliverablesConfirmed &&
      closure?.criticalTasksApproved &&
      closure?.issuesResolved &&
      closure?.docsArchived &&
      closure?.budgetReconciled,
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Risks & Issues */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-bold">Risks &amp; Issues Register</h3>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <input
              value={riskTitle}
              onChange={(e) => setRiskTitle(e.target.value)}
              placeholder="Add project risk…"
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              disabled={!riskTitle.trim() || addRisk.isPending}
              onClick={() => addRisk.mutate()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Risk
            </button>
          </div>
        )}

        <div className="space-y-1.5 text-xs">
          {(risksQuery.data ?? []).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60"
            >
              <span>
                <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.riskCode}</span>
                <span className="font-semibold">{r.title}</span>
              </span>
              <span className="text-[11px] font-bold text-amber-600">Score {r.riskScore}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder="Report project issue…"
            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          <button
            type="button"
            disabled={!issueTitle.trim() || addIssue.isPending}
            onClick={() => addIssue.mutate()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Issue
          </button>
        </div>

        <div className="space-y-1.5 text-xs">
          {(issuesQuery.data ?? []).map((i) => (
            <div
              key={i.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-red-50/60 dark:bg-red-950/20"
            >
              <span>
                <span className="font-mono text-[11px] text-slate-400 mr-1.5">{i.issueCode}</span>
                <span className="font-semibold">{i.title}</span>
              </span>
              <span className="text-[11px] font-bold">{i.severity}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Change Requests */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <GitPullRequest className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-bold">Change Requests &amp; Baselines</h3>
        </div>

        <div className="space-y-2">
          <input
            value={crTitle}
            onChange={(e) => setCrTitle(e.target.value)}
            placeholder="Change request title…"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          <div className="flex gap-2">
            <input
              value={crDesc}
              onChange={(e) => setCrDesc(e.target.value)}
              placeholder="Scope / timeline / budget impact…"
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              disabled={!crTitle.trim() || addCr.isPending}
              onClick={() => addCr.mutate()}
              className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              Submit CR
            </button>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {(crQuery.data ?? []).map((cr) => (
            <div
              key={cr.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                    {cr.changeCode}
                  </span>
                  {cr.title}
                </span>
                <span className="text-[11px] font-bold">{cr.status}</span>
              </div>
              {canManage && cr.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => decideCr.mutate({ id: cr.id, decision: 'APPROVED' })}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    Approve &amp; Baseline
                  </button>
                  <button
                    type="button"
                    onClick={() => decideCr.mutate({ id: cr.id, decision: 'REJECTED' })}
                    className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Meetings & Action Items */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-bold">Meetings &amp; Action Items</h3>
        </div>

        {canManage && (
          <div className="space-y-2">
            <input
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              placeholder="Meeting title…"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <div className="flex gap-2">
              <input
                value={meetingAction}
                onChange={(e) => setMeetingAction(e.target.value)}
                placeholder="Optional action item…"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                disabled={!meetingTitle.trim() || addMeeting.isPending}
                onClick={() => addMeeting.mutate()}
                className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                Log Meeting
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2 text-xs">
          {(meetingsQuery.data ?? []).map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">{m.title}</span>
                <span className="text-[11px] text-slate-400">{formatShortDate(m.scheduledAt)}</span>
              </div>
              {m.actionItems.map((ai) => (
                <div key={ai.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span>{ai.title}</span>
                  {ai.task ? (
                    <span className="font-mono text-emerald-600">{ai.task.taskCode}</span>
                  ) : (
                    canManage && (
                      <button
                        type="button"
                        onClick={() => convertItem.mutate({ meetingId: m.id, itemId: ai.id })}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold hover:bg-brand-50"
                      >
                        Convert to Task
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Closure Checklist */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold">Project Closure Checklist</h3>
        </div>

        <div className="space-y-2 text-xs">
          {(
            [
              { key: 'deliverablesConfirmed', label: 'All deliverables confirmed' },
              { key: 'criticalTasksApproved', label: 'All critical tasks approved' },
              { key: 'issuesResolved', label: 'Outstanding issues resolved or transferred' },
              { key: 'docsArchived', label: 'Project documentation archived' },
              { key: 'budgetReconciled', label: 'Project budget reconciled' },
            ] as const
          ).map((item) => {
            const checked = Boolean(closure?.[item.key]);
            return (
              <label
                key={item.key}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={!canManage || Boolean(closure?.confirmedAt)}
                  checked={checked}
                  onChange={(e) =>
                    toggleClosureField.mutate({ [item.key]: e.target.checked })
                  }
                />
                <span>{item.label}</span>
              </label>
            );
          })}
        </div>

        {closure?.confirmedAt ? (
          <div className="flex items-center gap-2 text-xs text-emerald-600 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Closure confirmed on {formatShortDate(closure.confirmedAt)}
          </div>
        ) : (
          canManage && (
            <button
              type="button"
              disabled={!allChecked || confirmClosure.isPending}
              onClick={() => confirmClosure.mutate()}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              Confirm Formal Project Closure
            </button>
          )
        )}
      </div>
    </div>
  );
};
