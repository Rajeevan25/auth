import { jest } from '@jest/globals';
import {
  AttendanceStatus,
  LeaveDurationType,
  NonWorkingDayClockInPolicy,
  OvertimeStatus,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { BadRequestError } from '../utils/errors';
import { AttendanceAutoCloseService } from './attendance-auto-close.service';
import { AttendanceService } from './attendance.service';

describe('AttendanceService & Overnight / Multi-Session Policies', () => {
  let service: AttendanceService;
  let calculator: TimesheetCalculatorService;

  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockShift = {
    id: 'shift-1',
    name: 'Standard Shift (09:00 - 18:00)',
    startTime: '09:00',
    endTime: '18:00',
    graceMinutes: 15,
    standardBreakMinutes: 60,
    overtimeThresholdMinutes: 480,
    trackLateArrival: true,
    trackOvertime: true,
    timezone: 'UTC',
    shiftType: 'FIXED',
    clockOutUndoMinutes: 15,
    allowMultipleSessions: false,
    maxSessionGapMinutes: 360,
    maxOpenShiftHours: null as number | null,
    isDefault: true,
  };

  const mockNightShift = {
    ...mockShift,
    id: 'shift-night',
    name: 'Night Shift (22:00 - 06:00)',
    startTime: '22:00',
    endTime: '06:00',
    shiftType: 'NIGHT',
    allowMultipleSessions: false,
  };

  const mockSplitShift = {
    ...mockShift,
    id: 'shift-split',
    name: 'Split Shift',
    startTime: '09:00',
    endTime: '18:00',
    shiftType: 'SPLIT',
    allowMultipleSessions: true,
    maxSessionGapMinutes: 360,
  };

  const mockPrisma = {
    user: { findUnique: fn() },
    shiftConfig: { findUnique: fn(), findFirst: fn(), upsert: fn() },
    attendanceRecord: {
      findUnique: fn(),
      findUniqueOrThrow: fn(),
      findFirst: fn(),
      findMany: fn(),
      upsert: fn(),
      update: fn(),
    },
    attendanceSession: {
      create: fn(),
      update: fn(),
      findMany: fn(),
    },
    attendanceBreak: { findMany: fn(), update: fn() },
    leaveRequest: { findMany: fn() },
    holiday: { findFirst: fn() },
    workSchedule: { findFirst: fn() },
    $transaction: fn(),
  };

  const mockAudit = {
    log: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-04T10:00:00.000Z')); // Friday (workday)

    calculator = new TimesheetCalculatorService();

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'emp@example.com',
      role: UserRole.EMPLOYEE,
      requiresAttendance: true,
      shiftConfigId: 'shift-1',
      branch: { timezone: 'UTC' },
    });
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockShift);
    mockPrisma.shiftConfig.findFirst.mockResolvedValue(mockShift);
    mockPrisma.attendanceRecord.findFirst.mockResolvedValue(null);
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([]);
    mockPrisma.attendanceBreak.findMany.mockResolvedValue([]);
    mockPrisma.leaveRequest.findMany.mockResolvedValue([]);
    mockPrisma.holiday.findFirst.mockResolvedValue(null);
    mockPrisma.workSchedule.findFirst.mockResolvedValue({
      workingDays: [1, 2, 3, 4, 5],
      holidayClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
      weekendClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
    });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<any>) =>
      cb(mockPrisma),
    );
    mockAudit.log.mockResolvedValue(undefined);

    service = new AttendanceService(
      mockPrisma as unknown as PrismaService,
      calculator,
      mockAudit as unknown as AuditService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('blocks clockIn when employee has an approved full-day leave today', async () => {
    mockPrisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: 'leave-1',
        durationType: LeaveDurationType.FULL_DAY,
        leaveType: { name: 'Annual Leave' },
      },
    ]);

    await expect(service.clockIn('user-1')).rejects.toThrow(BadRequestError);
    expect(mockPrisma.attendanceRecord.upsert).not.toHaveBeenCalled();
  });

  it('allows clockIn when employee only has an approved half-day leave today', async () => {
    mockPrisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: 'leave-2',
        durationType: LeaveDurationType.HALF_DAY_FIRST,
        leaveType: { name: 'Annual Leave' },
      },
    ]);
    mockPrisma.attendanceRecord.upsert.mockResolvedValue({ id: 'att-1' });
    mockPrisma.attendanceRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'att-1',
      userId: 'user-1',
      status: AttendanceStatus.PRESENT,
      breaks: [],
      sessions: [{ id: 'sess-1', clockInAt: new Date(), clockOutAt: null }],
    });

    const result = await service.clockIn('user-1');
    expect(result.record.id).toBe('att-1');
    expect(mockPrisma.attendanceSession.create).toHaveBeenCalledTimes(1);
  });

  it('includes approvedLeave and BLOCKED state in getToday on full-day leave', async () => {
    mockPrisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: 'leave-1',
        durationType: LeaveDurationType.FULL_DAY,
        leaveType: { name: 'Sick Leave' },
      },
    ]);

    const today = await service.getToday('user-1');
    expect(today.dayType).toBe('ON_LEAVE');
    expect(today.clockInMode).toBe('BLOCKED');
    expect(today.approvedLeave).toEqual({
      id: 'leave-1',
      durationType: LeaveDurationType.FULL_DAY,
      leaveTypeName: 'Sick Leave',
    });
  });

  it('blocks clockIn on a holiday when holidayClockInPolicy is BLOCK', async () => {
    mockPrisma.holiday.findFirst.mockResolvedValue({ id: 'hol-1', name: 'Founders Day' });

    const today = await service.getToday('user-1');
    expect(today.dayType).toBe('HOLIDAY');
    expect(today.clockInMode).toBe('BLOCKED');
    expect(today.holidayName).toBe('Founders Day');

    await expect(service.clockIn('user-1')).rejects.toThrow(BadRequestError);
  });

  it('allows holiday clockIn and marks overtime PENDING when policy is REQUIRE_APPROVAL', async () => {
    mockPrisma.holiday.findFirst.mockResolvedValue({ id: 'hol-1', name: 'Founders Day' });
    mockPrisma.workSchedule.findFirst.mockResolvedValue({
      workingDays: [1, 2, 3, 4, 5],
      holidayClockInPolicy: NonWorkingDayClockInPolicy.REQUIRE_APPROVAL,
      weekendClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
    });
    mockPrisma.attendanceRecord.upsert.mockResolvedValue({ id: 'att-hol' });
    mockPrisma.attendanceRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'att-hol',
      status: AttendanceStatus.PRESENT,
      lateMinutes: 0,
      breaks: [],
      sessions: [],
    });

    const today = await service.getToday('user-1');
    expect(today.clockInMode).toBe('OVERTIME_APPROVAL');

    await service.clockIn('user-1');
    expect(mockPrisma.attendanceRecord.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          status: AttendanceStatus.PRESENT,
          lateMinutes: 0,
        }),
      }),
    );

    jest.setSystemTime(new Date('2026-12-04T12:45:00.000Z')); // 3h later
    const openHolRecord = {
      id: 'att-hol',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      clockInAt: new Date('2026-12-04T09:45:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
      sessions: [
        {
          id: 's-hol',
          clockInAt: new Date('2026-12-04T09:45:00.000Z'),
          clockOutAt: null,
          durationMinutes: 0,
          notes: null,
        },
      ],
    };
    mockPrisma.attendanceRecord.findFirst.mockResolvedValue(openHolRecord);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([
      {
        clockInAt: new Date('2026-12-04T09:45:00.000Z'),
        clockOutAt: new Date('2026-12-04T12:45:00.000Z'),
      },
    ]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ id: 'att-hol', breaks: [], sessions: [] });

    await service.clockOut('user-1');
    expect(mockPrisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          overtimeMinutes: 180,
          overtimeStatus: OvertimeStatus.PENDING,
          approvedOvertimeMinutes: 0,
          lateMinutes: 0,
        }),
      }),
    );
  });

  it('allows weekend clockIn and auto-approves overtime when policy is ALLOW_AS_OVERTIME', async () => {
    jest.setSystemTime(new Date('2026-12-05T12:00:00.000Z')); // Saturday
    mockPrisma.workSchedule.findFirst.mockResolvedValue({
      workingDays: [1, 2, 3, 4, 5],
      holidayClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
      weekendClockInPolicy: NonWorkingDayClockInPolicy.ALLOW_AS_OVERTIME,
    });
    const openWk = {
      id: 'att-wk',
      workDate: new Date('2026-12-05T00:00:00.000Z'),
      clockInAt: new Date('2026-12-05T10:00:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
      sessions: [
        {
          id: 's-wk',
          clockInAt: new Date('2026-12-05T10:00:00.000Z'),
          clockOutAt: null,
          durationMinutes: 0,
          notes: null,
        },
      ],
    };
    mockPrisma.attendanceRecord.findFirst.mockResolvedValue(openWk);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([
      {
        clockInAt: new Date('2026-12-05T10:00:00.000Z'),
        clockOutAt: new Date('2026-12-05T12:00:00.000Z'),
      },
    ]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ id: 'att-wk', breaks: [], sessions: [] });

    const today = await service.getToday('user-1');
    expect(today.dayType).toBe('WEEKEND');
    expect(today.clockInMode).toBe('OVERTIME');

    await service.clockOut('user-1');
    expect(mockPrisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          overtimeMinutes: 120,
          overtimeStatus: OvertimeStatus.APPROVED,
          approvedOvertimeMinutes: 120,
        }),
      }),
    );
  });

  // ── Night Shift Crossing Midnight ──────────────────────────────────────────

  it('returns yesterday open night-shift record in getToday and lets employee clock out next morning', async () => {
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockNightShift);
    // Next morning at 06:00 AM on Dec 5 after clocking in at 22:00 PM on Dec 4
    jest.setSystemTime(new Date('2026-12-05T06:00:00.000Z'));

    const openNightRecord = {
      id: 'att-night-1',
      userId: 'user-1',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      clockInAt: new Date('2026-12-04T22:00:00.000Z'),
      clockOutAt: null,
      status: AttendanceStatus.PRESENT,
      totalBreakMinutes: 0,
      totalWorkingMinutes: 0,
      overtimeMinutes: 0,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      autoClosedReason: null,
      pendingHrApproval: false,
      notes: null,
      breaks: [],
      sessions: [
        {
          id: 'sess-night-1',
          clockInAt: new Date('2026-12-04T22:00:00.000Z'),
          clockOutAt: null,
          durationMinutes: 0,
          notes: null,
        },
      ],
    };

    mockPrisma.attendanceRecord.findFirst.mockResolvedValue(openNightRecord);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([
      {
        clockInAt: new Date('2026-12-04T22:00:00.000Z'),
        clockOutAt: new Date('2026-12-05T06:00:00.000Z'),
      },
    ]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({
      ...openNightRecord,
      clockOutAt: new Date('2026-12-05T06:00:00.000Z'),
      totalWorkingMinutes: 480,
    });

    const today = await service.getToday('user-1');
    expect(today.isOvernightActive).toBe(true);
    expect(today.workDate).toBe('2026-12-04');
    expect(today.record?.id).toBe('att-night-1');
    expect(today.liveMetrics.workingMinutes).toBe(480);

    await service.clockOut('user-1');
    expect(mockPrisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'att-night-1' },
        data: expect.objectContaining({
          totalWorkingMinutes: 480,
          earlyDepartureMinutes: 0,
          lateMinutes: 0,
        }),
      }),
    );
  });

  // ── Undo Clock-Out Window ──────────────────────────────────────────────────

  it('allows undoClockOut within clockOutUndoMinutes and blocks after window expires', async () => {
    const closedRecord = {
      id: 'att-undo-1',
      userId: 'user-1',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      clockInAt: new Date('2026-12-04T09:00:00.000Z'),
      clockOutAt: new Date('2026-12-04T10:00:00.000Z'),
      autoClosedReason: null,
      pendingHrApproval: false,
      breaks: [],
      sessions: [
        {
          id: 'sess-undo-1',
          clockInAt: new Date('2026-12-04T09:00:00.000Z'),
          clockOutAt: new Date('2026-12-04T10:00:00.000Z'),
          durationMinutes: 60,
        },
      ],
    };

    // 10 minutes after clock-out (within 15m undo window)
    jest.setSystemTime(new Date('2026-12-04T10:10:00.000Z'));
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(closedRecord);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ ...closedRecord, clockOutAt: null });

    const todayWithin = await service.getToday('user-1');
    expect(todayWithin.canUndoClockOut).toBe(true);

    await service.undoClockOut('user-1');
    expect(mockPrisma.attendanceSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sess-undo-1' },
        data: { clockOutAt: null, durationMinutes: 0 },
      }),
    );
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ATTENDANCE_CLOCK_OUT_UNDO' }),
    );

    // 20 minutes after clock-out (past 15m undo window)
    jest.setSystemTime(new Date('2026-12-04T10:20:00.000Z'));
    await expect(service.undoClockOut('user-1')).rejects.toThrow(BadRequestError);
  });

  // ── New Shift Always Wins Guardrail ────────────────────────────────────────

  it('auto-closes stale open shift as MISSED_CLOCK_OUT when employee clocks in for next shift', async () => {
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockNightShift);
    // Employee forgot to clock out from Dec 3 22:00 shift; now clocking in for Dec 4 22:00 shift
    jest.setSystemTime(new Date('2026-12-04T22:00:00.000Z'));

    const staleRecord = {
      id: 'att-stale-1',
      userId: 'user-1',
      workDate: new Date('2026-12-03T00:00:00.000Z'),
      clockInAt: new Date('2026-12-03T22:00:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
      sessions: [
        {
          id: 'sess-stale-1',
          clockInAt: new Date('2026-12-03T22:00:00.000Z'),
          clockOutAt: null,
          durationMinutes: 0,
        },
      ],
    };

    mockPrisma.attendanceRecord.findFirst.mockResolvedValue(staleRecord);
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([
      {
        clockInAt: new Date('2026-12-03T22:00:00.000Z'),
        clockOutAt: new Date('2026-12-04T06:00:00.000Z'),
      },
    ]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ ...staleRecord, pendingHrApproval: true });
    mockPrisma.attendanceRecord.upsert.mockResolvedValue({ id: 'att-new-1' });
    mockPrisma.attendanceRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'att-new-1',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      breaks: [],
      sessions: [],
    });

    const res = await service.clockIn('user-1');
    expect(res.record.id).toBe('att-new-1');
    expect(mockPrisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'att-stale-1' },
        data: expect.objectContaining({
          autoClosedReason: 'MISSED_CLOCK_OUT',
          pendingHrApproval: true,
        }),
      }),
    );
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ATTENDANCE_AUTO_CLOSED_MISSED_OUT' }),
    );
  });

  // ── Multi-Session SPLIT Shift + Gap Enforcement ────────────────────────────

  it('rejects second clockIn on FIXED/NIGHT shifts but allows resume on SPLIT shifts within 6h gap', async () => {
    const closed1hRecord = {
      id: 'att-split-1',
      userId: 'user-1',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      clockInAt: new Date('2026-12-04T09:00:00.000Z'),
      clockOutAt: new Date('2026-12-04T10:00:00.000Z'),
      pendingHrApproval: false,
      notes: null,
      breaks: [],
      sessions: [
        {
          id: 'sess-1',
          clockInAt: new Date('2026-12-04T09:00:00.000Z'),
          clockOutAt: new Date('2026-12-04T10:00:00.000Z'),
          durationMinutes: 60,
        },
      ],
    };

    // 1. On FIXED shift: second clock-in rejected
    jest.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(closed1hRecord);
    await expect(service.clockIn('user-1')).rejects.toThrow(BadRequestError);

    // 2. On SPLIT shift within 6h gap (2h gap): allowed
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockSplitShift);
    mockPrisma.attendanceRecord.update.mockResolvedValue({
      ...closed1hRecord,
      clockOutAt: null,
    });
    await service.clockIn('user-1');
    expect(mockPrisma.attendanceSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ attendanceId: 'att-split-1' }),
      }),
    );
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ATTENDANCE_SESSION_RESUMED' }),
    );

    // 3. On SPLIT shift after >6h gap (7h gap): rejected
    jest.setSystemTime(new Date('2026-12-04T17:30:00.000Z'));
    await expect(service.clockIn('user-1')).rejects.toThrow(BadRequestError);
  });

  // ── Calculator Math: Timezone, Derived Cap & Session Gaps Excluded ─────────

  it('computes maxOpenShiftHours as min(scheduled + 4, 16) and excludes gaps between sessions', () => {
    expect(calculator.getMaxOpenShiftHours({ startTime: '22:00', endTime: '06:00' })).toBe(12);
    expect(calculator.getMaxOpenShiftHours({ startTime: '06:00', endTime: '20:00' })).toBe(16);

    // IST (+05:30) night shift 22:00 - 06:00
    // 22:00 IST on Dec 17 = 16:30 UTC on Dec 17
    // 06:00 IST on Dec 18 = 00:30 UTC on Dec 18
    const metrics = calculator.calculateAttendanceMetrics({
      workDate: '2026-12-17',
      clockInAt: new Date('2026-12-17T16:30:00.000Z'),
      clockOutAt: new Date('2026-12-18T00:30:00.000Z'),
      breaks: [],
      sessions: [
        // Session 1: 1h (16:30-17:30 UTC)
        {
          clockInAt: new Date('2026-12-17T16:30:00.000Z'),
          clockOutAt: new Date('2026-12-17T17:30:00.000Z'),
        },
        // 2h gap (17:30-19:30 UTC) — must NOT count as work time
        // Session 2: 5h (19:30-00:30 UTC)
        {
          clockInAt: new Date('2026-12-17T19:30:00.000Z'),
          clockOutAt: new Date('2026-12-18T00:30:00.000Z'),
        },
      ],
      shift: mockNightShift,
      timezone: 'Asia/Kolkata',
    });

    expect(metrics.lateMinutes).toBe(0);
    expect(metrics.earlyDepartureMinutes).toBe(0);
    expect(metrics.totalWorkingMinutes).toBe(360); // 1h + 5h = 6h, 2h gap excluded
  });

  // ── Scheduled Sweeper ──────────────────────────────────────────────────────

  it('auto-closes expired open shifts in AttendanceAutoCloseService sweep', async () => {
    const sweeper = new AttendanceAutoCloseService(
      mockPrisma as unknown as PrismaService,
      calculator,
      service,
    );
    // 8h night shift -> 12h maxOpen. Clocked in Dec 4 22:00, now Dec 5 11:00 (13h elapsed)
    const now = new Date('2026-12-05T11:00:00.000Z');
    const expiredOpen = {
      id: 'att-exp-1',
      userId: 'user-1',
      workDate: new Date('2026-12-04T00:00:00.000Z'),
      clockInAt: new Date('2026-12-04T22:00:00.000Z'),
      clockOutAt: null,
      breaks: [],
      sessions: [
        {
          id: 'sess-exp-1',
          clockInAt: new Date('2026-12-04T22:00:00.000Z'),
          clockOutAt: null,
          durationMinutes: 0,
        },
      ],
      user: {
        id: 'user-1',
        email: 'emp@example.com',
        shiftConfig: mockNightShift,
        branch: { timezone: 'UTC' },
      },
    };
    mockPrisma.attendanceRecord.findMany.mockResolvedValue([expiredOpen]);
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(expiredOpen);
    mockPrisma.attendanceSession.findMany.mockResolvedValue([
      {
        clockInAt: new Date('2026-12-04T22:00:00.000Z'),
        clockOutAt: new Date('2026-12-05T06:00:00.000Z'),
      },
    ]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ ...expiredOpen, pendingHrApproval: true });

    const { closedCount } = await sweeper.sweepExpiredOpenShifts(now);
    expect(closedCount).toBe(1);
    expect(mockPrisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'att-exp-1' },
        data: expect.objectContaining({
          clockOutAt: new Date('2026-12-05T06:00:00.000Z'),
          autoClosedReason: 'MISSED_CLOCK_OUT',
          pendingHrApproval: true,
        }),
      }),
    );
  });
});
