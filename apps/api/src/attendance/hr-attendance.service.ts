import { Injectable, Optional } from '@nestjs/common';
import {
  AttendanceCorrectionStatus,
  AttendanceStatus,
  OvertimeStatus,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { BadRequestError, NotFoundError } from '../utils/errors';
import {
  ApproveMissedClockOutDto,
  UpdateUserAttendanceConfigDto,
  UpsertShiftDto,
} from './dto/attendance.dto';

@Injectable()
export class HrAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: TimesheetCalculatorService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  private async getWorkSchedule() {
    const schedule = await this.prisma.workSchedule.findFirst({
      where: { isDefault: true },
    });
    return {
      workingDays: schedule?.workingDays ?? [1, 2, 3, 4, 5],
      hoursPerDay: Number(schedule?.hoursPerDay ?? 8),
    };
  }

  async getDaily(
    dateInput?: string,
    departmentId?: string,
    statusFilter?: string,
    search?: string,
  ) {
    const dateStr = dateInput ?? this.calculator.formatUtcDate(new Date());
    const workDate = this.calculator.parseUtcDate(dateStr);
    const isoWeekday = this.calculator.getIsoWeekday(workDate);

    const [users, records, leaves, holiday, schedule] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          isActive: true,
          requiresAttendance: true,
          role: { not: UserRole.SUPER_ADMIN },
          ...(departmentId ? { departmentId } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          department: { select: { id: true, name: true } },
          shiftConfig: { select: { id: true, name: true, startTime: true, endTime: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { workDate },
        include: {
          breaks: true,
          sessions: { orderBy: { clockInAt: 'asc' } },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          status: 'APPROVED',
          startDate: { lte: workDate },
          endDate: { gte: workDate },
        },
        select: { employeeId: true, leaveType: { select: { name: true } } },
      }),
      this.prisma.holiday.findFirst({ where: { date: workDate } }),
      this.getWorkSchedule(),
    ]);

    const recordMap = new Map(records.map((r) => [r.userId, r]));
    const leaveMap = new Map(leaves.map((l) => [l.employeeId, l.leaveType.name]));
    const isWorkday = schedule.workingDays.includes(isoWeekday);

    const rows = users.map((u) => {
      const rec = recordMap.get(u.id) ?? null;
      const leaveName = leaveMap.get(u.id) ?? null;

      let derivedStatus: AttendanceStatus;
      if (rec) {
        derivedStatus = rec.status;
      } else if (holiday) {
        derivedStatus = AttendanceStatus.HOLIDAY;
      } else if (!isWorkday) {
        derivedStatus = AttendanceStatus.WEEKEND;
      } else if (leaveName) {
        derivedStatus = AttendanceStatus.ON_LEAVE;
      } else {
        derivedStatus = AttendanceStatus.ABSENT;
      }

      return {
        user: u,
        record: rec,
        leaveName,
        holidayName: holiday?.name ?? null,
        derivedStatus,
      };
    });

    const filtered = statusFilter && statusFilter !== 'ALL'
      ? rows.filter((r) => r.derivedStatus === statusFilter)
      : rows;

    return {
      date: dateStr,
      isWorkday,
      holidayName: holiday?.name ?? null,
      rows: filtered,
    };
  }

  async getOverview(dateInput?: string) {
    const daily = await this.getDaily(dateInput);
    const rows = daily.rows;

    let presentCount = 0;
    let lateCount = 0;
    let onLeaveCount = 0;
    let absentCount = 0;
    let totalWorkingMinutes = 0;
    let workedCount = 0;
    let totalOvertimeMinutes = 0;

    const absentEmployees: typeof rows = [];
    const lateAndEarly: typeof rows = [];

    for (const row of rows) {
      if (row.derivedStatus === AttendanceStatus.PRESENT) presentCount += 1;
      if (row.derivedStatus === AttendanceStatus.LATE) {
        presentCount += 1;
        lateCount += 1;
      }
      if (row.derivedStatus === AttendanceStatus.ON_LEAVE) onLeaveCount += 1;
      if (row.derivedStatus === AttendanceStatus.ABSENT) {
        absentCount += 1;
        absentEmployees.push(row);
      }

      if (row.record) {
        if (row.record.totalWorkingMinutes > 0) {
          totalWorkingMinutes += row.record.totalWorkingMinutes;
          workedCount += 1;
        }
        totalOvertimeMinutes += row.record.overtimeMinutes;
        if (row.record.lateMinutes > 0 || row.record.earlyDepartureMinutes > 0) {
          lateAndEarly.push(row);
        }
      }
    }

    lateAndEarly.sort(
      (a, b) =>
        (b.record?.lateMinutes ?? 0) +
        (b.record?.earlyDepartureMinutes ?? 0) -
        ((a.record?.lateMinutes ?? 0) + (a.record?.earlyDepartureMinutes ?? 0)),
    );

    return {
      date: daily.date,
      isWorkday: daily.isWorkday,
      holidayName: daily.holidayName,
      kpis: {
        totalEligible: rows.length,
        presentCount,
        lateCount,
        onLeaveCount,
        absentCount,
        avgWorkingMinutes: workedCount > 0 ? Math.round(totalWorkingMinutes / workedCount) : 0,
        totalOvertimeMinutes,
      },
      absentEmployees,
      lateAndEarly,
    };
  }

  async getMonthlyMatrix(monthInput?: string, departmentId?: string) {
    const now = new Date();
    const monthStr =
      monthInput ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const [year, month] = monthStr.split('-').map(Number);
    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const monthEnd = new Date(Date.UTC(year, month, 0));
    const daysInMonth = monthEnd.getUTCDate();
    const todayStr = this.calculator.formatUtcDate(now);

    const [users, records, holidays, leaves, schedule] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          isActive: true,
          requiresAttendance: true,
          role: { not: UserRole.SUPER_ADMIN },
          ...(departmentId ? { departmentId } : {}),
        },
        select: {
          id: true,
          name: true,
          department: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { workDate: { gte: monthStart, lte: monthEnd } },
        select: {
          userId: true,
          workDate: true,
          status: true,
          totalWorkingMinutes: true,
          overtimeMinutes: true,
        },
      }),
      this.prisma.holiday.findMany({
        where: { date: { gte: monthStart, lte: monthEnd } },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          status: 'APPROVED',
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
        },
        select: { employeeId: true, startDate: true, endDate: true },
      }),
      this.getWorkSchedule(),
    ]);

    const holidaySet = new Set(holidays.map((h) => this.calculator.formatUtcDate(h.date)));
    const workingSet = new Set(schedule.workingDays);

    const recMap = new Map<string, (typeof records)[number]>();
    for (const r of records) {
      recMap.set(`${r.userId}:${this.calculator.formatUtcDate(r.workDate)}`, r);
    }

    const leaveSet = new Set<string>();
    for (const lv of leaves) {
      const cur = new Date(lv.startDate.getTime());
      while (cur.getTime() <= lv.endDate.getTime()) {
        leaveSet.add(`${lv.employeeId}:${this.calculator.formatUtcDate(cur)}`);
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
    }

    const employees = users.map((u) => {
      let presentDays = 0;
      let lateDays = 0;
      let absentDays = 0;
      let totalWorkingMinutes = 0;
      let totalOvertimeMinutes = 0;

      const days = Array.from({ length: daysInMonth }, (_, idx) => {
        const dt = new Date(Date.UTC(year, month - 1, idx + 1));
        const dateStr = this.calculator.formatUtcDate(dt);
        const rec = recMap.get(`${u.id}:${dateStr}`);
        const isHoliday = holidaySet.has(dateStr);
        const isWorkday = workingSet.has(this.calculator.getIsoWeekday(dt));
        const isLeave = leaveSet.has(`${u.id}:${dateStr}`);

        let code = '—';
        if (rec) {
          code = rec.status === AttendanceStatus.LATE ? 'L' : 'P';
          presentDays += 1;
          if (rec.status === AttendanceStatus.LATE) lateDays += 1;
          totalWorkingMinutes += rec.totalWorkingMinutes;
          totalOvertimeMinutes += rec.overtimeMinutes;
        } else if (isHoliday) {
          code = 'H';
        } else if (!isWorkday) {
          code = 'W';
        } else if (isLeave) {
          code = 'LV';
        } else if (dateStr <= todayStr) {
          code = 'A';
          absentDays += 1;
        }

        return { date: dateStr, code };
      });

      return {
        user: u,
        days,
        summary: {
          presentDays,
          lateDays,
          absentDays,
          totalWorkingMinutes,
          totalOvertimeMinutes,
        },
      };
    });

    return { month: monthStr, daysInMonth, employees };
  }

  async getExceptions() {
    const [corrections, overtimeRecords, missedClockOutRecords] = await Promise.all([
      this.prisma.attendanceCorrection.findMany({
        where: { status: AttendanceCorrectionStatus.PENDING },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              department: { select: { name: true } },
            },
          },
          attendance: {
            select: { clockInAt: true, clockOutAt: true, totalBreakMinutes: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { overtimeMinutes: { gt: 0 } },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: [{ overtimeStatus: 'asc' }, { workDate: 'desc' }],
        take: 50,
      }),
      this.prisma.attendanceRecord.findMany({
        where: { pendingHrApproval: true },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              department: { select: { name: true } },
              shiftConfig: { select: { name: true, startTime: true, endTime: true } },
            },
          },
          sessions: { orderBy: { clockInAt: 'asc' } },
        },
        orderBy: { workDate: 'desc' },
        take: 50,
      }),
    ]);

    return { corrections, overtimeRecords, missedClockOutRecords };
  }

  async approveMissedClockOut(
    reviewerId: string,
    attendanceId: string,
    dto: ApproveMissedClockOutDto,
  ) {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
      include: {
        breaks: { orderBy: { startAt: 'asc' } },
        sessions: { orderBy: { clockInAt: 'asc' } },
        user: {
          select: {
            id: true,
            shiftConfigId: true,
            branch: { select: { timezone: true } },
          },
        },
      },
    });
    if (!record) {
      throw new NotFoundError('Attendance record not found');
    }
    if (!record.clockInAt) {
      throw new BadRequestError('Attendance record has no clock-in timestamp');
    }

    const shift =
      (record.user.shiftConfigId
        ? await this.prisma.shiftConfig.findUnique({ where: { id: record.user.shiftConfigId } })
        : null) ?? (await this.prisma.shiftConfig.findFirst({ where: { isDefault: true } }));

    if (!shift) {
      throw new BadRequestError('No ShiftConfig available to recalculate attendance');
    }

    const effectiveTimezone = record.user.branch?.timezone ?? shift.timezone;
    const workDateStr = this.calculator.formatUtcDate(record.workDate);
    const finalClockOut = dto.clockOutAt ? new Date(dto.clockOutAt) : record.clockOutAt;
    if (!finalClockOut || finalClockOut.getTime() < record.clockInAt.getTime()) {
      throw new BadRequestError('Valid clock-out timestamp after clock-in is required');
    }

    const previousClockOut = record.clockOutAt;

    const updated = await this.prisma.$transaction(async (tx) => {
      const lastSession = record.sessions[record.sessions.length - 1];
      if (lastSession) {
        const sessDuration = Math.max(
          0,
          Math.round((finalClockOut.getTime() - lastSession.clockInAt.getTime()) / 60_000),
        );
        await tx.attendanceSession.update({
          where: { id: lastSession.id },
          data: {
            clockOutAt: finalClockOut,
            durationMinutes: sessDuration,
            autoClosedReason: null,
          },
        });
      }

      const finalSessions = await tx.attendanceSession.findMany({
        where: { attendanceId: record.id },
        orderBy: { clockInAt: 'asc' },
      });

      const metrics = this.calculator.calculateAttendanceMetrics({
        workDate: workDateStr,
        clockInAt: record.clockInAt!,
        clockOutAt: finalClockOut,
        breaks: record.breaks.map((b) => ({ startAt: b.startAt, endAt: b.endAt })),
        sessions:
          finalSessions.length > 0
            ? finalSessions.map((s) => ({ clockInAt: s.clockInAt, clockOutAt: s.clockOutAt }))
            : undefined,
        shift,
        timezone: effectiveTimezone,
      });

      return tx.attendanceRecord.update({
        where: { id: record.id },
        data: {
          clockOutAt: finalClockOut,
          totalBreakMinutes: metrics.totalBreakMinutes,
          totalWorkingMinutes: metrics.totalWorkingMinutes,
          overtimeMinutes: metrics.overtimeMinutes,
          lateMinutes: metrics.lateMinutes,
          earlyDepartureMinutes: metrics.earlyDepartureMinutes,
          overtimeStatus:
            metrics.overtimeMinutes > 0 ? OvertimeStatus.PENDING : OvertimeStatus.NONE,
          status: metrics.status,
          pendingHrApproval: false,
          autoClosedReason: null,
          notes: dto.comment ? `${record.notes ? `${record.notes} | ` : ''}HR: ${dto.comment}` : record.notes,
        },
        include: {
          breaks: { orderBy: { startAt: 'asc' } },
          sessions: { orderBy: { clockInAt: 'asc' } },
        },
      });
    });

    await this.audit?.log({
      actorId: reviewerId,
      action: 'ATTENDANCE_HR_APPROVED_MISSED_OUT',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      before: { clockOutAt: previousClockOut, pendingHrApproval: record.pendingHrApproval },
      after: { clockOutAt: finalClockOut, pendingHrApproval: false, comment: dto.comment ?? null },
    });

    return { record: updated };
  }

  async decideCorrection(
    reviewerId: string,
    correctionId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment?: string,
  ) {
    const correction = await this.prisma.attendanceCorrection.findUnique({
      where: { id: correctionId },
      include: {
        user: {
          select: {
            id: true,
            shiftConfigId: true,
            branch: { select: { timezone: true } },
          },
        },
        attendance: { include: { breaks: true, sessions: true } },
      },
    });

    if (!correction) {
      throw new NotFoundError('Correction request not found');
    }
    if (correction.status !== AttendanceCorrectionStatus.PENDING) {
      throw new BadRequestError('Correction request has already been reviewed');
    }

    const shift =
      (correction.user.shiftConfigId
        ? await this.prisma.shiftConfig.findUnique({ where: { id: correction.user.shiftConfigId } })
        : null) ??
      (await this.prisma.shiftConfig.findFirst({ where: { isDefault: true } }));

    if (!shift) {
      throw new BadRequestError('No ShiftConfig available to recalculate attendance');
    }

    const workDateStr = this.calculator.formatUtcDate(correction.workDate);

    return this.prisma.$transaction(async (tx) => {
      if (decision === 'APPROVED') {
        const finalClockIn =
          correction.requestedClockInAt ?? correction.attendance?.clockInAt;
        const finalClockOut =
          correction.requestedClockOutAt ?? correction.attendance?.clockOutAt ?? null;

        if (!finalClockIn) {
          throw new BadRequestError('Cannot approve correction without a valid Clock In time');
        }

        const effectiveTimezone = correction.user.branch?.timezone ?? shift.timezone;
        const metrics = this.calculator.calculateAttendanceMetrics({
          workDate: workDateStr,
          clockInAt: finalClockIn,
          clockOutAt: finalClockOut,
          breaks: (correction.attendance?.breaks ?? []).map((b) => ({
            startAt: b.startAt,
            endAt: b.endAt,
          })),
          shift,
          timezone: effectiveTimezone,
        });

        await tx.attendanceRecord.upsert({
          where: {
            userId_workDate: { userId: correction.userId, workDate: correction.workDate },
          },
          update: {
            clockInAt: finalClockIn,
            clockOutAt: finalClockOut,
            totalBreakMinutes: metrics.totalBreakMinutes,
            totalWorkingMinutes: metrics.totalWorkingMinutes,
            overtimeMinutes: metrics.overtimeMinutes,
            lateMinutes: metrics.lateMinutes,
            earlyDepartureMinutes: metrics.earlyDepartureMinutes,
            overtimeStatus:
              metrics.overtimeMinutes > 0 ? OvertimeStatus.PENDING : OvertimeStatus.NONE,
            status: metrics.status,
            pendingHrApproval: false,
            autoClosedReason: null,
          },
          create: {
            userId: correction.userId,
            workDate: correction.workDate,
            clockInAt: finalClockIn,
            clockOutAt: finalClockOut,
            totalBreakMinutes: metrics.totalBreakMinutes,
            totalWorkingMinutes: metrics.totalWorkingMinutes,
            overtimeMinutes: metrics.overtimeMinutes,
            lateMinutes: metrics.lateMinutes,
            earlyDepartureMinutes: metrics.earlyDepartureMinutes,
            overtimeStatus:
              metrics.overtimeMinutes > 0 ? OvertimeStatus.PENDING : OvertimeStatus.NONE,
            status: metrics.status,
            pendingHrApproval: false,
          },
        });
      }

      const updated = await tx.attendanceCorrection.update({
        where: { id: correctionId },
        data: {
          status:
            decision === 'APPROVED'
              ? AttendanceCorrectionStatus.APPROVED
              : AttendanceCorrectionStatus.REJECTED,
          reviewerId,
          reviewComment: comment ?? null,
          reviewedAt: new Date(),
        },
      });

      await this.audit?.log({
        actorId: reviewerId,
        action: 'ATTENDANCE_HR_CORRECTION',
        entityType: 'AttendanceCorrection',
        entityId: correctionId,
        before: { status: correction.status },
        after: { decision, comment: comment ?? null, workDate: workDateStr },
      });

      return { correction: updated };
    });
  }

  async decideOvertime(
    attendanceId: string,
    decision: 'APPROVED' | 'REJECTED',
    approvedMinutes?: number,
  ) {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
    });
    if (!record) {
      throw new NotFoundError('Attendance record not found');
    }

    const finalApproved =
      decision === 'APPROVED'
        ? Math.min(record.overtimeMinutes, approvedMinutes ?? record.overtimeMinutes)
        : 0;

    const updated = await this.prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: {
        overtimeStatus:
          decision === 'APPROVED' ? OvertimeStatus.APPROVED : OvertimeStatus.REJECTED,
        approvedOvertimeMinutes: finalApproved,
      },
    });

    return { record: updated };
  }

  async getShiftsAndPolicies() {
    const [shifts, departments, users] = await Promise.all([
      this.prisma.shiftConfig.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.user.findMany({
        where: { isActive: true, role: { not: UserRole.SUPER_ADMIN } },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          requiresAttendance: true,
          shiftConfigId: true,
          department: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    return { shifts, departments, users };
  }

  async createShift(dto: UpsertShiftDto) {
    const allowMultipleSessions =
      dto.allowMultipleSessions ??
      (dto.shiftType === 'SPLIT' || dto.shiftType === 'FLEXIBLE');
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.shiftConfig.updateMany({ data: { isDefault: false } });
      }
      const shift = await tx.shiftConfig.create({
        data: {
          ...dto,
          allowMultipleSessions,
        },
      });
      return { shift };
    });
  }

  async updateShift(id: string, dto: Partial<UpsertShiftDto>) {
    const existing = await this.prisma.shiftConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Shift config not found');

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.shiftConfig.updateMany({
          where: { id: { not: id } },
          data: { isDefault: false },
        });
      }
      const shift = await tx.shiftConfig.update({ where: { id }, data: dto });
      return { shift };
    });
  }

  async updateUserConfig(userId: string, dto: UpdateUserAttendanceConfigDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.requiresAttendance !== undefined
          ? { requiresAttendance: dto.requiresAttendance }
          : {}),
        ...(dto.shiftConfigId !== undefined ? { shiftConfigId: dto.shiftConfigId } : {}),
      },
      select: {
        id: true,
        name: true,
        requiresAttendance: true,
        shiftConfigId: true,
      },
    });
    return { user };
  }

  async getReports(fromInput?: string, toInput?: string, departmentId?: string) {
    const now = new Date();
    const toStr = toInput ?? this.calculator.formatUtcDate(now);
    const fromDt = fromInput
      ? this.calculator.parseUtcDate(fromInput)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const toDt = this.calculator.parseUtcDate(toStr);

    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        workDate: { gte: fromDt, lte: toDt },
        ...(departmentId ? { user: { departmentId } } : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ workDate: 'desc' }],
    });

    const byEmployee = new Map<
      string,
      {
        userId: string;
        name: string;
        email: string;
        department: string;
        daysPresent: number;
        lateDays: number;
        totalWorkingMinutes: number;
        totalBreakMinutes: number;
        approvedOvertimeMinutes: number;
      }
    >();

    for (const r of records) {
      const cur = byEmployee.get(r.userId) ?? {
        userId: r.userId,
        name: r.user.name,
        email: r.user.email,
        department: r.user.department?.name ?? 'Unassigned',
        daysPresent: 0,
        lateDays: 0,
        totalWorkingMinutes: 0,
        totalBreakMinutes: 0,
        approvedOvertimeMinutes: 0,
      };
      if (r.clockInAt) cur.daysPresent += 1;
      if (r.status === AttendanceStatus.LATE) cur.lateDays += 1;
      cur.totalWorkingMinutes += r.totalWorkingMinutes;
      cur.totalBreakMinutes += r.totalBreakMinutes;
      cur.approvedOvertimeMinutes += r.approvedOvertimeMinutes;
      byEmployee.set(r.userId, cur);
    }

    return {
      from: this.calculator.formatUtcDate(fromDt),
      to: toStr,
      rows: Array.from(byEmployee.values()),
    };
  }
}
