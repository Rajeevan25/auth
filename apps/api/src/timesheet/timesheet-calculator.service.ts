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
}

export interface BreakIntervalInput {
  startAt: Date;
  endAt: Date | null;
}

export interface AttendanceCalculationInput {
  workDate: string; // "YYYY-MM-DD" (UTC date of the shift)
  clockInAt: Date;
  clockOutAt: Date | null;
  breaks: BreakIntervalInput[];
  shift: ShiftPolicyInput;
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

  private buildShiftTimestamp(workDate: string, hhmm: string): Date {
    const minutes = this.parseMinutes(hhmm);
    const base = this.parseUtcDate(workDate);
    return new Date(base.getTime() + minutes * 60_000);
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
    const shiftStart = this.buildShiftTimestamp(input.workDate, input.shift.startTime);
    let shiftEnd = this.buildShiftTimestamp(input.workDate, input.shift.endTime);
    if (shiftEnd.getTime() <= shiftStart.getTime()) {
      shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60_000);
    }

    const effectiveEnd = input.clockOutAt ?? input.clockInAt;
    const totalBreakMinutes = input.breaks.reduce((sum, brk) => {
      const brkEnd = brk.endAt ?? input.clockOutAt;
      if (!brkEnd || brkEnd.getTime() <= brk.startAt.getTime()) {
        return sum;
      }
      return sum + this.diffWholeMinutes(brk.startAt, brkEnd);
    }, 0);

    const graceCutoff = new Date(shiftStart.getTime() + input.shift.graceMinutes * 60_000);
    const lateMinutes =
      input.shift.trackLateArrival && input.clockInAt.getTime() > graceCutoff.getTime()
        ? this.diffWholeMinutes(graceCutoff, input.clockInAt)
        : 0;

    if (!input.clockOutAt) {
      return {
        totalBreakMinutes,
        totalWorkingMinutes: 0,
        overtimeMinutes: 0,
        lateMinutes,
        earlyDepartureMinutes: 0,
        status: lateMinutes > 0 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
      };
    }

    const grossMinutes = this.diffWholeMinutes(input.clockInAt, effectiveEnd);
    const totalWorkingMinutes = Math.max(0, grossMinutes - totalBreakMinutes);

    const earlyDepartureMinutes =
      input.clockOutAt.getTime() < shiftEnd.getTime()
        ? this.diffWholeMinutes(input.clockOutAt, shiftEnd)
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
