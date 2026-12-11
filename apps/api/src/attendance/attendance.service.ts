import { Injectable } from '@nestjs/common';
import {
  AttendanceStatus,
  BreakType,
  LeaveDurationType,
  LeaveRequestStatus,
  NonWorkingDayClockInPolicy,
  OvertimeStatus,
  ShiftConfig,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { CreateCorrectionDto } from './dto/attendance.dto';

const DEFAULT_SHIFT = {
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

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: TimesheetCalculatorService,
  ) {}

  private getTodayDateStr(timezone?: string | null): string {
    const tz = timezone?.trim() || 'UTC';
    if (tz.toUpperCase() === 'UTC') {
      return this.calculator.formatUtcDate(new Date());
    }
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch {
      return this.calculator.formatUtcDate(new Date());
    }
  }

  private async ensureShiftConfig(shiftConfigId?: string | null): Promise<ShiftConfig> {
    if (shiftConfigId) {
      const assigned = await this.prisma.shiftConfig.findUnique({
        where: { id: shiftConfigId },
      });
      if (assigned) return assigned;
    }

    const defaultShift = await this.prisma.shiftConfig.findFirst({
      where: { isDefault: true },
    });
    if (defaultShift) return defaultShift;

    return this.prisma.shiftConfig.upsert({
      where: { name: DEFAULT_SHIFT.name },
      update: {},
      create: DEFAULT_SHIFT,
    });
  }

  private isRoleAndUserEligible(role: UserRole, requiresAttendance: boolean): boolean {
    return requiresAttendance && role !== UserRole.SUPER_ADMIN;
  }

  private async getEligibleContext(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        requiresAttendance: true,
        shiftConfigId: true,
        branch: { select: { timezone: true } },
      },
    });
    if (!user) {
      throw new NotFoundError('User not found');
    }
    const eligible = this.isRoleAndUserEligible(user.role, user.requiresAttendance);
    const shift = await this.ensureShiftConfig(user.shiftConfigId);
    const effectiveTimezone = user.branch?.timezone ?? shift.timezone;
    return { user, eligible, shift, effectiveTimezone };
  }

  async getToday(userId: string) {
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    const workDateStr = this.getTodayDateStr(effectiveTimezone);
    const workDate = this.calculator.parseUtcDate(workDateStr);

    const [record, dayContext] = await Promise.all([
      this.prisma.attendanceRecord.findUnique({
        where: { userId_workDate: { userId, workDate } },
        include: { breaks: { orderBy: { startAt: 'asc' } } },
      }),
      this.resolveDayContext(userId, workDate),
    ]);

    const activeBreak = record?.breaks.find((b) => !b.endAt) ?? null;

    let liveWorkingMinutes = record?.totalWorkingMinutes ?? 0;
    let liveBreakMinutes = record?.totalBreakMinutes ?? 0;
    if (record?.clockInAt && !record.clockOutAt) {
      const now = new Date();
      const closedBreakMins = record.breaks.reduce((sum, b) => sum + b.durationMinutes, 0);
      const openBreakMins = activeBreak
        ? Math.max(0, Math.round((now.getTime() - activeBreak.startAt.getTime()) / 60_000))
        : 0;
      liveBreakMinutes = closedBreakMins + openBreakMins;
      const elapsedMins = Math.max(
        0,
        Math.round((now.getTime() - record.clockInAt.getTime()) / 60_000),
      );
      liveWorkingMinutes = Math.max(0, elapsedMins - liveBreakMinutes);
    }

    return {
      eligible,
      workDate: workDateStr,
      shift: {
        id: shift.id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        graceMinutes: shift.graceMinutes,
        standardBreakMinutes: shift.standardBreakMinutes,
        overtimeThresholdMinutes: shift.overtimeThresholdMinutes,
        trackLateArrival: shift.trackLateArrival,
        trackOvertime: shift.trackOvertime,
      },
      record,
      approvedLeave: dayContext.approvedLeave,
      dayType: dayContext.dayType,
      clockInMode: dayContext.clockInMode,
      holidayName: dayContext.holidayName,
      blockReason: dayContext.blockReason,
      activeBreak,
      liveMetrics: {
        workingMinutes: liveWorkingMinutes,
        breakMinutes: liveBreakMinutes,
      },
    };
  }

  private async getDefaultWorkSchedule() {
    const schedule = await this.prisma.workSchedule.findFirst({
      where: { isDefault: true },
    });
    return (
      schedule ?? {
        workingDays: [1, 2, 3, 4, 5],
        holidayClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
        weekendClockInPolicy: NonWorkingDayClockInPolicy.BLOCK,
      }
    );
  }

  private async resolveDayContext(userId: string, workDate: Date) {
    const [approvedLeave, holiday, schedule] = await Promise.all([
      this.findApprovedLeaveForDate(userId, workDate),
      this.prisma.holiday.findFirst({
        where: { date: workDate },
        select: { id: true, name: true },
      }),
      this.getDefaultWorkSchedule(),
    ]);

    const jsDay = workDate.getUTCDay();
    const isoWeekday = jsDay === 0 ? 7 : jsDay;

    type DayType = 'WORKDAY' | 'WEEKEND' | 'HOLIDAY' | 'ON_LEAVE';
    type ClockInMode = 'NORMAL' | 'OVERTIME' | 'OVERTIME_APPROVAL' | 'BLOCKED';

    let dayType: DayType = 'WORKDAY';
    let clockInMode: ClockInMode = 'NORMAL';
    let blockReason: string | null = null;
    let appliedPolicy: NonWorkingDayClockInPolicy | null = null;

    if (approvedLeave?.durationType === LeaveDurationType.FULL_DAY) {
      dayType = 'ON_LEAVE';
      clockInMode = 'BLOCKED';
      blockReason = `You are on approved full-day leave today (${approvedLeave.leaveTypeName}). Cancel the leave request first if you need to clock in.`;
    } else if (holiday) {
      dayType = 'HOLIDAY';
      appliedPolicy = schedule.holidayClockInPolicy;
      if (appliedPolicy === NonWorkingDayClockInPolicy.BLOCK) {
        clockInMode = 'BLOCKED';
        blockReason = `Today is a holiday (${holiday.name}). Enjoy the holiday!`;
      } else if (appliedPolicy === NonWorkingDayClockInPolicy.REQUIRE_APPROVAL) {
        clockInMode = 'OVERTIME_APPROVAL';
      } else {
        clockInMode = 'OVERTIME';
      }
    } else if (!schedule.workingDays.includes(isoWeekday)) {
      dayType = 'WEEKEND';
      appliedPolicy = schedule.weekendClockInPolicy;
      if (appliedPolicy === NonWorkingDayClockInPolicy.BLOCK) {
        clockInMode = 'BLOCKED';
        blockReason = 'Today is a non-working weekend day. Enjoy your weekend!';
      } else if (appliedPolicy === NonWorkingDayClockInPolicy.REQUIRE_APPROVAL) {
        clockInMode = 'OVERTIME_APPROVAL';
      } else {
        clockInMode = 'OVERTIME';
      }
    }

    return {
      approvedLeave,
      holidayName: holiday?.name ?? null,
      dayType,
      clockInMode,
      blockReason,
      appliedPolicy,
    };
  }

  private async findApprovedLeaveForDate(userId: string, workDate: Date) {
    const leaves = await this.prisma.leaveRequest.findMany({
      where: {
        employeeId: userId,
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: workDate },
        endDate: { gte: workDate },
      },
      select: {
        id: true,
        durationType: true,
        leaveType: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (leaves.length === 0) return null;
    const leave =
      leaves.find((l) => l.durationType === LeaveDurationType.FULL_DAY) ?? leaves[0];
    return {
      id: leave.id,
      durationType: leave.durationType,
      leaveTypeName: leave.leaveType.name,
    };
  }

  async clockIn(userId: string, notes?: string) {
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance clock-in is not enabled for your role');
    }

    const workDateStr = this.getTodayDateStr(effectiveTimezone);
    const workDate = this.calculator.parseUtcDate(workDateStr);
    const [existing, dayContext] = await Promise.all([
      this.prisma.attendanceRecord.findUnique({
        where: { userId_workDate: { userId, workDate } },
      }),
      this.resolveDayContext(userId, workDate),
    ]);

    if (dayContext.clockInMode === 'BLOCKED') {
      throw new BadRequestError(dayContext.blockReason ?? 'Clock-in is not allowed today');
    }

    if (existing?.clockInAt) {
      throw new BadRequestError('You have already clocked in today');
    }

    const now = new Date();
    const isNonWorkingOvertime =
      dayContext.dayType === 'HOLIDAY' || dayContext.dayType === 'WEEKEND';
    const metrics = this.calculator.calculateAttendanceMetrics({
      workDate: workDateStr,
      clockInAt: now,
      clockOutAt: null,
      breaks: [],
      shift,
    });
    const status = isNonWorkingOvertime ? AttendanceStatus.PRESENT : metrics.status;
    const lateMinutes = isNonWorkingOvertime ? 0 : metrics.lateMinutes;

    const record = await this.prisma.attendanceRecord.upsert({
      where: { userId_workDate: { userId, workDate } },
      update: {
        clockInAt: now,
        status,
        lateMinutes,
        notes: notes ?? existing?.notes,
      },
      create: {
        userId,
        workDate,
        clockInAt: now,
        status,
        lateMinutes,
        notes,
      },
      include: { breaks: { orderBy: { startAt: 'asc' } } },
    });

    return { record };
  }

  async startBreak(userId: string, breakType: BreakType = BreakType.SHORT) {
    const { eligible, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const workDate = this.calculator.parseUtcDate(this.getTodayDateStr(effectiveTimezone));
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { userId_workDate: { userId, workDate } },
      include: { breaks: true },
    });

    if (!record?.clockInAt) {
      throw new BadRequestError('Please clock in before starting a break');
    }
    if (record.clockOutAt) {
      throw new BadRequestError('Cannot start a break after clocking out');
    }
    if (record.breaks.some((b) => !b.endAt)) {
      throw new BadRequestError('A break is already in progress');
    }

    const brk = await this.prisma.attendanceBreak.create({
      data: {
        attendanceId: record.id,
        startAt: new Date(),
        breakType,
      },
    });

    return { break: brk };
  }

  async endBreak(userId: string) {
    const { eligible, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const workDate = this.calculator.parseUtcDate(this.getTodayDateStr(effectiveTimezone));
    const [record, approvedLeave] = await Promise.all([
      this.prisma.attendanceRecord.findUnique({
        where: { userId_workDate: { userId, workDate } },
        include: { breaks: { orderBy: { startAt: 'asc' } } },
      }),
      this.findApprovedLeaveForDate(userId, workDate),
    ]);

    if (!record?.clockInAt) {
      throw new BadRequestError('No active clock-in found for today');
    }

    const activeBreak = record.breaks.find((b) => !b.endAt);
    if (!activeBreak) {
      throw new BadRequestError('No active break to end');
    }

    const now = new Date();
    const durationMinutes = Math.max(
      0,
      Math.round((now.getTime() - activeBreak.startAt.getTime()) / 60_000),
    );

    const updatedBreak = await this.prisma.$transaction(async (tx) => {
      const closed = await tx.attendanceBreak.update({
        where: { id: activeBreak.id },
        data: { endAt: now, durationMinutes },
      });

      const allBreaks = await tx.attendanceBreak.findMany({
        where: { attendanceId: record.id },
      });
      const totalBreakMinutes = allBreaks.reduce((sum, b) => sum + b.durationMinutes, 0);

      await tx.attendanceRecord.update({
        where: { id: record.id },
        data: { totalBreakMinutes },
      });

      return closed;
    });

    return { break: updatedBreak };
  }

  async clockOut(userId: string, notes?: string) {
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const workDateStr = this.getTodayDateStr(effectiveTimezone);
    const workDate = this.calculator.parseUtcDate(workDateStr);
    const [record, dayContext] = await Promise.all([
      this.prisma.attendanceRecord.findUnique({
        where: { userId_workDate: { userId, workDate } },
        include: { breaks: { orderBy: { startAt: 'asc' } } },
      }),
      this.resolveDayContext(userId, workDate),
    ]);

    if (!record?.clockInAt) {
      throw new BadRequestError('You must clock in before clocking out');
    }
    if (record.clockOutAt) {
      throw new BadRequestError('You have already clocked out today');
    }

    const now = new Date();
    const clockInAt = record.clockInAt;

    const updated = await this.prisma.$transaction(async (tx) => {
      const openBreak = record.breaks.find((b) => !b.endAt);
      if (openBreak) {
        const durationMinutes = Math.max(
          0,
          Math.round((now.getTime() - openBreak.startAt.getTime()) / 60_000),
        );
        await tx.attendanceBreak.update({
          where: { id: openBreak.id },
          data: { endAt: now, durationMinutes },
        });
      }

      const finalBreaks = await tx.attendanceBreak.findMany({
        where: { attendanceId: record.id },
        orderBy: { startAt: 'asc' },
      });

      const metrics = this.calculator.calculateAttendanceMetrics({
        workDate: workDateStr,
        clockInAt,
        clockOutAt: now,
        breaks: finalBreaks.map((b) => ({ startAt: b.startAt, endAt: b.endAt })),
        shift,
      });

      const isNonWorkingOvertime =
        dayContext.dayType === 'HOLIDAY' || dayContext.dayType === 'WEEKEND';
      const overtimeMinutes = isNonWorkingOvertime
        ? metrics.totalWorkingMinutes
        : metrics.overtimeMinutes;
      const autoApproveOvertime =
        isNonWorkingOvertime &&
        dayContext.appliedPolicy === NonWorkingDayClockInPolicy.ALLOW_AS_OVERTIME;

      let overtimeStatus: OvertimeStatus = OvertimeStatus.NONE;
      let approvedOvertimeMinutes = 0;
      if (overtimeMinutes > 0) {
        if (autoApproveOvertime) {
          overtimeStatus = OvertimeStatus.APPROVED;
          approvedOvertimeMinutes = overtimeMinutes;
        } else {
          overtimeStatus = OvertimeStatus.PENDING;
        }
      }

      return tx.attendanceRecord.update({
        where: { id: record.id },
        data: {
          clockOutAt: now,
          totalBreakMinutes: metrics.totalBreakMinutes,
          totalWorkingMinutes: metrics.totalWorkingMinutes,
          overtimeMinutes,
          lateMinutes: isNonWorkingOvertime ? 0 : metrics.lateMinutes,
          earlyDepartureMinutes: isNonWorkingOvertime ? 0 : metrics.earlyDepartureMinutes,
          overtimeStatus,
          approvedOvertimeMinutes,
          status: isNonWorkingOvertime ? AttendanceStatus.PRESENT : metrics.status,
          notes: notes ?? record.notes,
        },
        include: { breaks: { orderBy: { startAt: 'asc' } } },
      });
    });

    return { record: updated };
  }

  async getHistory(userId: string, from?: string, to?: string, limit = 30) {
    const { eligible } = await this.getEligibleContext(userId);
    const where: {
      userId: string;
      workDate?: { gte?: Date; lte?: Date };
    } = { userId };

    if (from || to) {
      where.workDate = {};
      if (from) where.workDate.gte = this.calculator.parseUtcDate(from);
      if (to) where.workDate.lte = this.calculator.parseUtcDate(to);
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      include: { breaks: { orderBy: { startAt: 'asc' } } },
      orderBy: { workDate: 'desc' },
      take: limit,
    });

    const summary = records.reduce(
      (acc, r) => {
        acc.totalDays += 1;
        if (r.status === 'LATE') acc.lateDays += 1;
        if (r.clockInAt) acc.presentDays += 1;
        acc.totalWorkingMinutes += r.totalWorkingMinutes;
        acc.totalOvertimeMinutes += r.overtimeMinutes;
        acc.totalBreakMinutes += r.totalBreakMinutes;
        acc.totalLateMinutes += r.lateMinutes;
        return acc;
      },
      {
        totalDays: 0,
        presentDays: 0,
        lateDays: 0,
        totalWorkingMinutes: 0,
        totalOvertimeMinutes: 0,
        totalBreakMinutes: 0,
        totalLateMinutes: 0,
      },
    );

    return { eligible, records, summary };
  }

  async requestCorrection(userId: string, dto: CreateCorrectionDto) {
    const { eligible } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance corrections are not enabled for your role');
    }

    const workDate = this.calculator.parseUtcDate(dto.workDate);
    const existingRecord = await this.prisma.attendanceRecord.findUnique({
      where: { userId_workDate: { userId, workDate } },
      select: { id: true },
    });

    const correction = await this.prisma.attendanceCorrection.create({
      data: {
        userId,
        attendanceId: existingRecord?.id ?? null,
        workDate,
        requestedClockInAt: dto.requestedClockInAt ? new Date(dto.requestedClockInAt) : null,
        requestedClockOutAt: dto.requestedClockOutAt ? new Date(dto.requestedClockOutAt) : null,
        reason: dto.reason,
      },
    });

    return { correction };
  }

  async getMyCorrections(userId: string) {
    const corrections = await this.prisma.attendanceCorrection.findMany({
      where: { userId },
      include: { reviewer: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return { corrections };
  }
}
