import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BreakType,
  clockInToday,
  clockOutToday,
  endAttendanceBreak,
  getTodayAttendance,
  startAttendanceBreak,
} from '../lib/attendance-api';

/**
 * Shared hook for today's personal attendance state and punch actions
 * (Clock In, Start/End Break, Clock Out). Keeps Dashboard and AttendanceTab in sync.
 */
export function useAttendancePunch(onPunchSuccess?: () => void) {
  const queryClient = useQueryClient();
  const [breakType, setBreakType] = useState<BreakType>('SHORT');
  const [actionError, setActionError] = useState<string | null>(null);

  const todayQuery = useQuery({
    queryKey: ['attendance-today'],
    queryFn: () => getTodayAttendance().then((r) => r.data),
    refetchInterval: 15_000,
  });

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
  const busy =
    clockInMutation.isPending ||
    clockOutMutation.isPending ||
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
    busy,
    breakType,
    setBreakType,
    actionError,
    setActionError,
    clockInMutation,
    clockOutMutation,
    startBreakMutation,
    endBreakMutation,
  };
}
