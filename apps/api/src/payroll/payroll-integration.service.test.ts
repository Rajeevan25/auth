import { AttendanceStatus, LeaveDurationType, OvertimeStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PayrollIntegrationService } from './payroll-integration.service';

describe('PayrollIntegrationService', () => {
  const service = new PayrollIntegrationService({} as PrismaService);
  const workingDaysOfWeek = [1, 2, 3, 4, 5]; // Mon-Fri

  it('prevents double deductions when paid or unpaid leave overlaps ABSENT attendance', () => {
    // Mon 2026-12-07 to Fri 2026-12-11 (5 working days)
    // Dec 07: Approved Paid Leave + Attendance ABSENT -> Paid Leave (1), Unexcused Absent (0)
    // Dec 08: Approved Unpaid Leave + Attendance ABSENT -> Unpaid Leave (1), Unexcused Absent (0)
    // Dec 09: No leave + Attendance ABSENT -> Unexcused Absent (1)
    // Dec 10-11: Attendance PRESENT -> Present (2)
    const result = service.resolveDailyPayrollImpact({
      periodStartIso: '2026-12-07',
      periodEndIso: '2026-12-11',
      workingDaysOfWeek,
      holidayDates: new Set(),
      requiresAttendance: true,
      leaves: [
        {
          startDate: new Date('2026-12-07T00:00:00.000Z'),
          endDate: new Date('2026-12-07T00:00:00.000Z'),
          durationType: LeaveDurationType.FULL_DAY,
          isPaid: true,
          updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        },
        {
          startDate: new Date('2026-12-08T00:00:00.000Z'),
          endDate: new Date('2026-12-08T00:00:00.000Z'),
          durationType: LeaveDurationType.FULL_DAY,
          isPaid: false,
          updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
      attendance: [
        {
          workDate: new Date('2026-12-07T00:00:00.000Z'),
          status: AttendanceStatus.ABSENT,
          totalWorkingMinutes: 0,
          overtimeMinutes: 0,
          approvedOvertimeMinutes: 0,
          overtimeStatus: OvertimeStatus.NONE,
        },
        {
          workDate: new Date('2026-12-08T00:00:00.000Z'),
          status: AttendanceStatus.ABSENT,
          totalWorkingMinutes: 0,
          overtimeMinutes: 0,
          approvedOvertimeMinutes: 0,
          overtimeStatus: OvertimeStatus.NONE,
        },
        {
          workDate: new Date('2026-12-09T00:00:00.000Z'),
          status: AttendanceStatus.ABSENT,
          totalWorkingMinutes: 0,
          overtimeMinutes: 0,
          approvedOvertimeMinutes: 0,
          overtimeStatus: OvertimeStatus.NONE,
        },
        {
          workDate: new Date('2026-12-10T00:00:00.000Z'),
          status: AttendanceStatus.PRESENT,
          totalWorkingMinutes: 480,
          overtimeMinutes: 90,
          approvedOvertimeMinutes: 90,
          overtimeStatus: OvertimeStatus.APPROVED,
        },
        {
          workDate: new Date('2026-12-11T00:00:00.000Z'),
          status: AttendanceStatus.PRESENT,
          totalWorkingMinutes: 480,
          overtimeMinutes: 60,
          approvedOvertimeMinutes: 0,
          overtimeStatus: OvertimeStatus.PENDING,
        },
      ],
    });

    expect(result.workingDaysInPeriod).toBe(5);
    expect(result.paidLeaveDays).toBe(1);
    expect(result.unpaidLeaveDays).toBe(1);
    expect(result.unexcusedAbsentDays).toBe(1);
    expect(result.presentDays).toBe(2);
    expect(result.approvedOvertimeMinutes).toBe(90);
    expect(result.pendingOvertimeMinutes).toBe(60);
  });

  it('excludes holidays and weekends and flags post-cutoff leaves', () => {
    // Thu 2026-12-24 to Mon 2026-12-28 (Dec 25 Holiday, Dec 26-27 Weekend -> 2 working days)
    const result = service.resolveDailyPayrollImpact({
      periodStartIso: '2026-12-24',
      periodEndIso: '2026-12-28',
      leaveCutoffDate: new Date('2026-12-25T23:59:59.999Z'),
      workingDaysOfWeek,
      holidayDates: new Set(['2026-12-25']),
      requiresAttendance: true,
      leaves: [
        {
          startDate: new Date('2026-12-24T00:00:00.000Z'),
          endDate: new Date('2026-12-28T00:00:00.000Z'),
          durationType: LeaveDurationType.FULL_DAY,
          isPaid: false,
          updatedAt: new Date('2026-12-20T10:00:00.000Z'),
        },
        {
          startDate: new Date('2026-12-28T00:00:00.000Z'),
          endDate: new Date('2026-12-28T00:00:00.000Z'),
          durationType: LeaveDurationType.FULL_DAY,
          isPaid: true,
          updatedAt: new Date('2026-12-27T10:00:00.000Z'), // After cutoff!
        },
      ],
      attendance: [],
    });

    expect(result.totalCalendarDaysInPeriod).toBe(5);
    expect(result.workingDaysInPeriod).toBe(2);
    expect(result.unpaidLeaveDays).toBe(2);
    expect(result.paidLeaveDays).toBe(0);
    expect(result.postCutoffLeaveCount).toBe(1);
  });
});
