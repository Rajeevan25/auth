import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, RotateCcw, Inbox } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { actOnApprovalTask, ApprovalTaskItem, getApprovalInbox } from '../lib/platform-api';

export const MyApprovalsPage: React.FC = () => {
  const qc = useQueryClient();
  const [comments, setComments] = useState<Record<string, string>>({});

  const { data: tasks = [], isLoading } = useQuery<ApprovalTaskItem[]>({
    queryKey: ['approval-inbox'],
    queryFn: () => getApprovalInbox().then((r) => r.data.data),
  });

  const actMutation = useMutation({
    mutationFn: (payload: {
      taskId: string;
      action: 'APPROVED' | 'REJECTED' | 'RETURNED';
      comment?: string;
    }) => actOnApprovalTask(payload.taskId, { action: payload.action, comment: payload.comment }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['approval-inbox'] }),
  });

  return (
    <AppPageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Approvals
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Pending lifecycle, offboarding, asset, and loan approvals assigned to you.
          </p>
        </div>

        {isLoading ? (
          <div className="text-sm text-slate-500">Loading inbox...</div>
        ) : tasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <Inbox className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              All caught up
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              You have no pending approval tasks.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => {
              const title =
                (task.instance.contextJson?.title as string) ||
                `${task.instance.processKey} (${task.instance.subjectType})`;
              const comment = comments[task.id] ?? '';
              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Level {task.levelOrder} · Submitted{' '}
                        {new Date(task.instance.createdAt).toLocaleDateString()}
                        {task.dueAt ? ` · Due ${new Date(task.dueAt).toLocaleString()}` : ''}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {task.status}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={comment}
                      onChange={(e) =>
                        setComments((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Optional note (required for reject/return)..."
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actMutation.isPending}
                        onClick={() =>
                          actMutation.mutate({
                            taskId: task.id,
                            action: 'APPROVED',
                            comment: comment || undefined,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={actMutation.isPending || !comment.trim()}
                        onClick={() =>
                          actMutation.mutate({
                            taskId: task.id,
                            action: 'RETURNED',
                            comment,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Return
                      </button>
                      <button
                        type="button"
                        disabled={actMutation.isPending || !comment.trim()}
                        onClick={() =>
                          actMutation.mutate({
                            taskId: task.id,
                            action: 'REJECTED',
                            comment,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
