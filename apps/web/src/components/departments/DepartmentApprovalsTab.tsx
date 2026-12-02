import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, ShieldCheck, X } from 'lucide-react';
import {
  createDepartmentRequest,
  decideDepartmentProjectApproval,
  decideDepartmentRequest,
  getDepartmentProjects,
  getDepartmentRequests,
} from '../../lib/departments-api';
import type { DepartmentRequestType } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import {
  formatMoney,
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
  REQUEST_STATUS_STYLE,
} from './department-ui.utils';

interface DepartmentApprovalsTabProps {
  departmentId: string;
  budgetCurrency: string;
  isDeptHeadOrAdmin: boolean;
  currentUserId?: string;
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500';

export const DepartmentApprovalsTab: React.FC<DepartmentApprovalsTabProps> = ({
  departmentId,
  budgetCurrency,
  isDeptHeadOrAdmin,
  currentUserId,
}) => {
  const qc = useQueryClient();
  const [showNewRequest, setShowNewRequest] = useState(false);
  const [reqType, setReqType] = useState<DepartmentRequestType>('BUDGET_CHANGE');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDescription, setReqDescription] = useState('');
  const [reqProjectId, setReqProjectId] = useState('');
  const [reqAmount, setReqAmount] = useState('');

  const [rejectModal, setRejectModal] = useState<{
    kind: 'PROJECT' | 'REQUEST';
    id: string;
    label: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const requestsQuery = useQuery({
    queryKey: ['department-requests', departmentId],
    queryFn: () => getDepartmentRequests(departmentId).then((r) => r.data),
  });

  const projectsQuery = useQuery({
    queryKey: ['department-projects', departmentId],
    queryFn: () => getDepartmentProjects(departmentId).then((r) => r.data),
    enabled: showNewRequest,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['department-requests', departmentId] });
    qc.invalidateQueries({ queryKey: ['department-projects', departmentId] });
    qc.invalidateQueries({ queryKey: ['department-performance', departmentId] });
    qc.invalidateQueries({ queryKey: ['department-report', departmentId] });
  };

  const createRequestMutation = useMutation({
    mutationFn: () =>
      createDepartmentRequest(departmentId, {
        type: reqType,
        title: reqTitle.trim(),
        description: reqDescription.trim() || null,
        projectId: reqProjectId || null,
        requestedAmount: reqAmount.trim() ? Number(reqAmount.trim()) : null,
      }),
    onSuccess: () => {
      invalidateAll();
      setShowNewRequest(false);
      setReqTitle('');
      setReqDescription('');
      setReqProjectId('');
      setReqAmount('');
    },
  });

  const decideProjectMutation = useMutation({
    mutationFn: (params: { projectId: string; decision: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      decideDepartmentProjectApproval(departmentId, params.projectId, {
        decision: params.decision,
        reason: params.reason,
      }),
    onSuccess: () => {
      invalidateAll();
      setRejectModal(null);
      setRejectReason('');
    },
  });

  const decideRequestMutation = useMutation({
    mutationFn: (params: {
      requestId: string;
      decision: 'APPROVED' | 'REJECTED';
      reviewComment?: string;
    }) =>
      decideDepartmentRequest(params.requestId, {
        decision: params.decision,
        reviewComment: params.reviewComment,
      }),
    onSuccess: () => {
      invalidateAll();
      setRejectModal(null);
      setRejectReason('');
    },
  });

  if (requestsQuery.isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const pendingProjects = requestsQuery.data?.pendingProjectApprovals ?? [];
  const requests = requestsQuery.data?.requests ?? [];

  return (
    <div className="space-y-6">
      {/* Pending Project Approvals */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Projects Pending Approval ({pendingProjects.length})
          </h2>
        </div>

        {pendingProjects.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No projects awaiting department approval.</p>
        ) : (
          <div className="space-y-3">
            {pendingProjects.map((p) => {
              const canDecideProject = isDeptHeadOrAdmin || p.sponsor?.id === currentUserId;
              return (
                <div
                  key={p.id}
                  className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        {p.code}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {p.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLE[p.priority]}`}
                      >
                        {p.priority}
                      </span>
                    </div>
                    {p.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">{p.description}</p>
                    )}
                    <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500">
                      <span>PM: {p.projectManager?.name ?? 'Unassigned'}</span>
                      <span>Sponsor: {p.sponsor?.name ?? '—'}</span>
                      <span>Budget: {formatMoney(p.budget, budgetCurrency)}</span>
                      <span>Target: {formatShortDate(p.targetDate)}</span>
                    </div>
                  </div>

                  {canDecideProject && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={decideProjectMutation.isPending}
                        onClick={() =>
                          decideProjectMutation.mutate({ projectId: p.id, decision: 'APPROVED' })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRejectModal({ kind: 'PROJECT', id: p.id, label: `${p.code} — ${p.name}` })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department-Level Requests */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Department Requests ({requests.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowNewRequest(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Request
          </button>
        </div>

        {requests.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No department-level requests submitted yet.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {r.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {humanizeEnum(r.type)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${REQUEST_STATUS_STYLE[r.status]}`}
                    >
                      {humanizeEnum(r.status)}
                    </span>
                  </div>
                  {r.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{r.description}</p>
                  )}
                  <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500">
                    <span>Requested by: {r.requestedBy?.name ?? 'Unknown'}</span>
                    {r.project && (
                      <span>
                        Project: {r.project.code} ({r.project.name})
                      </span>
                    )}
                    {r.requestedAmount !== null && r.requestedAmount !== undefined && (
                      <span>Amount: {formatMoney(r.requestedAmount, budgetCurrency)}</span>
                    )}
                    <span>Submitted: {formatShortDate(r.createdAt)}</span>
                  </div>
                  {r.reviewComment && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                      Review note ({r.reviewer?.name ?? 'Reviewer'}): {r.reviewComment}
                    </div>
                  )}
                </div>

                {isDeptHeadOrAdmin && r.status === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={decideRequestMutation.isPending}
                      onClick={() =>
                        decideRequestMutation.mutate({ requestId: r.id, decision: 'APPROVED' })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRejectModal({ kind: 'REQUEST', id: r.id, label: r.title })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Request Modal */}
      {showNewRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowNewRequest(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Submit Department Request
              </h3>
              <button
                type="button"
                onClick={() => setShowNewRequest(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createRequestMutation.mutate();
              }}
              className="space-y-3"
            >
              {createRequestMutation.isError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-600">
                  {(createRequestMutation.error as { response?: { data?: { message?: string } } })
                    ?.response?.data?.message ?? 'Failed to submit request'}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Request Type
                </label>
                <select
                  className={inputClass}
                  value={reqType}
                  onChange={(e) => setReqType(e.target.value as DepartmentRequestType)}
                >
                  <option value="BUDGET_CHANGE">Budget Change</option>
                  <option value="RESOURCE_ALLOCATION">Resource Allocation</option>
                  <option value="CROSS_DEPT_SUPPORT">Cross-Dept Support</option>
                  <option value="PROJECT_APPROVAL">Project Approval</option>
                  <option value="GENERAL">General</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Title *
                </label>
                <input
                  required
                  minLength={3}
                  className={inputClass}
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  placeholder="e.g. Request additional QA environment budget"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Project (optional)
                  </label>
                  <select
                    className={inputClass}
                    value={reqProjectId}
                    onChange={(e) => setReqProjectId(e.target.value)}
                  >
                    <option value="">— None —</option>
                    {(projectsQuery.data?.projects ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Amount ({budgetCurrency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={inputClass}
                    value={reqAmount}
                    onChange={(e) => setReqAmount(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  className={inputClass}
                  value={reqDescription}
                  onChange={(e) => setReqDescription(e.target.value)}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={createRequestMutation.isPending}
                  className="flex-1 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition disabled:opacity-60"
                >
                  {createRequestMutation.isPending ? 'Submitting…' : 'Submit Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewRequest(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setRejectModal(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Reject {rejectModal.kind === 'PROJECT' ? 'Project' : 'Request'} — {rejectModal.label}
            </h3>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reason / Review Comment *
              </label>
              <textarea
                rows={3}
                className={inputClass}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Provide a clear reason for rejection…"
              />
            </div>
            {(decideProjectMutation.isError || decideRequestMutation.isError) && (
              <p className="text-xs text-red-500">
                {((decideProjectMutation.error || decideRequestMutation.error) as {
                  response?: { data?: { message?: string } };
                })?.response?.data?.message ?? 'Failed to reject'}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                disabled={
                  !rejectReason.trim() ||
                  decideProjectMutation.isPending ||
                  decideRequestMutation.isPending
                }
                onClick={() => {
                  if (rejectModal.kind === 'PROJECT') {
                    decideProjectMutation.mutate({
                      projectId: rejectModal.id,
                      decision: 'REJECTED',
                      reason: rejectReason.trim(),
                    });
                  } else {
                    decideRequestMutation.mutate({
                      requestId: rejectModal.id,
                      decision: 'REJECTED',
                      reviewComment: rejectReason.trim(),
                    });
                  }
                }}
                className="flex-1 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                Confirm Rejection
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectModal(null);
                  setRejectReason('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
