import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, PlusCircle } from 'lucide-react';
import { createTimeEntry, getMyProjects } from '../../lib/timesheet-api';

function computePreviewMinutes(startTime: string, endTime: string, breakMinutes: number): number | null {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
  const net = end - start - Math.max(0, breakMinutes);
  return net > 0 ? net : null;
}

function formatMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

interface TimeEntryTabProps {
  initialDate?: string;
  onCreated?: (workDate: string) => void;
}

export const TimeEntryTab: React.FC<TimeEntryTabProps> = ({ initialDate, onCreated }) => {
  const queryClient = useQueryClient();
  const projectsQuery = useQuery({
    queryKey: ['timesheet-projects'],
    queryFn: () => getMyProjects().then((r) => r.data.projects),
  });

  const projects = projectsQuery.data ?? [];
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [workDate, setWorkDate] = useState(
    initialDate || new Date().toISOString().slice(0, 10),
  );
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [isBillable, setIsBillable] = useState(true);
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDate) setWorkDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    if (projects.length > 0 && !projectId) {
      const first = projects[0];
      setProjectId(first.id);
      setIsBillable(first.isBillableDefault);
      if (first.tasks.length > 0) {
        setTaskId(first.tasks[0].id);
        setIsBillable(first.tasks[0].isBillable);
      }
    }
  }, [projects, projectId]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projects, projectId],
  );
  const availableTasks = selectedProject?.tasks ?? [];

  const handleProjectChange = (nextProjectId: string) => {
    setProjectId(nextProjectId);
    const proj = projects.find((p) => p.id === nextProjectId);
    if (proj) {
      const firstTask = proj.tasks[0];
      setTaskId(firstTask?.id ?? '');
      setIsBillable(firstTask ? firstTask.isBillable : proj.isBillableDefault);
    }
  };

  const handleTaskChange = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    const task = availableTasks.find((t) => t.id === nextTaskId);
    if (task) setIsBillable(task.isBillable);
  };

  const previewMinutes = computePreviewMinutes(startTime, endTime, breakMinutes);

  const createMutation = useMutation({
    mutationFn: () =>
      createTimeEntry({
        projectId,
        taskId,
        workDate,
        startTime,
        endTime,
        breakMinutes: Number(breakMinutes) || 0,
        isBillable,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg('Time entry saved successfully.');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['timesheet-week'] });
      queryClient.invalidateQueries({ queryKey: ['timesheet-projects'] });
      queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
      onCreated?.(workDate);
    },
    onError: (err: unknown) => {
      setSuccessMsg(null);
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save time entry';
      setErrorMsg(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !taskId) {
      setErrorMsg('Please select both a project and a task.');
      return;
    }
    if (previewMinutes === null) {
      setErrorMsg('End time must be after start time, and break must be less than the span.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 max-w-3xl">
      <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Record Time Entry
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Log working hours against an assigned project and task. Total hours are auto-calculated.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 pt-5">
        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Project Name
            </label>
            <select
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              required
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Task Name
            </label>
            <select
              value={taskId}
              onChange={(e) => handleTaskChange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              required
            >
              <option value="">Select task...</option>
              {availableTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Work Date
            </label>
            <input
              type="date"
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Start Time
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              End Time
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Break Duration (mins)
            </label>
            <input
              type="number"
              min={0}
              max={480}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Auto-Calculated Total Hours</p>
            <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
              {previewMinutes !== null ? formatMins(previewMinutes) : 'Invalid range'}
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isBillable}
              onChange={(e) => setIsBillable(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Billable Hours
            </span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Work Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what you worked on..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createMutation.isPending || previewMinutes === null}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            {createMutation.isPending ? 'Saving...' : 'Save Time Entry'}
          </button>
        </div>
      </form>
    </div>
  );
};
