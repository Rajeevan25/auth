import { jest } from '@jest/globals';
import { AttendanceStatus, LeaveDurationType, UserRole } from '@prisma/client';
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
    attendanceRecord: { findUnique: fn(), upsert: fn() },
    leaveRequest: { findMany: fn() },
  };

  const mockCalculator = {
    formatUtcDate: fn(),
    parseUtcDate: fn(),
    calculateAttendanceMetrics: fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockCalculator.formatUtcDate.mockReturnValue('2026-12-04');
    mockCalculator.parseUtcDate.mockImplementation((d: string) => new Date(`${d}T00:00:00.000Z`));
    mockCalculator.calculateAttendanceMetrics.mockReturnValue({
      status: AttendanceStatus.PRESENT,
      lateMinutes: 0,
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      role: UserRole.EMPLOYEE,
      requiresAttendance: true,
      shiftConfigId: 'shift-1',
    });
    mockPrisma.shiftConfig.findUnique.mockResolvedValue(mockShift);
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

  it('includes approvedLeave in getToday response', async () => {
    mockPrisma.attendanceRecord.findUnique.mockResolvedValue(null);
    mockPrisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: 'leave-1',
        durationType: LeaveDurationType.FULL_DAY,
        leaveType: { name: 'Sick Leave' },
      },
    ]);

    const today = await service.getToday('user-1');
    expect(today.approvedLeave).toEqual({
      id: 'leave-1',
      durationType: LeaveDurationType.FULL_DAY,
      leaveTypeName: 'Sick Leave',
    });
  });
});
