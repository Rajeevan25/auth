import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, CheckCircle2, FileUp, Send } from 'lucide-react';
import {
  calculateLeaveDays,
  getHandoverCandidates,
  getLeaveDashboard,
  submitLeaveRequest,
  type LeaveDurationType,
} from '../../lib/leave-api';

const applySchema = z.object({
  leaveTypeId: z.string().min(1, 'Please select a leave type'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  durationType: z.enum(['FULL_DAY', 'HALF_DAY_FIRST', 'HALF_DAY_SECOND', 'HOURLY']),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  reason: z.string().min(5, 'Please provide a reason (at least 5 characters)'),
  attachmentUrl: z.string().optional(),
  attachmentName: z.string().optional(),
  contactDuringLeave: z.string().optional(),
  handoverEmployeeId: z.string().optional(),
  emergencyContact: z.string().optional(),
});

type ApplyForm = z.infer<typeof applySchema>;

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500 transition';

interface Props {
  year: number;
  onSubmitted: (requestId: string) => void;
}

export const ApplyLeaveTab: React.FC<Props> = ({ year, onSubmitted }) => {
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [serverError, setServerError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    calendarDays: number;
    workingDays: number;
    excludedWeekends: number;
    excludedHolidays: number;
    totalDays: number;
    availableBalance: number;
    requiresDocument: boolean;
    hasOverlap: boolean;
    warnings: string[];
  } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const { data: dashboard } = useQuery({
    queryKey: ['leave-dashboard', year],
    queryFn: () => getLeaveDashboard(year).then((r) => r.data),
  });

  const { data: handoverData } = useQuery({
    queryKey: ['leave-handover-candidates'],
    queryFn: () => getHandoverCandidates().then((r) => r.data),
  });

  const today = new Date().toISOString().slice(0, 10);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ApplyForm>({
    resolver: zodResolver(applySchema),
    defaultValues: {
      leaveTypeId: '',
      startDate: today,
      endDate: today,
      durationType: 'FULL_DAY',
      reason: '',
    },
  });

  const leaveTypeId = watch('leaveTypeId');
  const startDate = watch('startDate');
  const endDate = watch('endDate');
  const durationType = watch('durationType');
  const startTime = watch('startTime');
  const endTime = watch('endTime');
  const attachmentName = watch('attachmentName');

  // Auto-align endDate for half-day / hourly, or when startDate moves past endDate
  useEffect(() => {
    if (!startDate) return;
    if (durationType !== 'FULL_DAY' && endDate !== startDate) {
      setValue('endDate', startDate);
    } else if (endDate && endDate < startDate) {
      setValue('endDate', startDate);
    }
  }, [durationType, startDate, endDate, setValue]);

  // Live working-day calculation
  useEffect(() => {
    if (!leaveTypeId || !startDate || !endDate || endDate < startDate) {
      setPreview(null);
      setPreviewError(null);
      return;
    }
    if (durationType === 'HOURLY' && (!startTime || !endTime || endTime <= startTime)) {
      setPreview(null);
      setPreviewError(
        startTime && endTime && endTime <= startTime
          ? 'End time must be after start time'
          : null,
      );
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setPreviewError(null);
        const res = await calculateLeaveDays({
          leaveTypeId,
          startDate,
          endDate,
          durationType: durationType as LeaveDurationType,
          startTime: startTime || undefined,
          endTime: endTime || undefined,
        });
        setPreview(res.data);
      } catch (err: any) {
        setPreview(null);
        setPreviewError(err?.response?.data?.message || 'Unable to calculate working days');
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [leaveTypeId, startDate, endDate, durationType, startTime, endTime]);

  const submitMutation = useMutation({
    mutationFn: (form: ApplyForm) =>
      submitLeaveRequest({
        ...form,
        durationType: form.durationType as LeaveDurationType,
        handoverEmployeeId: form.handoverEmployeeId || null,
        idempotencyKey,
      }),
    onSuccess: (res) => {
      setServerError(null);
      setIdempotencyKey(crypto.randomUUID());
      reset();
      queryClient.invalidateQueries({ queryKey: ['leave-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['leave-calendar'] });
      onSubmitted(res.data.request.id);
    },
    onError: (err: any) => {
      setServerError(err?.response?.data?.message || 'Failed to submit leave request');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setValue('attachmentName', file.name);
    setValue('attachmentUrl', `local-attachment://${encodeURIComponent(file.name)}`);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Apply for Leave
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Working days are automatically calculated excluding weekends and company holidays.
          </p>
        </div>

        {serverError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit((data) => submitMutation.mutate(data))}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Leave Type *
              </label>
              <select {...register('leaveTypeId')} className={inputClass}>
                <option value="">Select leave type...</option>
                {dashboard?.balancesByType.map((b) => (
                  <option key={b.leaveTypeId} value={b.leaveTypeId}>
                    {b.name} ({b.available} days available)
                  </option>
                ))}
              </select>
              {errors.leaveTypeId && (
                <p className="text-xs text-red-500">{errors.leaveTypeId.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Duration *
              </label>
              <select {...register('durationType')} className={inputClass}>
                <option value="FULL_DAY">Full Day</option>
                <option value="HALF_DAY_FIRST">Half Day (First Half)</option>
                <option value="HALF_DAY_SECOND">Half Day (Second Half)</option>
                <option value="HOURLY">Hourly</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Start Date *
              </label>
              <input type="date" {...register('startDate')} className={inputClass} />
              {errors.startDate && (
                <p className="text-xs text-red-500">{errors.startDate.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                End Date *
              </label>
              <input
                type="date"
                disabled={durationType !== 'FULL_DAY'}
                {...register('endDate')}
                className={`${inputClass} disabled:opacity-60`}
              />
              {errors.endDate && (
                <p className="text-xs text-red-500">{errors.endDate.message}</p>
              )}
            </div>

            {durationType === 'HOURLY' && (
              <>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Start Time *
                  </label>
                  <input type="time" {...register('startTime')} className={inputClass} />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    End Time *
                  </label>
                  <input type="time" {...register('endTime')} className={inputClass} />
                </div>
              </>
            )}
          </div>

          {/* Live Working-Day Calculation Banner */}
          {preview && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Automatically Calculated Total Days
                </span>
                <span className="text-base font-bold text-brand-600 dark:text-brand-400">
                  {preview.totalDays} day{preview.totalDays === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {preview.calendarDays} calendar day(s) → {preview.workingDays} working day(s)
                (excludes {preview.excludedWeekends} weekend day(s) and {preview.excludedHolidays} holiday(s)).
                Available balance: <strong>{preview.availableBalance}d</strong>.
              </p>
              {preview.warnings.length > 0 && (
                <div className="pt-1 space-y-1">
                  {preview.warnings.map((w) => (
                    <p
                      key={w}
                      className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {previewError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
              {previewError}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reason *
            </label>
            <textarea
              rows={3}
              placeholder="Briefly explain the reason for your leave..."
              {...register('reason')}
              className={inputClass}
            />
            {errors.reason && (
              <p className="text-xs text-red-500">{errors.reason.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Attachment {preview?.requiresDocument ? '(Required by policy) *' : '(Optional)'}
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300">
                <FileUp className="w-4 h-4 text-slate-400" />
                <span className="truncate">
                  {attachmentName || 'Upload medical cert / supporting doc'}
                </span>
                <input type="file" className="hidden" onChange={handleFileChange} />
              </label>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Handover Employee (Optional)
              </label>
              <select {...register('handoverEmployeeId')} className={inputClass}>
                <option value="">No handover selected</option>
                {handoverData?.candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Contact During Leave (Optional)
              </label>
              <input
                type="text"
                placeholder="Phone or alternate email"
                {...register('contactDuringLeave')}
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Emergency Contact (Optional)
              </label>
              <input
                type="text"
                placeholder="Name & phone number"
                {...register('emergencyContact')}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitMutation.isPending || Boolean(preview?.hasOverlap)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 transition"
            >
              <Send className="w-4 h-4" />
              {submitMutation.isPending ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
