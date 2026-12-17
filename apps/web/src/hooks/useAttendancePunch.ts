import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BreakType,
  clockInToday,
  clockOutToday,
  endAttendanceBreak,
  getTodayAttendance,
  startAttendanceBreak,
  undoClockOutToday,
} from '../lib/attendance-api';

/**
 * Shared hook for active personal attendance state and punch actions
 * (Clock In, Start/End Break, Clock Out, Undo Clock-Out, Resume Split Shift).
 * Keeps Dashboard and AttendanceTab in sync.
 */
export function useAttendancePunch(onPunchSuccess?: () => void) {
  const queryClient = useQueryClient();
  const [breakType, setBreakType] = useState<BreakType>('SHORT');
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const todayQuery = useQuery({
    queryKey: ['attendance-today'],
    queryFn: () => getTodayAttendance().then((r) => r.data),
    refetchInterval: 15_000,
  });

  const undoDeadlineAt = todayQuery.data?.undoDeadlineAt ?? null;
  useEffect(() => {
    if (!undoDeadlineAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [undoDeadlineAt]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['attendance-today'] });
    queryClient.invalidateQueries({ queryKey: ['attendance-history'] });
  };

  const extractError = (err: unknown) => {
    const msg =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Unable to complete attendance action';
    setActionError(msg);
  };

  const handleSuccess = () => {
    setActionError(null);
    setNowMs(Date.now());
    onPunchSuccess?.();
    refreshAll();
  };

  const clockInMutation = useMutation({
    mutationFn: (notes?: string) => clockInToday(notes || undefined),
    onSuccess: handleSuccess,
    onError: extractError,
  });

  const clockOutMutation = useMutation({
    mutationFn: (notes?: string) => clockOutToday(notes || undefined),
    onSuccess: handleSuccess,
    onError: extractError,
  });

  const undoClockOutMutation = useMutation({
    mutationFn: () => undoClockOutToday(),
    onSuccess: handleSuccess,
    onError: extractError,
  });

  const startBreakMutation = useMutation({
    mutationFn: () => startAttendanceBreak(breakType),
    onSuccess: () => {
      setActionError(null);
      refreshAll();
    },
    onError: extractError,
  });

  const endBreakMutation = useMutation({
    mutationFn: () => endAttendanceBreak(),
    onSuccess: () => {
      setActionError(null);
      refreshAll();
    },
    onError: extractError,
  });

  const today = todayQuery.data;
  const record = today?.record ?? null;
  const approvedLeave = today?.approvedLeave ?? null;
  const dayType = today?.dayType ?? 'WORKDAY';
  const clockInMode = today?.clockInMode ?? 'NORMAL';
  const holidayName = today?.holidayName ?? null;
  const blockReason = today?.blockReason ?? null;
  const onFullDayLeave = Boolean(approvedLeave?.durationType === 'FULL_DAY');
  const isClockedIn = Boolean(record?.clockInAt && !record?.clockOutAt);
  const isClockedOut = Boolean(record?.clockOutAt);
  const onBreak = Boolean(today?.activeBreak);
  const isOvernightActive = Boolean(today?.isOvernightActive);
  const pendingHrApproval = Boolean(today?.pendingHrApproval || record?.pendingHrApproval);
  const canResumeSession = Boolean(today?.canResumeSession);
  const resumeBlockedReason = today?.resumeBlockedReason ?? null;

  const undoRemainingSeconds =
    undoDeadlineAt && today?.canUndoClockOut
      ? Math.max(0, Math.floor((new Date(undoDeadlineAt).getTime() - nowMs) / 1000))
      : 0;
  const canUndoClockOut = Boolean(today?.canUndoClockOut && undoRemainingSeconds > 0);
  const undoRemainingMinutes = Math.ceil(undoRemainingSeconds / 60);

  const scheduledMinutes = Math.round((today?.shift.scheduledHours ?? 8) * 60);
  const liveWorkingMinutes = today?.liveMetrics.workingMinutes ?? 0;
  const isEarlyClockOut =
    isClockedIn && liveWorkingMinutes < Math.min(Math.round(scheduledMinutes * 0.5), 120);

  const busy =
    clockInMutation.isPending ||
    clockOutMutation.isPending ||
    undoClockOutMutation.isPending ||
    startBreakMutation.isPending ||
    endBreakMutation.isPending;

  return {
    todayQuery,
    today,
    record,
    approvedLeave,
    dayType,
    clockInMode,
    holidayName,
    blockReason,
    onFullDayLeave,
    isClockedIn,
    isClockedOut,
    onBreak,
    isOvernightActive,
    pendingHrApproval,
    canUndoClockOut,
    undoRemainingMinutes,
    canResumeSession,
    resumeBlockedReason,
    isEarlyClockOut,
    busy,
    breakType,
    setBreakType,
    actionError,
    setActionError,
    clockInMutation,
    clockOutMutation,
    undoClockOutMutation,
    startBreakMutation,
    endBreakMutation,
  };
}
