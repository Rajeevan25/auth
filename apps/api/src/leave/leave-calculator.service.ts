import { Injectable } from '@nestjs/common';
import { LeaveDurationType } from '@prisma/client';
import { BadRequestError } from '../utils/errors';

export interface CalculateDaysInput {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  durationType: LeaveDurationType;
  startTime?: string | null;
  endTime?: string | null;
  countsWeekends: boolean;
  countsHolidays: boolean;
  allowHalfDay: boolean;
  allowHourly: boolean;
  workingDaysOfWeek: number[]; // ISO: 1=Mon..7=Sun
  hoursPerDay: number;
  holidayDates: Set<string>;   // YYYY-MM-DD
}

export interface CalculateDaysResult {
  calendarDays: number;
  workingDays: number;
  excludedWeekends: number;
  excludedHolidays: number;
  totalDays: number;
}

@Injectable()
export class LeaveCalculatorService {
  /**
   * Parse YYYY-MM-DD into a UTC Date at midnight to avoid timezone drift.
   */
  parseUtcDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  formatUtcDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private getIsoWeekday(date: Date): number {
    const day = date.getUTCDay();
    return day === 0 ? 7 : day;
  }

  private parseMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  calculate(input: CalculateDaysInput): CalculateDaysResult {
    const start = this.parseUtcDate(input.startDate);
    const end = this.parseUtcDate(input.endDate);

    if (end.getTime() < start.getTime()) {
      throw new BadRequestError('End date cannot be earlier than start date');
    }

    const workingSet = new Set(input.workingDaysOfWeek);
    let calendarDays = 0;
    let workingDays = 0;
    let excludedWeekends = 0;
    let excludedHolidays = 0;

    const cursor = new Date(start.getTime());
    while (cursor.getTime() <= end.getTime()) {
      calendarDays += 1;
      const dateStr = this.formatUtcDate(cursor);
      const isoDay = this.getIsoWeekday(cursor);
      const isWeekend = !workingSet.has(isoDay);
      const isHoliday = input.holidayDates.has(dateStr);

      if (isWeekend && !input.countsWeekends) {
        excludedWeekends += 1;
      } else if (isHoliday && !input.countsHolidays) {
        excludedHolidays += 1;
      } else {
        workingDays += 1;
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    if (workingDays === 0) {
      throw new BadRequestError(
        'Selected date range contains no working days (only weekends or holidays)',
      );
    }

    let totalDays = workingDays;

    if (
      input.durationType === LeaveDurationType.HALF_DAY_FIRST ||
      input.durationType === LeaveDurationType.HALF_DAY_SECOND
    ) {
      if (!input.allowHalfDay) {
        throw new BadRequestError('Half-day leave is not allowed for this leave type');
      }
      if (input.startDate !== input.endDate) {
        throw new BadRequestError('Half-day leave must have the same start and end date');
      }
      totalDays = 0.5;
    } else if (input.durationType === LeaveDurationType.HOURLY) {
      if (!input.allowHourly) {
        throw new BadRequestError('Hourly leave is not allowed for this leave type');
      }
      if (input.startDate !== input.endDate) {
        throw new BadRequestError('Hourly leave must have the same start and end date');
      }
      if (!input.startTime || !input.endTime) {
        throw new BadRequestError('Start time and end time are required for hourly leave');
      }
      const diffMinutes =
        this.parseMinutes(input.endTime) - this.parseMinutes(input.startTime);
      if (diffMinutes <= 0) {
        throw new BadRequestError('End time must be after start time');
      }
      const hours = diffMinutes / 60;
      const dayFraction = Math.min(1, Number((hours / input.hoursPerDay).toFixed(2)));
      if (dayFraction <= 0) {
        throw new BadRequestError('Hourly duration is too short');
      }
      totalDays = dayFraction;
    }

    return {
      calendarDays,
      workingDays,
      excludedWeekends,
      excludedHolidays,
      totalDays,
    };
  }
}
