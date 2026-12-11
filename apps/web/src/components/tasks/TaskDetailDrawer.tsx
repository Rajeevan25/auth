import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Download,
  GitBranch,
  Link2,
  MessageSquare,
  Paperclip,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { getUsers } from '../../lib/hrm-api';
import {
  addTaskComment,
  addTaskDependency,
  assignTask,
  decideTaskReview,
  deleteTaskAttachment,
  deleteTaskRecurrence,
  downloadTaskAttachment,
  generateNextTaskOccurrence,
  getTaskById,
  getTasks,
  removeTaskDependency,
  transitionTask,
  uploadTaskAttachment,
  upsertTaskRecurrence,
} from '../../lib/tasks-api';
import type { RecurrenceFrequency, TaskStatus } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';
import {
  formatShortDate,
  humanizeEnum,
  PRIORITY_STYLE,
} from '../departments/department-ui.utils';
import { TaskFormModal } from './TaskFormModal';

export const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  BACKLOG: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  READY: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  IN_PROGRESS: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  BLOCKED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  IN_REVIEW: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  CHANGES_REQUESTED: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  ON_HOLD: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  CANCELLED: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

interface TaskDetailDrawerProps {
  taskId: string;
  onClose: () => void;
  onOpenTask?: (taskId: string) => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  taskId,
  onClose,
  onOpenTask,
}) => {
  const qc = useQueryClient();
  const [transitionComment, setTransitionComment] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [showSubtaskModal, setShowSubtaskModal] = useState(false);

  const [showAssignBox, setShowAssignBox] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [reviewUserId, setReviewUserId] = useState('');

  const [depTaskId, setDepTaskId] = useState('');
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>('WEEKLY');
  const [recInterval, setRecInterval] = useState(1);

  const taskQuery = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => getTaskById(taskId).then((r) => r.data.task),
  });

  const usersQuery = useQuery({
    queryKey: ['users-active'],
    enabled: showAssignBox,
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const projectTasksQuery = useQuery({
    queryKey: ['tasks', 'dep-picker', taskQuery.data?.projectId],
    enabled: Boolean(taskQuery.data?.projectId),
    queryFn: () =>
      getTasks({ projectId: taskQuery.data!.projectId }).then((r) =>
        r.data.tasks.filter((t) => t.id !== taskId),
      ),
  });

  const invalidateAll = () => {
    setActionError(null);
    qc.invalidateQueries({ queryKey: ['task', taskId] });
    qc.invalidateQueries({ queryKey: ['tasks'] });
  };

  const transitionMutation = useMutation({
    mutationFn: (toStatus: TaskStatus) =>
      transitionTask(taskId, {
        toStatus,
        comment: transitionComment.trim() || null,
      }),
    onSuccess: () => {
      setTransitionComment('');
      invalidateAll();
    },
    onError: (err: unknown) => {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Transition failed',
      );
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (decision: 'APPROVE' | 'REWORK') =>
      decideTaskReview(taskId, {
        decision,
        comment: transitionComment.trim() || null,
      }),
    onSuccess: () => {
      setTransitionComment('');
      invalidateAll();
    },
    onError: (err: unknown) => {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Review action failed',
      );
    },
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      assignTask(taskId, {
        assigneeId: assignUserId || null,
        reviewerId: reviewUserId || null,
      }),
    onSuccess: () => {
      setShowAssignBox(false);
      invalidateAll();
    },
  });

  const commentMutation = useMutation({
    mutationFn: () => addTaskComment(taskId, { body: commentBody.trim() }),
    onSuccess: () => {
      setCommentBody('');
      invalidateAll();
    },
  });

  const depMutation = useMutation({
    mutationFn: () =>
      addTaskDependency(taskId, { dependsOnTaskId: depTaskId, type: 'BLOCKS' }),
    onSuccess: () => {
      setDepTaskId('');
      invalidateAll();
    },
    onError: (err: unknown) => {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to add dependency',
      );
    },
  });

  const removeDepMutation = useMutation({
    mutationFn: (dependsOnTaskId: string) => removeTaskDependency(taskId, dependsOnTaskId),
    onSuccess: () => invalidateAll(),
  });

  const recurrenceMutation = useMutation({
    mutationFn: () =>
      upsertTaskRecurrence(taskId, { frequency: recFreq, interval: recInterval, isActive: true }),
    onSuccess: () => invalidateAll(),
  });

  const generateOccurrenceMutation = useMutation({
    mutationFn: () => generateNextTaskOccurrence(taskId),
    onSuccess: () => invalidateAll(),
  });

  const deleteRecurrenceMutation = useMutation({
    mutationFn: () => deleteTaskRecurrence(taskId),
    onSuccess: () => invalidateAll(),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const contentBase64 = await readFileAsBase64(file);
      return uploadTaskAttachment(taskId, {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        contentBase64,
      });
    },
    onSuccess: () => invalidateAll(),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) => deleteTaskAttachment(taskId, attachmentId),
    onSuccess: () => invalidateAll(),
  });

  const handleDownload = async (attachmentId: string, fileName: string) => {
    const res = await downloadTaskAttachment(taskId, attachmentId);
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const task = taskQuery.data;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 h-full overflow-y-auto shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-2 min-w-0">
            {task?.taskCode && (
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {task.taskCode}
              </span>
            )}
            <h2 className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {task?.name ?? 'Task Details'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {taskQuery.isLoading || !task ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <div className="p-5 space-y-6 text-xs">
            {/* Badges & Meta */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`px-2.5 py-0.5 rounded-full font-semibold ${TASK_STATUS_STYLE[task.status]}`}>
                  {humanizeEnum(task.status)}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full font-semibold ${PRIORITY_STYLE[task.priority]}`}>
                  {task.priority}
                </span>
                {task.labels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className="px-2 py-0.5 rounded-full text-white font-semibold text-[10px]"
                    style={{ backgroundColor: lbl.color }}
                  >
                    {lbl.name}
                  </span>
                ))}
              </div>

              {task.description && (
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {task.description}
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Project / Team</span>
                  <span className="font-semibold">
                    {task.project.code} {task.team ? `· ${task.team.name}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Assignee</span>
                  <span className="font-semibold">{task.assignee?.name ?? 'Unassigned'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Reviewer</span>
                  <span className="font-semibold">{task.reviewer?.name ?? 'None'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Due Date</span>
                  <span className="font-semibold">{formatShortDate(task.dueDate)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Hours (Act / Est)</span>
                  <span className="font-semibold">
                    {task.actualHours}h / {task.estimatedHours ?? 0}h
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">Progress</span>
                  <span className="font-semibold">{task.progressPercent}%</span>
                </div>
              </div>

              {(task.collaborators.length > 0 || task.watchers.length > 0) && (
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                  {task.collaborators.length > 0 && (
                    <span>
                      Collaborators: {task.collaborators.map((c) => c.name).join(', ')}
                    </span>
                  )}
                  {task.watchers.length > 0 && (
                    <span>Watchers: {task.watchers.map((w) => w.name).join(', ')}</span>
                  )}
                </div>
              )}
            </div>

            {/* Workflow Transitions & Review */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">
                  Workflow & Review Actions
                </span>
                {task.permissions.canAssign && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignUserId(task.assigneeId ?? '');
                      setReviewUserId(task.reviewerId ?? '');
                      setShowAssignBox((p) => !p);
                    }}
                    className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 font-semibold hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Reassign / Reviewer
                  </button>
                )}
              </div>

              {showAssignBox && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      value={assignUserId}
                      onChange={(e) => setAssignUserId(e.target.value)}
                    >
                      <option value="">— Assignee —</option>
                      {(usersQuery.data ?? []).map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <select
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      value={reviewUserId}
                      onChange={(e) => setReviewUserId(e.target.value)}
                    >
                      <option value="">— Reviewer —</option>
                      {(usersQuery.data ?? []).map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => assignMutation.mutate()}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                  >
                    Save Assignment
                  </button>
                </div>
              )}

              <input
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                placeholder="Transition / review comment (required for Blocked, Rework, Cancelled)…"
                value={transitionComment}
                onChange={(e) => setTransitionComment(e.target.value)}
              />

              {task.status === 'IN_REVIEW' && task.permissions.canReview && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate('APPROVE')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve & Complete
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate('REWORK')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Request Rework
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {task.permissions.allowedTransitions.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={transitionMutation.isPending}
                    onClick={() => transitionMutation.mutate(st)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    → {humanizeEnum(st)}
                  </button>
                ))}
              </div>

              {actionError && <p className="text-red-500 font-semibold">{actionError}</p>}
            </div>

            {/* Subtasks */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold inline-flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-brand-600" />
                  Subtasks ({task.subtasks.length})
                </span>
                {task.permissions.canAssign && (
                  <button
                    type="button"
                    onClick={() => setShowSubtaskModal(true)}
                    className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 font-semibold hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Subtask
                  </button>
                )}
              </div>

              {task.subtasks.length === 0 ? (
                <p className="text-slate-400">No subtasks yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {task.subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      onClick={() => onOpenTask?.(sub.id)}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 hover:border-brand-400 cursor-pointer"
                    >
                      <div className="truncate">
                        <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                          {sub.taskCode}
                        </span>
                        <span className="font-semibold">{sub.name}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${TASK_STATUS_STYLE[sub.status]}`}>
                        {humanizeEnum(sub.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Dependencies */}
            <div className="space-y-2.5">
              <span className="font-bold inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-brand-600" />
                Blocked By ({task.dependencies.length})
              </span>
              {task.dependencies.map((d) => (
                <div
                  key={d.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <span>
                    {d.dependsOnTask.taskCode} — {d.dependsOnTask.name} ({humanizeEnum(d.dependsOnTask.status)})
                  </span>
                  {task.permissions.canAssign && (
                    <button
                      type="button"
                      onClick={() => removeDepMutation.mutate(d.dependsOnTaskId)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {task.permissions.canAssign && (
                <div className="flex gap-2">
                  <select
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    value={depTaskId}
                    onChange={(e) => setDepTaskId(e.target.value)}
                  >
                    <option value="">— Link blocking task —</option>
                    {(projectTasksQuery.data ?? []).map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.taskCode} — {pt.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!depTaskId || depMutation.isPending}
                    onClick={() => depMutation.mutate()}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-semibold disabled:opacity-50"
                  >
                    Link
                  </button>
                </div>
              )}
            </div>

            {/* Recurrence */}
            {task.permissions.canAssign && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold inline-flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-brand-600" />
                    Recurrence
                  </span>
                  {task.templateRecurrenceRule && (
                    <span className="text-[11px] text-emerald-600 font-semibold">
                      Every {task.templateRecurrenceRule.interval}{' '}
                      {task.templateRecurrenceRule.frequency.toLowerCase()} (
                      {task.templateRecurrenceRule.occurrencesCreated} generated)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurrenceFrequency)}
                  >
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="BIWEEKLY">Biweekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    value={recInterval}
                    onChange={(e) => setRecInterval(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    onClick={() => recurrenceMutation.mutate()}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                  >
                    Save Rule
                  </button>
                  {task.templateRecurrenceRule && (
                    <>
                      <button
                        type="button"
                        onClick={() => generateOccurrenceMutation.mutate()}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        Generate Next
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecurrenceMutation.mutate()}
                        className="px-2 py-1.5 rounded-lg text-red-600 font-semibold"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Attachments */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold inline-flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-brand-600" />
                  Attachments ({task.attachments.length})
                </span>
                <label className="cursor-pointer text-brand-600 dark:text-brand-400 font-semibold hover:underline">
                  + Upload File
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadMutation.mutate(f);
                    }}
                  />
                </label>
              </div>
              {task.attachments.map((att) => (
                <div
                  key={att.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <span className="truncate font-mono">{att.fileName}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownload(att.id, att.fileName)}
                      className="text-brand-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAttachmentMutation.mutate(att.id)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Comments */}
            <div className="space-y-2.5">
              <span className="font-bold inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-brand-600" />
                Comments ({task.comments.length})
              </span>
              <div className="space-y-2">
                {task.comments.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3 rounded-xl border ${
                      c.isReviewNote
                        ? 'border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {c.author?.name ?? 'User'}
                        {c.isReviewNote && ' (Review Note)'}
                      </span>
                      <span>{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{c.body}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  placeholder="Write a comment…"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                />
                <button
                  type="button"
                  disabled={!commentBody.trim() || commentMutation.isPending}
                  onClick={() => commentMutation.mutate()}
                  className="px-3.5 py-1.5 rounded-xl bg-brand-600 text-white font-semibold disabled:opacity-50"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>

      {showSubtaskModal && task && (
        <TaskFormModal
          defaultProjectId={task.projectId}
          defaultTeamId={task.teamId ?? undefined}
          parentTaskId={task.id}
          onClose={() => setShowSubtaskModal(false)}
        />
      )}
    </div>
  );
};
