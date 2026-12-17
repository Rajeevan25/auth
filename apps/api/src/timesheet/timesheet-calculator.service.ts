import { Injectable } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { BadRequestError } from '../utils/errors';

export interface ShiftPolicyInput {
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  graceMinutes: number;
  overtimeThresholdMinutes: number;
  trackLateArrival: boolean;
  trackOvertime: boolean;
  maxOpenShiftHours?: number | null;
}

export interface BreakIntervalInput {
  startAt: Date;
  endAt: Date | null;
}

export interface SessionIntervalInput {
  clockInAt: Date;
  clockOutAt: Date | null;
}

export interface AttendanceCalculationInput {
  workDate: string; // "YYYY-MM-DD" (shift start date in branch timezone)
  clockInAt: Date;
  clockOutAt: Date | null;
  breaks: BreakIntervalInput[];
  sessions?: SessionIntervalInput[];
  shift: ShiftPolicyInput;
  timezone?: string | null;
}

export interface AttendanceCalculationResult {
  totalBreakMinutes: number;
  totalWorkingMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status: AttendanceStatus;
}

export interface TimeEntryRange {
  id?: string;
  workDate: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
}

export interface TimeEntrySummaryInput {
  totalMinutes: number;
  breakMinutes: number;
  isBillable: boolean;
}

export interface MissingDatesInput {
  periodStart: string; // "YYYY-MM-DD"
  periodEnd: string;   // "YYYY-MM-DD"
  upToDate: string;    // "YYYY-MM-DD"
  workingDaysOfWeek: number[]; // ISO: 1=Mon..7=Sun
  holidayDates: Set<string>;
  leaveDates: Set<string>;
  loggedMinutesByDate: Map<string, number>;
  expectedDailyMinutes: number;
}

export interface MissingDateItem {
  date: string;
  expectedMinutes: number;
  loggedMinutes: number;
  missingMinutes: number;
}

@Injectable()
export class TimesheetCalculatorService {
  parseUtcDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  formatUtcDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  getIsoWeekday(date: Date): number {
    const day = date.getUTCDay();
    return day === 0 ? 7 : day;
  }

  parseMinutes(hhmm: string): number {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
    if (!match) {
      throw new BadRequestError(`Invalid time format "${hhmm}". Expected HH:mm (00:00-23:59)`);
    }
    return Number(match[1]) * 60 + Number(match[2]);
  }

  private getTimeZoneOffsetMs(date: Date, timezone: string): number {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const asUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour') === 24 ? 0 : get('hour'),
      get('minute'),
      get('second'),
    );
    return asUtc - date.getTime();
  }

  formatDateInTimezone(date: Date, timezone?: string | null): string {
    const tz = timezone?.trim() || 'UTC';
    if (tz.toUpperCase() === 'UTC') {
      return this.formatUtcDate(date);
    }
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);
    } catch {
      return this.formatUtcDate(date);
    }
  }

  getLocalMinutesInTimezone(date: Date, timezone?: string | null): number {
    const tz = timezone?.trim() || 'UTC';
    if (tz.toUpperCase() === 'UTC') {
      return date.getUTCHours() * 60 + date.getUTCMinutes();
    }
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date);
      const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
      const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
      return (h === 24 ? 0 : h) * 60 + m;
    } catch {
      return date.getUTCHours() * 60 + date.getUTCMinutes();
    }
  }

  addDaysToDateStr(dateStr: string, days: number): string {
    const dt = this.parseUtcDate(dateStr);
    dt.setUTCDate(dt.getUTCDate() + days);
    return this.formatUtcDate(dt);
  }

  isOvernightShift(shift: Pick<ShiftPolicyInput, 'startTime' | 'endTime'>): boolean {
    return this.parseMinutes(shift.endTime) <= this.parseMinutes(shift.startTime);
  }

  getScheduledShiftDurationHours(shift: Pick<ShiftPolicyInput, 'startTime' | 'endTime'>): number {
    const startMins = this.parseMinutes(shift.startTime);
    const endMins = this.parseMinutes(shift.endTime);
    const diffMins = endMins <= startMins ? endMins + 1440 - startMins : endMins - startMins;
    return diffMins / 60;
  }

  getMaxOpenShiftHours(
    shift: Pick<ShiftPolicyInput, 'startTime' | 'endTime' | 'maxOpenShiftHours'>,
  ): number {
    if (shift.maxOpenShiftHours && shift.maxOpenShiftHours > 0) {
      return Math.min(24, Math.max(1, shift.maxOpenShiftHours));
    }
    const scheduledHours = this.getScheduledShiftDurationHours(shift);
    return Math.min(scheduledHours + 4, 16);
  }

  buildShiftTimestamp(workDate: string, hhmm: string, timezone?: string | null): Date {
    const minutes = this.parseMinutes(hhmm);
    const [y, m, d] = workDate.split('-').map(Number);
    const h = Math.floor(minutes / 60);
    const min = minutes % 60;
    const guessMs = Date.UTC(y, m - 1, d, h, min, 0, 0);

    const tz = timezone?.trim() || 'UTC';
    if (tz.toUpperCase() === 'UTC') {
      return new Date(guessMs);
    }

    try {
      const offset1 = this.getTimeZoneOffsetMs(new Date(guessMs), tz);
      const pass1 = guessMs - offset1;
      const offset2 = this.getTimeZoneOffsetMs(new Date(pass1), tz);
      return new Date(guessMs - offset2);
    } catch {
      return new Date(guessMs);
    }
  }

  getShiftWindow(
    workDate: string,
    shift: Pick<ShiftPolicyInput, 'startTime' | 'endTime' | 'maxOpenShiftHours'>,
    timezone?: string | null,
  ): {
    shiftStartUtc: Date;
    shiftEndUtc: Date;
    scheduledHours: number;
    maxOpenHours: number;
  } {
    const shiftStartUtc = this.buildShiftTimestamp(workDate, shift.startTime, timezone);
    const endWorkDate = this.isOvernightShift(shift)
      ? this.addDaysToDateStr(workDate, 1)
      : workDate;
    let shiftEndUtc = this.buildShiftTimestamp(endWorkDate, shift.endTime, timezone);
    if (shiftEndUtc.getTime() <= shiftStartUtc.getTime()) {
      shiftEndUtc = new Date(shiftEndUtc.getTime() + 24 * 60 * 60_000);
    }
    const scheduledHours = this.getScheduledShiftDurationHours(shift);
    const maxOpenHours = this.getMaxOpenShiftHours(shift);
    return { shiftStartUtc, shiftEndUtc, scheduledHours, maxOpenHours };
  }

  /**
   * Resolves the shift's start workDate (YYYY-MM-DD in branch timezone).
   * For overnight shifts (e.g., 22:00-06:00), post-midnight timestamps within the
   * shift's morning tail (00:00 through endTime + 2h) belong to yesterday's workDate.
   */
  resolveShiftWorkDate(
    now: Date,
    shift: Pick<ShiftPolicyInput, 'startTime' | 'endTime'>,
    timezone?: string | null,
  ): string {
    const todayStr = this.formatDateInTimezone(now, timezone);
    if (!this.isOvernightShift(shift)) {
      return todayStr;
    }
    const localMins = this.getLocalMinutesInTimezone(now, timezone);
    const endMins = this.parseMinutes(shift.endTime);
    const startMins = this.parseMinutes(shift.startTime);
    // Morning tail cutoff: up to 2 hours past scheduled end, never overlapping next shift start - 2h
    const morningTailCutoff = Math.min(endMins + 120, Math.max(endMins, startMins - 120));
    if (localMins <= morningTailCutoff) {
      return this.addDaysToDateStr(todayStr, -1);
    }
    return todayStr;
  }

  private diffWholeMinutes(start: Date, end: Date): number {
    return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000));
  }

  calculateTimeEntryMinutes(
    startTime: string,
    endTime: string,
    breakMinutes: number,
  ): { spanMinutes: number; breakMinutes: number; totalMinutes: number } {
    if (!Number.isInteger(breakMinutes) || breakMinutes < 0) {
      throw new BadRequestError('Break duration must be a non-negative integer in minutes');
    }

    const startMins = this.parseMinutes(startTime);
    const endMins = this.parseMinutes(endTime);

    if (endMins <= startMins) {
      throw new BadRequestError('End time must be later than start time');
    }

    const spanMinutes = endMins - startMins;
    if (breakMinutes >= spanMinutes) {
      throw new BadRequestError('Break duration must be less than the total time span');
    }

    return {
      spanMinutes,
      breakMinutes,
      totalMinutes: spanMinutes - breakMinutes,
    };
  }

  hasTimeOverlap(candidate: TimeEntryRange, existing: TimeEntryRange[]): boolean {
    const candStart = this.parseMinutes(candidate.startTime);
    const candEnd = this.parseMinutes(candidate.endTime);

    return existing.some((item) => {
      if (candidate.id && item.id === candidate.id) {
        return false;
      }
      if (item.workDate !== candidate.workDate) {
        return false;
      }
      const itemStart = this.parseMinutes(item.startTime);
      const itemEnd = this.parseMinutes(item.endTime);
      return candStart < itemEnd && candEnd > itemStart;
    });
  }

  calculateAttendanceMetrics(input: AttendanceCalculationInput): AttendanceCalculationResult {
    const { shiftStartUtc: shiftStart, shiftEndUtc: shiftEnd } = this.getShiftWindow(
      input.workDate,
      input.shift,
      input.timezone,
    );

    const orderedSessions =
      input.sessions && input.sessions.length > 0
        ? [...input.sessions].sort((a, b) => a.clockInAt.getTime() - b.clockInAt.getTime())
        : null;

    const firstClockIn = orderedSessions ? orderedSessions[0].clockInAt : input.clockInAt;
    const hasOpenSession = orderedSessions
      ? orderedSessions.some((s) => !s.clockOutAt)
      : !input.clockOutAt;
    const lastClockOut = hasOpenSession
      ? null
      : orderedSessions
        ? orderedSessions[orderedSessions.length - 1].clockOutAt
        : input.clockOutAt;

    const totalBreakMinutes = input.breaks.reduce((sum, brk) => {
      const brkEnd = brk.endAt ?? lastClockOut;
      if (!brkEnd || brkEnd.getTime() <= brk.startAt.getTime()) {
        return sum;
      }
      return sum + this.diffWholeMinutes(brk.startAt, brkEnd);
    }, 0);

    const graceCutoff = new Date(shiftStart.getTime() + input.shift.graceMinutes * 60_000);
    const lateMinutes =
      input.shift.trackLateArrival && firstClockIn.getTime() > graceCutoff.getTime()
        ? this.diffWholeMinutes(graceCutoff, firstClockIn)
        : 0;

    if (!lastClockOut) {
      return {
        totalBreakMinutes,
        totalWorkingMinutes: 0,
        overtimeMinutes: 0,
        lateMinutes,
        earlyDepartureMinutes: 0,
        status: lateMinutes > 0 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
      };
    }

    const grossMinutes = orderedSessions
      ? orderedSessions.reduce((sum, s) => {
          if (!s.clockOutAt) return sum;
          return sum + this.diffWholeMinutes(s.clockInAt, s.clockOutAt);
        }, 0)
      : this.diffWholeMinutes(firstClockIn, lastClockOut);

    const totalWorkingMinutes = Math.max(0, grossMinutes - totalBreakMinutes);

    const earlyDepartureMinutes =
      lastClockOut.getTime() < shiftEnd.getTime()
        ? this.diffWholeMinutes(lastClockOut, shiftEnd)
        : 0;

    const overtimeMinutes =
      input.shift.trackOvertime && totalWorkingMinutes > input.shift.overtimeThresholdMinutes
        ? totalWorkingMinutes - input.shift.overtimeThresholdMinutes
        : 0;

    return {
      totalBreakMinutes,
      totalWorkingMinutes,
      overtimeMinutes,
      lateMinutes,
      earlyDepartureMinutes,
      status: lateMinutes > 0 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
    };
  }

  detectMissingDates(input: MissingDatesInput): MissingDateItem[] {
    const start = this.parseUtcDate(input.periodStart);
    const end = this.parseUtcDate(input.periodEnd);
    const cap = this.parseUtcDate(input.upToDate);
    const effectiveEnd = cap.getTime() < end.getTime() ? cap : end;

    if (effectiveEnd.getTime() < start.getTime()) {
      return [];
    }

    const workingSet = new Set(input.workingDaysOfWeek);
    const missing: MissingDateItem[] = [];
    const cursor = new Date(start.getTime());

    while (cursor.getTime() <= effectiveEnd.getTime()) {
      const dateStr = this.formatUtcDate(cursor);
      const isWorkday = workingSet.has(this.getIsoWeekday(cursor));
      const isHoliday = input.holidayDates.has(dateStr);
      const isOnLeave = input.leaveDates.has(dateStr);

      if (isWorkday && !isHoliday && !isOnLeave) {
        const loggedMinutes = input.loggedMinutesByDate.get(dateStr) ?? 0;
        if (loggedMinutes === 0) {
          missing.push({
            date: dateStr,
            expectedMinutes: input.expectedDailyMinutes,
            loggedMinutes,
            missingMinutes: input.expectedDailyMinutes,
          });
        }
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return missing;
  }

  summarizeTimesheetEntries(entries: TimeEntrySummaryInput[]): {
    totalMinutes: number;
    billableMinutes: number;
    nonBillableMinutes: number;
    breakMinutes: number;
  } {
    return entries.reduce(
      (acc, entry) => {
        acc.totalMinutes += entry.totalMinutes;
        acc.breakMinutes += entry.breakMinutes;
        if (entry.isBillable) {
          acc.billableMinutes += entry.totalMinutes;
        } else {
          acc.nonBillableMinutes += entry.totalMinutes;
        }
        return acc;
      },
      {
        totalMinutes: 0,
        billableMinutes: 0,
        nonBillableMinutes: 0,
        breakMinutes: 0,
      },
    );
  }
}
