import { AttendanceStatus } from '@prisma/client';
import { TimesheetCalculatorService } from './timesheet-calculator.service';

describe('TimesheetCalculatorService', () => {
  const calculator = new TimesheetCalculatorService();

  const defaultShift = {
    startTime: '09:00',
    endTime: '18:00',
    graceMinutes: 15,
    overtimeThresholdMinutes: 480,
    trackLateArrival: true,
    trackOvertime: true,
  };

  describe('calculateTimeEntryMinutes', () => {
    it('calculates total working minutes minus break', () => {
      const result = calculator.calculateTimeEntryMinutes('09:00', '17:30', 30);
      expect(result).toEqual({
        spanMinutes: 510,
        breakMinutes: 30,
        totalMinutes: 480,
      });
    });

    it('rejects endTime <= startTime or break >= span', () => {
      expect(() => calculator.calculateTimeEntryMinutes('17:00', '09:00', 0)).toThrow();
      expect(() => calculator.calculateTimeEntryMinutes('09:00', '10:00', 60)).toThrow();
      expect(() => calculator.calculateTimeEntryMinutes('09:00', '10:00', -5)).toThrow();
    });
  });

  describe('hasTimeOverlap', () => {
    const existing = [
      { id: 'e1', workDate: '2026-12-01', startTime: '09:00', endTime: '12:00' },
      { id: 'e2', workDate: '2026-12-01', startTime: '13:00', endTime: '17:00' },
    ];

    it('detects overlapping intervals on the same date', () => {
      expect(
        calculator.hasTimeOverlap(
          { workDate: '2026-12-01', startTime: '11:30', endTime: '13:30' },
          existing,
        ),
      ).toBe(true);
    });

    it('allows adjacent intervals and editing the same entry', () => {
      expect(
        calculator.hasTimeOverlap(
          { workDate: '2026-12-01', startTime: '12:00', endTime: '13:00' },
          existing,
        ),
      ).toBe(false);
      expect(
        calculator.hasTimeOverlap(
          { id: 'e1', workDate: '2026-12-01', startTime: '09:00', endTime: '12:00' },
          existing,
        ),
      ).toBe(false);
    });
  });

  describe('calculateAttendanceMetrics', () => {
    it('auto-calculates multiple breaks, late arrival, early departure, and overtime', () => {
      const result = calculator.calculateAttendanceMetrics({
        workDate: '2026-12-01',
        clockInAt: new Date('2026-12-01T09:30:00Z'), // 15m past 09:15 grace
        clockOutAt: new Date('2026-12-01T19:00:00Z'), // 0m early
        breaks: [
          {
            startAt: new Date('2026-12-01T12:30:00Z'),
            endAt: new Date('2026-12-01T13:15:00Z'),
          },
          {
            startAt: new Date('2026-12-01T16:00:00Z'),
            endAt: new Date('2026-12-01T16:15:00Z'),
          },
        ],
        shift: defaultShift,
      });

      expect(result).toEqual({
        totalBreakMinutes: 60,
        totalWorkingMinutes: 510, // 570 - 60
        overtimeMinutes: 30,      // 510 - 480
        lateMinutes: 15,          // 09:30 - 09:15
        earlyDepartureMinutes: 0,
        status: AttendanceStatus.LATE,
      });
    });

    it('calculates early departure and respects exempt shift flags', () => {
      const result = calculator.calculateAttendanceMetrics({
        workDate: '2026-12-01',
        clockInAt: new Date('2026-12-01T09:45:00Z'),
        clockOutAt: new Date('2026-12-01T17:00:00Z'),
        breaks: [],
        shift: {
          ...defaultShift,
          trackLateArrival: false,
          trackOvertime: false,
        },
      });

      expect(result).toEqual({
        totalBreakMinutes: 0,
        totalWorkingMinutes: 435,
        overtimeMinutes: 0,
        lateMinutes: 0,
        earlyDepartureMinutes: 60,
        status: AttendanceStatus.PRESENT,
      });
    });
  });

  describe('detectMissingDates', () => {
    it('excludes weekends, holidays, approved leaves, and already-logged days', () => {
      const missing = calculator.detectMissingDates({
        periodStart: '2026-11-30', // Monday
        periodEnd: '2026-12-06',   // Sunday
        upToDate: '2026-12-04',    // Friday
        workingDaysOfWeek: [1, 2, 3, 4, 5],
        holidayDates: new Set(['2026-12-01']), // Tuesday holiday
        leaveDates: new Set(['2026-12-02']),   // Wednesday leave
        loggedMinutesByDate: new Map([['2026-11-30', 480]]), // Monday logged
        expectedDailyMinutes: 480,
      });

      expect(missing).toEqual([
        { date: '2026-12-03', expectedMinutes: 480, loggedMinutes: 0, missingMinutes: 480 },
        { date: '2026-12-04', expectedMinutes: 480, loggedMinutes: 0, missingMinutes: 480 },
      ]);
    });
  });

  describe('summarizeTimesheetEntries', () => {
    it('aggregates billable, non-billable, break, and total minutes', () => {
      const summary = calculator.summarizeTimesheetEntries([
        { totalMinutes: 240, breakMinutes: 30, isBillable: true },
        { totalMinutes: 120, breakMinutes: 15, isBillable: false },
      ]);
      expect(summary).toEqual({
        totalMinutes: 360,
        billableMinutes: 240,
        nonBillableMinutes: 120,
        breakMinutes: 45,
      });
    });
  });
});
