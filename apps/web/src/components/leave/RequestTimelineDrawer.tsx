import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Edit3,
  History,
  RotateCcw,
  SkipForward,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  getLeaveRequestDetail,
  updateAndResubmitLeaveRequest,
  withdrawLeaveRequest,
} from '../../lib/leave-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatDateTime, STATUS_BADGE } from './leave-ui.utils';

interface Props {
  requestId: string | null;
  onClose: () => void;
}

export const RequestTimelineDrawer: React.FC<Props> = ({ requestId, onClose }) => {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editReason, setEditReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['leave-request-detail', requestId],
    queryFn: () => getLeaveRequestDetail(requestId!).then((r) => r.data),
    enabled: Boolean(requestId),
    refetchInterval: 30_000,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['leave-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
    queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    queryClient.invalidateQueries({ queryKey: ['leave-calendar'] });
    queryClient.invalidateQueries({ queryKey: ['leave-request-detail', requestId] });
  };

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawLeaveRequest(requestId!),
    onSuccess: () => {
      setActionError(null);
      invalidateAll();
    },
    onError: (err: any) => {
      setActionError(err?.response?.data?.message || 'Failed to withdraw request');
    },
  });

  const resubmitMutation = useMutation({
    mutationFn: () =>
      updateAndResubmitLeaveRequest(requestId!, {
        startDate: editStart,
        endDate: editEnd,
        reason: editReason,
      }),
    onSuccess: () => {
      setIsEditing(false);
      setActionError(null);
      invalidateAll();
    },
    onError: (err: any) => {
      setActionError(err?.response?.data?.message || 'Failed to resubmit request');
    },
  });

  if (!requestId) return null;

  const startEdit = () => {
    if (!data) return;
    setEditStart(data.request.startDate);
    setEditEnd(data.request.endDate);
    setEditReason(data.request.reason);
    setIsEditing(true);
  };

  const renderStageIcon = (status: string) => {
    if (status === 'COMPLETED' || status === 'APPROVED') {
      return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
    }
    if (status === 'REJECTED') {
      return <XCircle className="w-5 h-5 text-red-500" />;
    }
    if (status === 'RETURNED') {
      return <RotateCcw className="w-5 h-5 text-orange-500" />;
    }
    if (status === 'SKIPPED') {
      return <SkipForward className="w-5 h-5 text-slate-400" />;
    }
    if (status === 'PENDING') {
      return <Clock className="w-5 h-5 text-amber-500 animate-pulse" />;
    }
    return <Clock className="w-5 h-5 text-slate-300 dark:text-slate-600" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {data ? `Request ${data.request.requestNumber}` : 'Leave Request Details'}
            </h2>
            {data && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Current stage: <span className="font-semibold">{data.request.currentStage.replace(/_/g, ' ')}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading || !data ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner />
            </div>
          ) : (
            <>
              {actionError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                  {actionError}
                </div>
              )}

              {/* Summary Header Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: data.request.leaveType.color }}
                    />
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      {data.request.leaveType.name}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      ({data.request.totalDays} day{data.request.totalDays === 1 ? '' : 's'})
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      STATUS_BADGE[data.request.status].className
                    }`}
                  >
                    {STATUS_BADGE[data.request.status].label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Dates</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {data.request.startDate} → {data.request.endDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Duration</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {data.request.durationType.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500 block">Reason</span>
                    <p className="text-slate-800 dark:text-slate-200 mt-0.5">
                      {data.request.reason}
                    </p>
                  </div>
                  {data.request.handoverEmployee && (
                    <div>
                      <span className="text-slate-500 block">Handover To</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {data.request.handoverEmployee.name}
                      </span>
                    </div>
                  )}
                  {data.request.contactDuringLeave && (
                    <div>
                      <span className="text-slate-500 block">Contact During Leave</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {data.request.contactDuringLeave}
                      </span>
                    </div>
                  )}
                </div>

                {/* Expected Next Action */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-slate-500">Expected next action: </span>
                  <span className="font-semibold text-brand-600 dark:text-brand-400">
                    {data.timeline.expectedNextAction}
                  </span>
                </div>
              </div>

              {/* Rejection Highlight */}
              {data.timeline.rejectedBy && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs space-y-1">
                  <p className="font-bold text-red-700 dark:text-red-300">
                    Rejected by {data.timeline.rejectedBy.name} on{' '}
                    {formatDateTime(data.timeline.rejectedBy.actedAt)}
                  </p>
                  {data.timeline.rejectedBy.reason && (
                    <p className="text-red-600 dark:text-red-200">
                      Reason: {data.timeline.rejectedBy.reason}
                    </p>
                  )}
                </div>
              )}

              {/* Approved By Summary */}
              {data.timeline.approvedBy.length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/15 border border-emerald-200 dark:border-emerald-800/50 text-xs space-y-1">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" /> Approved By
                  </p>
                  {data.timeline.approvedBy.map((a) => (
                    <p key={a.stage} className="text-emerald-800 dark:text-emerald-200">
                      • {a.name} ({a.stage.replace(/_/g, ' ')}) — {formatDateTime(a.actedAt)}
                    </p>
                  ))}
                </div>
              )}

              {/* Inline Edit & Resubmit Form */}
              {isEditing && (
                <div className="p-4 rounded-2xl border border-orange-300 dark:border-orange-700 bg-orange-50/50 dark:bg-orange-900/10 space-y-3">
                  <h3 className="text-xs font-bold text-orange-800 dark:text-orange-300">
                    Edit & Resubmit Request
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={editStart}
                        onChange={(e) => setEditStart(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={editEnd}
                        onChange={(e) => setEditEnd(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1">
                      Reason
                    </label>
                    <textarea
                      rows={2}
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={resubmitMutation.isPending}
                      onClick={() => resubmitMutation.mutate()}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {resubmitMutation.isPending ? 'Saving...' : 'Save & Resubmit'}
                    </button>
                  </div>
                </div>
              )}

              {/* 5-Stage Approval Timeline */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Approval Timeline
                </h3>
                <div className="space-y-4">
                  {data.timeline.stages.map((st, idx) => (
                    <div key={st.stage} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="mt-0.5">{renderStageIcon(st.status)}</div>
                        {idx < data.timeline.stages.length - 1 && (
                          <div className="w-px flex-1 bg-slate-200 dark:bg-slate-700 my-1" />
                        )}
                      </div>
                      <div className="flex-1 pb-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {idx + 1}. {st.title}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {st.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {st.description}
                        </p>
                        {(st.actorName || st.actedAt) && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {st.actorName ? `Actor: ${st.actorName}` : ''}{' '}
                            {st.actedAt ? `• ${formatDateTime(st.actedAt)}` : ''}
                          </p>
                        )}
                        {st.comment && (
                          <p className="mt-1 text-xs italic text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                            "{st.comment}"
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Revision / Change History */}
              {data.request.revisions.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Request Changes History
                  </h3>
                  <div className="space-y-2">
                    {data.request.revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex justify-between text-slate-500">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {rev.changedBy.name}
                          </span>
                          <span>{formatDateTime(rev.createdAt)}</span>
                        </div>
                        {rev.note && <p className="text-slate-600 dark:text-slate-400">{rev.note}</p>}
                        {Object.entries(rev.changesJson || {}).map(([field, diff]) => (
                          <p key={field} className="text-slate-700 dark:text-slate-300">
                            <span className="font-semibold">{field}:</span>{' '}
                            <span className="line-through text-slate-400">
                              {String(diff.from)}
                            </span>{' '}
                            → <span className="font-medium">{String(diff.to)}</span>
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        {data && (data.canEdit || data.canWithdraw) && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            {data.canEdit && !isEditing && (
              <button
                type="button"
                onClick={startEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-orange-500 text-white hover:bg-orange-600"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit & Resubmit
              </button>
            )}
            {data.canWithdraw && (
              <button
                type="button"
                disabled={withdrawMutation.isPending}
                onClick={() => withdrawMutation.mutate()}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20 disabled:opacity-50"
              >
                {withdrawMutation.isPending ? 'Processing...' : 'Withdraw / Cancel'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
