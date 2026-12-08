import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, RotateCcw, Clock } from 'lucide-react';
import { actOnApprovalTask, getApprovalInstance } from '../../lib/platform-api';
import { useAuth } from '../../hooks/useAuth';

interface ApprovalPanelProps {
  instanceId: string;
  onUpdated?: () => void;
}

export const ApprovalPanel: React.FC<ApprovalPanelProps> = ({ instanceId, onUpdated }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [comment, setComment] = useState('');

  const { data: instance, isLoading } = useQuery({
    queryKey: ['approval-instance', instanceId],
    queryFn: () => getApprovalInstance(instanceId).then((r) => r.data.data),
    enabled: Boolean(instanceId),
  });

  const actMutation = useMutation({
    mutationFn: (payload: { taskId: string; action: 'APPROVED' | 'REJECTED' | 'RETURNED' }) =>
      actOnApprovalTask(payload.taskId, { action: payload.action, comment: comment || undefined }),
    onSuccess: () => {
      setComment('');
      qc.invalidateQueries({ queryKey: ['approval-instance', instanceId] });
      qc.invalidateQueries({ queryKey: ['approval-inbox'] });
      onUpdated?.();
    },
  });

  if (isLoading) {
    return <div className="text-xs text-slate-500 py-3">Loading approval timeline...</div>;
  }
  if (!instance) return null;

  const myPendingTask = instance.tasks.find(
    (t) => t.status === 'PENDING' && t.assigneeId === user?.id,
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            Approval Timeline
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Process: {instance.processKey} · Status: {instance.status}
          </p>
        </div>
      </div>

      <ol className="space-y-2">
        {instance.tasks.map((task) => (
          <li
            key={task.id}
            className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2">
              {task.status === 'APPROVED' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : task.status === 'REJECTED' ? (
                <XCircle className="w-4 h-4 text-red-500 shrink-0" />
              ) : (
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Level {task.levelOrder} · {task.status}
                </div>
                {task.comment && (
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">{task.comment}</div>
                )}
              </div>
            </div>
            {task.actedAt && (
              <span className="text-[11px] text-slate-400">
                {new Date(task.actedAt).toLocaleDateString()}
              </span>
            )}
          </li>
        ))}
      </ol>

      {myPendingTask && (
        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Comment (required for reject/return)..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={actMutation.isPending}
              onClick={() => actMutation.mutate({ taskId: myPendingTask.id, action: 'APPROVED' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </button>
            <button
              type="button"
              disabled={actMutation.isPending || !comment.trim()}
              onClick={() => actMutation.mutate({ taskId: myPendingTask.id, action: 'RETURNED' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Return
            </button>
            <button
              type="button"
              disabled={actMutation.isPending || !comment.trim()}
              onClick={() => actMutation.mutate({ taskId: myPendingTask.id, action: 'REJECTED' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" /> Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
