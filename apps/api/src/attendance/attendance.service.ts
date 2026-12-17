import { Injectable, Optional } from '@nestjs/common';
import {
  AttendanceStatus,
  BreakType,
  LeaveDurationType,
  LeaveRequestStatus,
  NonWorkingDayClockInPolicy,
  OvertimeStatus,
  Prisma,
  ShiftConfig,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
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
  shiftType: 'FIXED',
  clockOutUndoMinutes: 15,
  allowMultipleSessions: false,
  maxSessionGapMinutes: 360,
  maxOpenShiftHours: null as number | null,
  isDefault: true,
};

type RecordWithDetails = Prisma.AttendanceRecordGetPayload<{
  include: {
    breaks: { orderBy: { startAt: 'asc' } };
    sessions: { orderBy: { clockInAt: 'asc' } };
  };
}>;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: TimesheetCalculatorService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  private getTodayDateStr(timezone?: string | null, now = new Date()): string {
    return this.calculator.formatDateInTimezone(now, timezone);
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
        email: true,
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

  private evaluateOpenRecordStaleness(
    record: { workDate: Date; clockInAt: Date | null },
    shift: ShiftConfig,
    timezone: string | null | undefined,
    now: Date,
  ) {
    const workDateStr = this.calculator.formatUtcDate(record.workDate);
    const { shiftEndUtc, maxOpenHours } = this.calculator.getShiftWindow(
      workDateStr,
      shift,
      timezone,
    );
    const anchor = record.clockInAt ?? now;
    const maxOpenEndUtc = new Date(anchor.getTime() + maxOpenHours * 3_600_000);

    const nextWorkDateStr = this.calculator.addDaysToDateStr(workDateStr, 1);
    const { shiftStartUtc: nextShiftStartUtc } = this.calculator.getShiftWindow(
      nextWorkDateStr,
      shift,
      timezone,
    );
    // Next shift clock-in window opens 2 hours before scheduled start
    const nextShiftWindowOpenUtc = new Date(nextShiftStartUtc.getTime() - 2 * 3_600_000);

    const isExpired = now.getTime() > maxOpenEndUtc.getTime();
    const nextShiftOpened = now.getTime() >= nextShiftWindowOpenUtc.getTime();

    return {
      workDateStr,
      shiftEndUtc,
      maxOpenEndUtc,
      maxOpenHours,
      isExpired,
      nextShiftOpened,
      isStale: isExpired || nextShiftOpened,
    };
  }

  private async findActiveOrTodayRecord(
    userId: string,
    shift: ShiftConfig,
    timezone: string | null | undefined,
    now: Date,
  ): Promise<{
    record: RecordWithDetails | null;
    workDateStr: string;
    workDate: Date;
    isOvernightActive: boolean;
    staleOpenRecord: RecordWithDetails | null;
  }> {
    const todayDateStr = this.getTodayDateStr(timezone, now);
    const resolvedWorkDateStr = this.calculator.resolveShiftWorkDate(now, shift, timezone);
    const resolvedWorkDate = this.calculator.parseUtcDate(resolvedWorkDateStr);

    const openRecord = await this.prisma.attendanceRecord.findFirst({
      where: {
        userId,
        clockInAt: { not: null },
        clockOutAt: null,
      },
      include: {
        breaks: { orderBy: { startAt: 'asc' } },
        sessions: { orderBy: { clockInAt: 'asc' } },
      },
      orderBy: { clockInAt: 'desc' },
    });

    if (openRecord) {
      const staleness = this.evaluateOpenRecordStaleness(openRecord, shift, timezone, now);
      if (!staleness.isStale) {
        return {
          record: openRecord,
          workDateStr: staleness.workDateStr,
          workDate: openRecord.workDate,
          isOvernightActive: staleness.workDateStr !== todayDateStr,
          staleOpenRecord: null,
        };
      }

      // Open record is stale; return resolved workDate record if one exists, plus stale reference
      const todayRecord =
        staleness.workDateStr === resolvedWorkDateStr
          ? openRecord
          : await this.prisma.attendanceRecord.findUnique({
              where: { userId_workDate: { userId, workDate: resolvedWorkDate } },
              include: {
                breaks: { orderBy: { startAt: 'asc' } },
                sessions: { orderBy: { clockInAt: 'asc' } },
              },
            });

      return {
        record: todayRecord?.id === openRecord.id ? null : todayRecord,
        workDateStr: resolvedWorkDateStr,
        workDate: resolvedWorkDate,
        isOvernightActive: false,
        staleOpenRecord: openRecord,
      };
    }

    const record = await this.prisma.attendanceRecord.findUnique({
      where: { userId_workDate: { userId, workDate: resolvedWorkDate } },
      include: {
        breaks: { orderBy: { startAt: 'asc' } },
        sessions: { orderBy: { clockInAt: 'asc' } },
      },
    });

    return {
      record,
      workDateStr: resolvedWorkDateStr,
      workDate: resolvedWorkDate,
      isOvernightActive: false,
      staleOpenRecord: null,
    };
  }

  async autoCloseStaleRecord(
    tx: Prisma.TransactionClient,
    staleRecord: RecordWithDetails,
    shift: ShiftConfig,
    timezone: string | null | undefined,
    trigger: 'NEW_SHIFT_CLOCK_IN' | 'SCHEDULED_SWEEP',
    actor?: { actorId?: string; actorEmail?: string },
    now = new Date(),
  ) {
    const workDateStr = this.calculator.formatUtcDate(staleRecord.workDate);
    const { shiftEndUtc, maxOpenHours } = this.calculator.getShiftWindow(
      workDateStr,
      shift,
      timezone,
    );
    const firstClockIn = staleRecord.clockInAt ?? now;
    const maxOpenEndUtc = new Date(firstClockIn.getTime() + maxOpenHours * 3_600_000);
    const rawCloseAt = new Date(
      Math.min(shiftEndUtc.getTime(), maxOpenEndUtc.getTime(), now.getTime()),
    );
    const closeAt = rawCloseAt.getTime() < firstClockIn.getTime() ? now : rawCloseAt;

    const openBreak = staleRecord.breaks.find((b) => !b.endAt);
    if (openBreak) {
      const breakEnd = closeAt.getTime() < openBreak.startAt.getTime() ? openBreak.startAt : closeAt;
      const durationMinutes = Math.max(
        0,
        Math.round((breakEnd.getTime() - openBreak.startAt.getTime()) / 60_000),
      );
      await tx.attendanceBreak.update({
        where: { id: openBreak.id },
        data: { endAt: breakEnd, durationMinutes },
      });
    }

    const openSessions = staleRecord.sessions.filter((s) => !s.clockOutAt);
    for (const s of openSessions) {
      const sessEnd = closeAt.getTime() < s.clockInAt.getTime() ? s.clockInAt : closeAt;
      const durationMinutes = Math.max(
        0,
        Math.round((sessEnd.getTime() - s.clockInAt.getTime()) / 60_000),
      );
      await tx.attendanceSession.update({
        where: { id: s.id },
        data: {
          clockOutAt: sessEnd,
          durationMinutes,
          autoClosedReason: 'MISSED_CLOCK_OUT',
        },
      });
    }

    const [finalBreaks, finalSessions] = await Promise.all([
      tx.attendanceBreak.findMany({
        where: { attendanceId: staleRecord.id },
        orderBy: { startAt: 'asc' },
      }),
      tx.attendanceSession.findMany({
        where: { attendanceId: staleRecord.id },
        orderBy: { clockInAt: 'asc' },
      }),
    ]);

    const metrics = this.calculator.calculateAttendanceMetrics({
      workDate: workDateStr,
      clockInAt: firstClockIn,
      clockOutAt: closeAt,
      breaks: finalBreaks.map((b) => ({ startAt: b.startAt, endAt: b.endAt })),
      sessions:
        finalSessions.length > 0
          ? finalSessions.map((s) => ({ clockInAt: s.clockInAt, clockOutAt: s.clockOutAt }))
          : undefined,
      shift,
      timezone,
    });

    const updated = await tx.attendanceRecord.update({
      where: { id: staleRecord.id },
      data: {
        clockOutAt: closeAt,
        totalBreakMinutes: metrics.totalBreakMinutes,
        totalWorkingMinutes: metrics.totalWorkingMinutes,
        overtimeMinutes: metrics.overtimeMinutes,
        lateMinutes: metrics.lateMinutes,
        earlyDepartureMinutes: metrics.earlyDepartureMinutes,
        overtimeStatus: metrics.overtimeMinutes > 0 ? OvertimeStatus.PENDING : OvertimeStatus.NONE,
        approvedOvertimeMinutes: 0,
        status: metrics.status,
        autoClosedReason: 'MISSED_CLOCK_OUT',
        pendingHrApproval: true,
      },
    });

    await this.audit?.log({
      scope: trigger === 'SCHEDULED_SWEEP' ? 'SYSTEM' : 'COMPANY',
      actorId: actor?.actorId,
      actorEmail: actor?.actorEmail,
      action: 'ATTENDANCE_AUTO_CLOSED_MISSED_OUT',
      entityType: 'AttendanceRecord',
      entityId: staleRecord.id,
      before: {
        workDate: workDateStr,
        clockInAt: staleRecord.clockInAt,
        clockOutAt: null,
      },
      after: {
        workDate: workDateStr,
        clockOutAt: closeAt,
        autoClosedReason: 'MISSED_CLOCK_OUT',
        pendingHrApproval: true,
        trigger,
      },
    });

    return updated;
  }

  async getToday(userId: string) {
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    const now = new Date();

    const { record, workDateStr, workDate, isOvernightActive } =
      await this.findActiveOrTodayRecord(userId, shift, effectiveTimezone, now);
    const dayContext = await this.resolveDayContext(userId, workDate);

    const activeBreak = record?.breaks.find((b) => !b.endAt) ?? null;

    let liveWorkingMinutes = record?.totalWorkingMinutes ?? 0;
    let liveBreakMinutes = record?.totalBreakMinutes ?? 0;
    if (record?.clockInAt && !record.clockOutAt) {
      const closedBreakMins = record.breaks.reduce((sum, b) => sum + b.durationMinutes, 0);
      const openBreakMins = activeBreak
        ? Math.max(0, Math.round((now.getTime() - activeBreak.startAt.getTime()) / 60_000))
        : 0;
      liveBreakMinutes = closedBreakMins + openBreakMins;

      let grossMins: number;
      if (record.sessions && record.sessions.length > 0) {
        grossMins = record.sessions.reduce((sum, s) => {
          const end = s.clockOutAt ?? now;
          return sum + Math.max(0, Math.round((end.getTime() - s.clockInAt.getTime()) / 60_000));
        }, 0);
      } else {
        grossMins = Math.max(0, Math.round((now.getTime() - record.clockInAt.getTime()) / 60_000));
      }
      liveWorkingMinutes = Math.max(0, grossMins - liveBreakMinutes);
    }

    const undoWindowMs = (shift.clockOutUndoMinutes ?? 15) * 60_000;
    let canUndoClockOut = false;
    let undoDeadlineAt: string | null = null;
    if (
      record?.clockOutAt &&
      !record.autoClosedReason &&
      !record.pendingHrApproval &&
      undoWindowMs > 0
    ) {
      const deadlineMs = record.clockOutAt.getTime() + undoWindowMs;
      if (now.getTime() <= deadlineMs) {
        canUndoClockOut = true;
        undoDeadlineAt = new Date(deadlineMs).toISOString();
      }
    }

    let canResumeSession = false;
    let resumeBlockedReason: string | null = null;
    if (record?.clockOutAt && !record.pendingHrApproval && shift.allowMultipleSessions) {
      const gapMins = Math.max(
        0,
        Math.round((now.getTime() - record.clockOutAt.getTime()) / 60_000),
      );
      if (gapMins <= (shift.maxSessionGapMinutes ?? 360)) {
        canResumeSession = true;
      } else {
        resumeBlockedReason = `Gap since last clock-out exceeds ${Math.round((shift.maxSessionGapMinutes ?? 360) / 60)}h limit.`;
      }
    }

    const scheduledHours = this.calculator.getScheduledShiftDurationHours(shift);

    return {
      eligible,
      workDate: workDateStr,
      isOvernightActive,
      canUndoClockOut,
      undoDeadlineAt,
      canResumeSession,
      resumeBlockedReason,
      pendingHrApproval: record?.pendingHrApproval ?? false,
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
        shiftType: shift.shiftType,
        clockOutUndoMinutes: shift.clockOutUndoMinutes,
        allowMultipleSessions: shift.allowMultipleSessions,
        maxSessionGapMinutes: shift.maxSessionGapMinutes,
        maxOpenShiftHours: shift.maxOpenShiftHours,
        scheduledHours,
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
    const { user, eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance clock-in is not enabled for your role');
    }

    const now = new Date();
    const workDateStr = this.calculator.resolveShiftWorkDate(now, shift, effectiveTimezone);
    const workDate = this.calculator.parseUtcDate(workDateStr);
    const dayContext = await this.resolveDayContext(userId, workDate);

    if (dayContext.clockInMode === 'BLOCKED') {
      throw new BadRequestError(dayContext.blockReason ?? 'Clock-in is not allowed today');
    }

    try {
      const record = await this.prisma.$transaction(async (tx) => {
        // 1. Check any open attendance record for this user
        const openRecord = await tx.attendanceRecord.findFirst({
          where: { userId, clockInAt: { not: null }, clockOutAt: null },
          include: {
            breaks: { orderBy: { startAt: 'asc' } },
            sessions: { orderBy: { clockInAt: 'asc' } },
          },
          orderBy: { clockInAt: 'desc' },
        });

        if (openRecord) {
          const staleness = this.evaluateOpenRecordStaleness(
            openRecord,
            shift,
            effectiveTimezone,
            now,
          );
          if (!staleness.isStale) {
            throw new BadRequestError('You have already clocked in for your active shift');
          }
          // New shift's clock-in always wins: auto-close the stale session as MISSED_CLOCK_OUT
          await this.autoCloseStaleRecord(
            tx,
            openRecord,
            shift,
            effectiveTimezone,
            'NEW_SHIFT_CLOCK_IN',
            { actorId: user.id, actorEmail: user.email },
            now,
          );
        }

        // 2. Check existing record for resolved workDate
        const existing = await tx.attendanceRecord.findUnique({
          where: { userId_workDate: { userId, workDate } },
          include: {
            breaks: { orderBy: { startAt: 'asc' } },
            sessions: { orderBy: { clockInAt: 'asc' } },
          },
        });

        if (existing?.clockInAt) {
          if (!existing.clockOutAt) {
            throw new BadRequestError('You have already clocked in today');
          }
          if (existing.pendingHrApproval) {
            throw new BadRequestError(
              'This shift was auto-closed and is pending HR approval. Please contact HR or submit a correction.',
            );
          }
          if (!shift.allowMultipleSessions) {
            const undoHint =
              shift.clockOutUndoMinutes > 0
                ? ` Use Undo Clock-Out within ${shift.clockOutUndoMinutes} minutes if you clocked out by mistake, or request an attendance correction.`
                : ' Please submit an attendance correction if you clocked out by mistake.';
            throw new BadRequestError(`You have already completed this shift.${undoHint}`);
          }

          // Multi-session allowed (SPLIT / FLEXIBLE): enforce max gap between sessions
          const gapMinutes = Math.max(
            0,
            Math.round((now.getTime() - existing.clockOutAt.getTime()) / 60_000),
          );
          const maxGap = shift.maxSessionGapMinutes ?? 360;
          if (gapMinutes > maxGap) {
            throw new BadRequestError(
              `Cannot resume shift after a gap exceeding ${Math.round(maxGap / 60)} hours. Please contact HR or submit an attendance correction.`,
            );
          }

          await tx.attendanceSession.create({
            data: {
              attendanceId: existing.id,
              userId,
              clockInAt: now,
              notes,
            },
          });

          const resumed = await tx.attendanceRecord.update({
            where: { id: existing.id },
            data: {
              clockOutAt: null,
              notes: notes ?? existing.notes,
            },
            include: {
              breaks: { orderBy: { startAt: 'asc' } },
              sessions: { orderBy: { clockInAt: 'asc' } },
            },
          });

          await this.audit?.log({
            actorId: user.id,
            actorEmail: user.email,
            action: 'ATTENDANCE_SESSION_RESUMED',
            entityType: 'AttendanceRecord',
            entityId: existing.id,
            before: { clockOutAt: existing.clockOutAt },
            after: { resumedAt: now, gapMinutes },
          });

          return resumed;
        }

        // 3. Brand new shift clock-in
        const isNonWorkingOvertime =
          dayContext.dayType === 'HOLIDAY' || dayContext.dayType === 'WEEKEND';
        const metrics = this.calculator.calculateAttendanceMetrics({
          workDate: workDateStr,
          clockInAt: now,
          clockOutAt: null,
          breaks: [],
          shift,
          timezone: effectiveTimezone,
        });
        const status = isNonWorkingOvertime ? AttendanceStatus.PRESENT : metrics.status;
        const lateMinutes = isNonWorkingOvertime ? 0 : metrics.lateMinutes;

        const created = await tx.attendanceRecord.upsert({
          where: { userId_workDate: { userId, workDate } },
          update: {
            clockInAt: now,
            clockOutAt: null,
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
        });

        await tx.attendanceSession.create({
          data: {
            attendanceId: created.id,
            userId,
            clockInAt: now,
            notes,
          },
        });

        return tx.attendanceRecord.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            breaks: { orderBy: { startAt: 'asc' } },
            sessions: { orderBy: { clockInAt: 'asc' } },
          },
        });
      });

      return { record };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestError('You already have an active open attendance session');
      }
      throw err;
    }
  }

  async startBreak(userId: string, breakType: BreakType = BreakType.SHORT) {
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const { record } = await this.findActiveOrTodayRecord(
      userId,
      shift,
      effectiveTimezone,
      new Date(),
    );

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
    const { eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const { record } = await this.findActiveOrTodayRecord(
      userId,
      shift,
      effectiveTimezone,
      new Date(),
    );

    if (!record?.clockInAt) {
      throw new BadRequestError('No active clock-in found');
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

    const now = new Date();
    const { record, workDateStr, workDate } = await this.findActiveOrTodayRecord(
      userId,
      shift,
      effectiveTimezone,
      now,
    );

    if (!record?.clockInAt) {
      throw new BadRequestError('You must clock in before clocking out');
    }
    if (record.clockOutAt) {
      throw new BadRequestError('You have already clocked out');
    }

    const dayContext = await this.resolveDayContext(userId, workDate);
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

      const openSession = record.sessions.find((s) => !s.clockOutAt);
      if (openSession) {
        const sessDuration = Math.max(
          0,
          Math.round((now.getTime() - openSession.clockInAt.getTime()) / 60_000),
        );
        await tx.attendanceSession.update({
          where: { id: openSession.id },
          data: {
            clockOutAt: now,
            durationMinutes: sessDuration,
            notes: notes ?? openSession.notes,
          },
        });
      } else if (record.sessions.length === 0) {
        const sessDuration = Math.max(
          0,
          Math.round((now.getTime() - clockInAt.getTime()) / 60_000),
        );
        await tx.attendanceSession.create({
          data: {
            attendanceId: record.id,
            userId,
            clockInAt,
            clockOutAt: now,
            durationMinutes: sessDuration,
            notes: notes ?? record.notes,
          },
        });
      }

      const [finalBreaks, finalSessions] = await Promise.all([
        tx.attendanceBreak.findMany({
          where: { attendanceId: record.id },
          orderBy: { startAt: 'asc' },
        }),
        tx.attendanceSession.findMany({
          where: { attendanceId: record.id },
          orderBy: { clockInAt: 'asc' },
        }),
      ]);

      const metrics = this.calculator.calculateAttendanceMetrics({
        workDate: workDateStr,
        clockInAt,
        clockOutAt: now,
        breaks: finalBreaks.map((b) => ({ startAt: b.startAt, endAt: b.endAt })),
        sessions:
          finalSessions.length > 0
            ? finalSessions.map((s) => ({ clockInAt: s.clockInAt, clockOutAt: s.clockOutAt }))
            : undefined,
        shift,
        timezone: effectiveTimezone,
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
        include: {
          breaks: { orderBy: { startAt: 'asc' } },
          sessions: { orderBy: { clockInAt: 'asc' } },
        },
      });
    });

    return { record: updated };
  }

  async undoClockOut(userId: string) {
    const { user, eligible, shift, effectiveTimezone } = await this.getEligibleContext(userId);
    if (!eligible) {
      throw new ForbiddenError('Personal attendance is not enabled for your role');
    }

    const now = new Date();
    const { record } = await this.findActiveOrTodayRecord(userId, shift, effectiveTimezone, now);

    if (!record?.clockOutAt) {
      throw new BadRequestError('No recent clock-out found to undo');
    }
    if (record.autoClosedReason || record.pendingHrApproval) {
      throw new BadRequestError(
        'Auto-closed shifts cannot be undone. Please submit an attendance correction for HR approval.',
      );
    }

    const undoMinutes = shift.clockOutUndoMinutes ?? 15;
    if (undoMinutes <= 0) {
      throw new BadRequestError('Clock-out undo is disabled for your shift');
    }

    const elapsedMs = now.getTime() - record.clockOutAt.getTime();
    if (elapsedMs > undoMinutes * 60_000) {
      throw new BadRequestError(
        `Undo window (${undoMinutes} minutes) has expired. Please submit an attendance correction request.`,
      );
    }

    const previousClockOutAt = record.clockOutAt;

    try {
      const reopened = await this.prisma.$transaction(async (tx) => {
        const lastSession = record.sessions[record.sessions.length - 1];
        if (lastSession) {
          await tx.attendanceSession.update({
            where: { id: lastSession.id },
            data: { clockOutAt: null, durationMinutes: 0 },
          });
        }

        return tx.attendanceRecord.update({
          where: { id: record.id },
          data: {
            clockOutAt: null,
            earlyDepartureMinutes: 0,
            overtimeMinutes: 0,
            overtimeStatus: OvertimeStatus.NONE,
            approvedOvertimeMinutes: 0,
            lastUndoAt: now,
          },
          include: {
            breaks: { orderBy: { startAt: 'asc' } },
            sessions: { orderBy: { clockInAt: 'asc' } },
          },
        });
      });

      await this.audit?.log({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ATTENDANCE_CLOCK_OUT_UNDO',
        entityType: 'AttendanceRecord',
        entityId: record.id,
        before: { clockOutAt: previousClockOutAt },
        after: { reopenedAt: now },
      });

      return { record: reopened };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestError('You already have another open attendance session');
      }
      throw err;
    }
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
      include: {
        breaks: { orderBy: { startAt: 'asc' } },
        sessions: { orderBy: { clockInAt: 'asc' } },
      },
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
