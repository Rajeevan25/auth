import { jest } from '@jest/globals';
import {
  AttendanceStatus,
  LeaveDurationType,
  NonWorkingDayClockInPolicy,
  OvertimeStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { BadRequestError } from '../utils/errors';
import { AttendanceService } from './attendance.service';

describe('AttendanceService', () => {
  let service: AttendanceService;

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
    isDefault: true,
  };

  const mockPrisma = {
    user: { findUnique: fn() },
    shiftConfig: { findUnique: fn(), findFirst: fn(), upsert: fn() },
    attendanceRecord: { findUnique: fn(), upsert: fn(), update: fn() },
    attendanceBreak: { findMany: fn(), update: fn() },
    leaveRequest: { findMany: fn() },
    holiday: { findFirst: fn() },
    workSchedule: { findFirst: fn() },
    $transaction: fn(),
  };

  const mockCalculator = {
    formatUtcDate: fn(),
    parseUtcDate: fn(),
    calculateAttendanceMetrics: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockCalculator.formatUtcDate.mockReturnValue('2026-12-04'); // Friday (workday)
    mockCalculator.parseUtcDate.mockImplementation((d: string) => new Date(`${d}T00:00:00.000Z`));
    mockCalculator.calculateAttendanceMetrics.mockReturnValue({
      status: AttendanceStatus.PRESENT,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      totalBreakMinutes: 0,
      totalWorkingMinutes: 120,
      overtimeMinutes: 0,
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      role: UserRole.EMPLOYEE,
      requiresAttendance: true,
      shiftConfigId: 'shift-1',
    });
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockShift);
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
    service = new AttendanceService(
      mockPrisma as unknown as PrismaService,
      mockCalculator as unknown as TimesheetCalculatorService,
    );
  });

  it('blocks clockIn when employee has an approved full-day leave today', async () => {
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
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
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: 'leave-2',
        durationType: LeaveDurationType.HALF_DAY_FIRST,
        leaveType: { name: 'Annual Leave' },
      },
    ]);
    mockPrisma.attendanceRecord.upsert.mockResolvedValue({
      id: 'att-1',
      userId: 'user-1',
      status: AttendanceStatus.PRESENT,
      breaks: [],
    });

    const result = await service.clockIn('user-1');
    expect(result.record.id).toBe('att-1');
    expect(mockPrisma.attendanceRecord.upsert).toHaveBeenCalledTimes(1);
  });

  it('includes approvedLeave and BLOCKED state in getToday on full-day leave', async () => {
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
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
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.holiday.findFirst.mockResolvedValue({ id: 'hol-1', name: 'Founders Day' });

    const today = await service.getToday('user-1');
    expect(today.dayType).toBe('HOLIDAY');
    expect(today.clockInMode).toBe('BLOCKED');
    expect(today.holidayName).toBe('Founders Day');

    await expect(service.clockIn('user-1')).rejects.toThrow(BadRequestError);
    expect(mockPrisma.attendanceRecord.upsert).not.toHaveBeenCalled();
  });

  it('allows holiday clockIn and marks overtime PENDING when policy is REQUIRE_APPROVAL', async () => {
    mockPrisma.holiday.findFirst.mockResolvedValue({ id: 'hol-1', name: 'Founders Day' });
    mockPrisma.workSchedule.findFirst.mockResolvedValue({
      workingDays: [1, 2, 3, 4, 5],
      holidayClockInPolicy: NonWorkingDayClockInPolicy.REQUIRE_APPROVAL,
      weekendClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
    });
    mockCalculator.calculateAttendanceMetrics.mockReturnValue({
      status: AttendanceStatus.LATE,
      lateMinutes: 45,
      earlyDepartureMinutes: 0,
      totalBreakMinutes: 0,
      totalWorkingMinutes: 180,
      overtimeMinutes: 0,
    });
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.attendanceRecord.upsert.mockResolvedValue({
      id: 'att-hol',
      status: AttendanceStatus.PRESENT,
      lateMinutes: 0,
      breaks: [],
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

    mockPrisma.attendanceRecord.findUnique.mockResolvedValue({
      id: 'att-hol',
      clockInAt: new Date('2026-12-04T09:45:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
    });
    mockPrisma.attendanceBreak.findMany.mockResolvedValue([]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ id: 'att-hol', breaks: [] });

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
    mockCalculator.formatUtcDate.mockReturnValue('2026-12-05'); // Saturday (ISO weekday 6)
    mockPrisma.workSchedule.findFirst.mockResolvedValue({
      workingDays: [1, 2, 3, 4, 5],
      holidayClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
      weekendClockInPolicy: NonWorkingDayClockInPolicy.ALLOW_AS_OVERTIME,
    });
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue({
      id: 'att-wk',
      clockInAt: new Date('2026-12-05T10:00:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
    });
    mockPrisma.attendanceBreak.findMany.mockResolvedValue([]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ id: 'att-wk', breaks: [] });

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

  it('never blocks clockOut even if weekend policy is BLOCK', async () => {
    mockCalculator.formatUtcDate.mockReturnValue('2026-12-05'); // Saturday
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue({
      id: 'att-wk2',
      clockInAt: new Date('2026-12-05T10:00:00.000Z'),
      clockOutAt: null,
      notes: null,
      breaks: [],
    });
    mockPrisma.attendanceBreak.findMany.mockResolvedValue([]);
    mockPrisma.attendanceRecord.update.mockResolvedValue({ id: 'att-wk2', breaks: [] });

    await expect(service.clockOut('user-1')).resolves.toBeDefined();
  });
});
