import { LeaveDurationType } from '@prisma/client';
import { LeaveCalculatorService } from './leave-calculator.service';

describe('LeaveCalculatorService', () => {
  const service = new LeaveCalculatorService();
  const baseSchedule = {
    workingDaysOfWeek: [1, 2, 3, 4, 5], // Mon-Fri
    hoursPerDay: 8,
  };

  it('excludes weekends and holidays for full-day leave', () => {
    // 2026-12-24 (Thu) to 2026-12-28 (Mon): 5 calendar days
    // Dec 25 = Christmas (holiday), Dec 26-27 = Sat/Sun (weekends) -> 2 working days (Thu 24, Mon 28)
    const result = service.calculate({
      startDate: '2026-12-24',
      endDate: '2026-12-28',
      durationType: LeaveDurationType.FULL_DAY,
      countsWeekends: false,
      countsHolidays: false,
      allowHalfDay: true,
      allowHourly: false,
      ...baseSchedule,
      holidayDates: new Set(['2026-12-25']),
    });

    expect(result).toEqual({
      calendarDays: 5,
      workingDays: 2,
      excludedWeekends: 2,
      excludedHolidays: 1,
      totalDays: 2,
    });
  });

  it('calculates 0.5 days for half-day leave on a single working day', () => {
    const result = service.calculate({
      startDate: '2026-12-07', // Monday
      endDate: '2026-12-07',
      durationType: LeaveDurationType.HALF_DAY_FIRST,
      countsWeekends: false,
      countsHolidays: false,
      allowHalfDay: true,
      allowHourly: false,
      ...baseSchedule,
      holidayDates: new Set(),
    });

    expect(result.totalDays).toBe(0.5);
  });

  it('calculates fractional days for hourly leave', () => {
    const result = service.calculate({
      startDate: '2026-12-07',
      endDate: '2026-12-07',
      durationType: LeaveDurationType.HOURLY,
      startTime: '09:00',
      endTime: '11:00',
      countsWeekends: false,
      countsHolidays: false,
      allowHalfDay: true,
      allowHourly: true,
      ...baseSchedule,
      holidayDates: new Set(),
    });

    expect(result.totalDays).toBe(0.25);
  });

  it('throws when range contains only weekends', () => {
    expect(() =>
      service.calculate({
        startDate: '2026-12-05', // Sat
        endDate: '2026-12-06',   // Sun
        durationType: LeaveDurationType.FULL_DAY,
        countsWeekends: false,
        countsHolidays: false,
        allowHalfDay: true,
        allowHourly: false,
        ...baseSchedule,
        holidayDates: new Set(),
      }),
    ).toThrow('Selected date range contains no working days');
  });
});
