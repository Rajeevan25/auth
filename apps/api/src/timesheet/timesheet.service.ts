import { Injectable } from '@nestjs/common';
import {
  Prisma,
  TimesheetApprovalAction,
  TimesheetPeriodType,
  TimesheetStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { CreateTimeEntryDto, UpdateTimeEntryDto } from './dto/timesheet.dto';
import { TimesheetCalculatorService } from './timesheet-calculator.service';

const LOCKED_STATUSES = new Set<TimesheetStatus>([
  TimesheetStatus.SUBMITTED,
  TimesheetStatus.APPROVED,
]);

@Injectable()
export class TimesheetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: TimesheetCalculatorService,
  ) {}

  private getMondayOfWeek(dateStr: string): string {
    const d = this.calculator.parseUtcDate(dateStr);
    const isoDay = this.calculator.getIsoWeekday(d); // 1=Mon..7=Sun
    d.setUTCDate(d.getUTCDate() - (isoDay - 1));
    return this.calculator.formatUtcDate(d);
  }

  private addDaysStr(dateStr: string, days: number): string {
    const d = this.calculator.parseUtcDate(dateStr);
    d.setUTCDate(d.getUTCDate() + days);
    return this.calculator.formatUtcDate(d);
  }

  private async ensureStarterProjectsForUser(userId: string) {
    const existingCount = await this.prisma.project.count();
    if (existingCount === 0) {
      await this.prisma.project.create({
        data: {
          code: 'CLD-CORE',
          name: 'Core Platform Delivery',
          clientName: 'Internal Product',
          isBillableDefault: true,
          tasks: {
            create: [
              { name: 'Feature Development', isBillable: true },
              { name: 'Code Review & QA', isBillable: true },
              { name: 'Bug Fixing', isBillable: true },
            ],
          },
        },
      });
      await this.prisma.project.create({
        data: {
          code: 'INT-OPS',
          name: 'Internal Operations & Meetings',
          clientName: 'Company',
          isBillableDefault: false,
          tasks: {
            create: [
              { name: 'Team Standup & Planning', isBillable: false },
              { name: 'Training & Documentation', isBillable: false },
            ],
          },
        },
      });
    }

    const membershipCount = await this.prisma.projectMember.count({
      where: { userId },
    });
    if (membershipCount === 0) {
      const activeProjects = await this.prisma.project.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      if (activeProjects.length > 0) {
        await this.prisma.projectMember.createMany({
          data: activeProjects.map((p) => ({
            projectId: p.id,
            userId,
            role: 'MEMBER',
          })),
          skipDuplicates: true,
        });
      }
    }
  }

  private async getWorkSchedule() {
    const schedule = await this.prisma.workSchedule.findFirst({
      where: { isDefault: true },
    });
    return {
      workingDays: schedule?.workingDays ?? [1, 2, 3, 4, 5],
      hoursPerDay: Number(schedule?.hoursPerDay ?? 8),
    };
  }

  private async getOrCreateWeeklyTimesheet(userId: string, workDateStr: string) {
    const weekStartStr = this.getMondayOfWeek(workDateStr);
    const weekEndStr = this.addDaysStr(weekStartStr, 6);
    const periodStart = this.calculator.parseUtcDate(weekStartStr);
    const periodEnd = this.calculator.parseUtcDate(weekEndStr);

    let timesheet = await this.prisma.timesheet.findUnique({
      where: {
        userId_periodStart_periodEnd: { userId, periodStart, periodEnd },
      },
    });

    if (!timesheet) {
      timesheet = await this.prisma.timesheet.create({
        data: {
          userId,
          periodType: TimesheetPeriodType.WEEKLY,
          periodStart,
          periodEnd,
          status: TimesheetStatus.DRAFT,
        },
      });
    }

    return { timesheet, weekStartStr, weekEndStr };
  }

  private async recalculateTimesheetTotals(
    tx: Prisma.TransactionClient,
    timesheetId: string,
  ) {
    const entries = await tx.timeEntry.findMany({
      where: { timesheetId },
      select: { totalMinutes: true, breakMinutes: true, isBillable: true },
    });
    const summary = this.calculator.summarizeTimesheetEntries(entries);
    return tx.timesheet.update({
      where: { id: timesheetId },
      data: summary,
    });
  }

  private async recalculateTaskActualHours(tx: Prisma.TransactionClient, taskId: string) {
    const agg = await tx.timeEntry.aggregate({
      where: { taskId },
      _sum: { totalMinutes: true },
    });
    const totalMinutes = agg._sum.totalMinutes ?? 0;
    await tx.projectTask.update({
      where: { id: taskId },
      data: { actualHours: Number((totalMinutes / 60).toFixed(2)) },
    });
  }

  async getMyProjects(userId: string) {
    await this.ensureStarterProjectsForUser(userId);

    const memberships = await this.prisma.projectMember.findMany({
      where: { userId, project: { isActive: true } },
      include: {
        project: {
          include: {
            tasks: {
              where: { isActive: true },
              orderBy: { name: 'asc' },
            },
          },
        },
      },
      orderBy: { project: { name: 'asc' } },
    });

    const groupedHours = await this.prisma.timeEntry.groupBy({
      by: ['projectId'],
      where: { userId },
      _sum: { totalMinutes: true },
    });
    const minutesByProject = new Map(
      groupedHours.map((g) => [g.projectId, g._sum.totalMinutes ?? 0]),
    );

    const projects = memberships.map((m) => ({
      ...m.project,
      memberRole: m.role,
      loggedMinutes: minutesByProject.get(m.project.id) ?? 0,
    }));

    return { projects };
  }

  async getWeekTimesheet(userId: string, weekStartInput?: string) {
    const todayStr = this.calculator.formatUtcDate(new Date());
    const targetDate = weekStartInput ?? todayStr;
    const { timesheet, weekStartStr, weekEndStr } = await this.getOrCreateWeeklyTimesheet(
      userId,
      targetDate,
    );

    const periodStart = this.calculator.parseUtcDate(weekStartStr);
    const periodEnd = this.calculator.parseUtcDate(weekEndStr);

    const [entries, schedule, holidays, leaves, attendanceRecords] = await Promise.all([
      this.prisma.timeEntry.findMany({
        where: { timesheetId: timesheet.id },
        include: {
          project: { select: { id: true, code: true, name: true } },
          task: { select: { id: true, name: true } },
        },
        orderBy: [{ workDate: 'asc' }, { startTime: 'asc' }],
      }),
      this.getWorkSchedule(),
      this.prisma.holiday.findMany({
        where: { date: { gte: periodStart, lte: periodEnd } },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          employeeId: userId,
          status: 'APPROVED',
          startDate: { lte: periodEnd },
          endDate: { gte: periodStart },
        },
        select: { startDate: true, endDate: true, durationType: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          userId,
          workDate: { gte: periodStart, lte: periodEnd },
        },
        select: { workDate: true, totalWorkingMinutes: true, totalBreakMinutes: true, status: true },
      }),
    ]);

    const holidayMap = new Map(
      holidays.map((h) => [this.calculator.formatUtcDate(h.date), h.name]),
    );
    const leaveDates = new Set<string>();
    for (const lv of leaves) {
      const cur = new Date(lv.startDate.getTime());
      while (cur.getTime() <= lv.endDate.getTime()) {
        leaveDates.add(this.calculator.formatUtcDate(cur));
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
    }

    const attendanceMap = new Map(
      attendanceRecords.map((a) => [this.calculator.formatUtcDate(a.workDate), a]),
    );

    const loggedMinutesByDate = new Map<string, number>();
    for (const entry of entries) {
      const d = this.calculator.formatUtcDate(entry.workDate);
      loggedMinutesByDate.set(d, (loggedMinutesByDate.get(d) ?? 0) + entry.totalMinutes);
    }

    const workingSet = new Set(schedule.workingDays);
    const days = Array.from({ length: 7 }, (_, i) => {
      const dateStr = this.addDaysStr(weekStartStr, i);
      const dateObj = this.calculator.parseUtcDate(dateStr);
      const isoDay = this.calculator.getIsoWeekday(dateObj);
      const dayEntries = entries.filter(
        (e) => this.calculator.formatUtcDate(e.workDate) === dateStr,
      );
      const daySummary = this.calculator.summarizeTimesheetEntries(dayEntries);
      const attendance = attendanceMap.get(dateStr) ?? null;

      return {
        date: dateStr,
        isoWeekday: isoDay,
        isWorkday: workingSet.has(isoDay),
        isHoliday: holidayMap.has(dateStr),
        holidayName: holidayMap.get(dateStr) ?? null,
        isOnLeave: leaveDates.has(dateStr),
        attendance,
        entries: dayEntries,
        ...daySummary,
      };
    });

    const missingDates = this.calculator.detectMissingDates({
      periodStart: weekStartStr,
      periodEnd: weekEndStr,
      upToDate: todayStr,
      workingDaysOfWeek: schedule.workingDays,
      holidayDates: new Set(holidayMap.keys()),
      leaveDates,
      loggedMinutesByDate,
      expectedDailyMinutes: Math.round(schedule.hoursPerDay * 60),
    });

    return {
      timesheet,
      weekStart: weekStartStr,
      weekEnd: weekEndStr,
      expectedDailyMinutes: Math.round(schedule.hoursPerDay * 60),
      days,
      missingDates,
    };
  }

  async createEntry(userId: string, dto: CreateTimeEntryDto) {
    const task = await this.prisma.projectTask.findUnique({
      where: { id: dto.taskId },
      include: { project: true },
    });
    if (!task || task.projectId !== dto.projectId || !task.isActive || !task.project.isActive) {
      throw new BadRequestError('Selected project or task is invalid or inactive');
    }

    const { totalMinutes } = this.calculator.calculateTimeEntryMinutes(
      dto.startTime,
      dto.endTime,
      dto.breakMinutes,
    );

    const { timesheet } = await this.getOrCreateWeeklyTimesheet(userId, dto.workDate);
    if (LOCKED_STATUSES.has(timesheet.status)) {
      throw new BadRequestError(
        `Cannot add entries while timesheet is ${timesheet.status.toLowerCase()}`,
      );
    }

    const workDate = this.calculator.parseUtcDate(dto.workDate);
    const sameDayEntries = await this.prisma.timeEntry.findMany({
      where: { userId, workDate },
      select: { id: true, workDate: true, startTime: true, endTime: true },
    });

    const hasOverlap = this.calculator.hasTimeOverlap(
      { workDate: dto.workDate, startTime: dto.startTime, endTime: dto.endTime },
      sameDayEntries.map((e) => ({
        id: e.id,
        workDate: this.calculator.formatUtcDate(e.workDate),
        startTime: e.startTime,
        endTime: e.endTime,
      })),
    );
    if (hasOverlap) {
      throw new BadRequestError('Time entry overlaps with an existing entry on this date');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const entry = await tx.timeEntry.create({
        data: {
          timesheetId: timesheet.id,
          userId,
          projectId: dto.projectId,
          taskId: dto.taskId,
          workDate,
          startTime: dto.startTime,
          endTime: dto.endTime,
          breakMinutes: dto.breakMinutes,
          totalMinutes,
          isBillable: dto.isBillable,
          description: dto.description,
        },
        include: {
          project: { select: { id: true, code: true, name: true } },
          task: { select: { id: true, name: true } },
        },
      });

      const updatedTimesheet = await this.recalculateTimesheetTotals(tx, timesheet.id);
      await this.recalculateTaskActualHours(tx, dto.taskId);
      return { entry, timesheet: updatedTimesheet };
    });

    return result;
  }

  async updateEntry(userId: string, entryId: string, dto: UpdateTimeEntryDto) {
    const existing = await this.prisma.timeEntry.findUnique({
      where: { id: entryId },
      include: { timesheet: true },
    });
    if (!existing) {
      throw new NotFoundError('Time entry not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenError('You can only edit your own time entries');
    }
    if (LOCKED_STATUSES.has(existing.timesheet.status)) {
      throw new BadRequestError(
        `Cannot edit entries while timesheet is ${existing.timesheet.status.toLowerCase()}`,
      );
    }

    const projectId = dto.projectId ?? existing.projectId;
    const taskId = dto.taskId ?? existing.taskId;
    const workDateStr = dto.workDate ?? this.calculator.formatUtcDate(existing.workDate);
    const startTime = dto.startTime ?? existing.startTime;
    const endTime = dto.endTime ?? existing.endTime;
    const breakMinutes = dto.breakMinutes ?? existing.breakMinutes;

    const task = await this.prisma.projectTask.findUnique({
      where: { id: taskId },
    });
    if (!task || task.projectId !== projectId) {
      throw new BadRequestError('Selected task does not belong to the selected project');
    }

    const { totalMinutes } = this.calculator.calculateTimeEntryMinutes(
      startTime,
      endTime,
      breakMinutes,
    );

    const { timesheet: targetTimesheet } = await this.getOrCreateWeeklyTimesheet(
      userId,
      workDateStr,
    );
    if (LOCKED_STATUSES.has(targetTimesheet.status)) {
      throw new BadRequestError(
        `Cannot move entry into a ${targetTimesheet.status.toLowerCase()} timesheet`,
      );
    }

    const workDate = this.calculator.parseUtcDate(workDateStr);
    const sameDayEntries = await this.prisma.timeEntry.findMany({
      where: { userId, workDate },
      select: { id: true, workDate: true, startTime: true, endTime: true },
    });

    const hasOverlap = this.calculator.hasTimeOverlap(
      { id: entryId, workDate: workDateStr, startTime, endTime },
      sameDayEntries.map((e) => ({
        id: e.id,
        workDate: this.calculator.formatUtcDate(e.workDate),
        startTime: e.startTime,
        endTime: e.endTime,
      })),
    );
    if (hasOverlap) {
      throw new BadRequestError('Time entry overlaps with an existing entry on this date');
    }

    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.timeEntry.update({
        where: { id: entryId },
        data: {
          timesheetId: targetTimesheet.id,
          projectId,
          taskId,
          workDate,
          startTime,
          endTime,
          breakMinutes,
          totalMinutes,
          isBillable: dto.isBillable ?? existing.isBillable,
          description: dto.description !== undefined ? dto.description : existing.description,
        },
        include: {
          project: { select: { id: true, code: true, name: true } },
          task: { select: { id: true, name: true } },
        },
      });

      await this.recalculateTimesheetTotals(tx, targetTimesheet.id);
      if (targetTimesheet.id !== existing.timesheetId) {
        await this.recalculateTimesheetTotals(tx, existing.timesheetId);
      }
      await this.recalculateTaskActualHours(tx, taskId);
      if (taskId !== existing.taskId) {
        await this.recalculateTaskActualHours(tx, existing.taskId);
      }

      return { entry };
    });
  }

  async deleteEntry(userId: string, entryId: string) {
    const existing = await this.prisma.timeEntry.findUnique({
      where: { id: entryId },
      include: { timesheet: true },
    });
    if (!existing) {
      throw new NotFoundError('Time entry not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenError('You can only delete your own time entries');
    }
    if (LOCKED_STATUSES.has(existing.timesheet.status)) {
      throw new BadRequestError(
        `Cannot delete entries while timesheet is ${existing.timesheet.status.toLowerCase()}`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.timeEntry.delete({ where: { id: entryId } });
      await this.recalculateTimesheetTotals(tx, existing.timesheetId);
      await this.recalculateTaskActualHours(tx, existing.taskId);
    });

    return { deletedId: entryId };
  }

  async getCalendar(userId: string, monthInput?: string) {
    const now = new Date();
    const monthStr =
      monthInput ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const [year, month] = monthStr.split('-').map(Number);

    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const monthEnd = new Date(Date.UTC(year, month, 0));

    const [schedule, holidays, leaves, entries, attendance] = await Promise.all([
      this.getWorkSchedule(),
      this.prisma.holiday.findMany({
        where: { date: { gte: monthStart, lte: monthEnd } },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          employeeId: userId,
          status: 'APPROVED',
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
        },
        include: { leaveType: { select: { name: true, color: true } } },
      }),
      this.prisma.timeEntry.findMany({
        where: {
          userId,
          workDate: { gte: monthStart, lte: monthEnd },
        },
        select: { workDate: true, totalMinutes: true, isBillable: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          userId,
          workDate: { gte: monthStart, lte: monthEnd },
        },
        select: { workDate: true, totalWorkingMinutes: true, status: true },
      }),
    ]);

    const holidayMap = new Map(
      holidays.map((h) => [this.calculator.formatUtcDate(h.date), h.name]),
    );
    const attendanceMap = new Map(
      attendance.map((a) => [this.calculator.formatUtcDate(a.workDate), a]),
    );

    const loggedMap = new Map<string, { total: number; billable: number }>();
    for (const e of entries) {
      const d = this.calculator.formatUtcDate(e.workDate);
      const cur = loggedMap.get(d) ?? { total: 0, billable: 0 };
      cur.total += e.totalMinutes;
      if (e.isBillable) cur.billable += e.totalMinutes;
      loggedMap.set(d, cur);
    }

    const leaveMap = new Map<string, string>();
    for (const lv of leaves) {
      const cur = new Date(lv.startDate.getTime());
      while (cur.getTime() <= lv.endDate.getTime()) {
        leaveMap.set(this.calculator.formatUtcDate(cur), lv.leaveType.name);
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
    }

    const workingSet = new Set(schedule.workingDays);
    const daysCount = monthEnd.getUTCDate();
    const days = Array.from({ length: daysCount }, (_, idx) => {
      const d = new Date(Date.UTC(year, month - 1, idx + 1));
      const dateStr = this.calculator.formatUtcDate(d);
      const isoWeekday = this.calculator.getIsoWeekday(d);
      const logged = loggedMap.get(dateStr) ?? { total: 0, billable: 0 };
      const att = attendanceMap.get(dateStr) ?? null;

      return {
        date: dateStr,
        isoWeekday,
        isWorkday: workingSet.has(isoWeekday),
        holidayName: holidayMap.get(dateStr) ?? null,
        leaveName: leaveMap.get(dateStr) ?? null,
        loggedMinutes: logged.total,
        billableMinutes: logged.billable,
        attendanceMinutes: att?.totalWorkingMinutes ?? 0,
        attendanceStatus: att?.status ?? null,
      };
    });

    return {
      month: monthStr,
      expectedDailyMinutes: Math.round(schedule.hoursPerDay * 60),
      days,
    };
  }

  async getHistory(
    userId: string,
    status?: TimesheetStatus,
    year?: number,
    limit = 24,
  ) {
    const where: Prisma.TimesheetWhereInput = { userId };
    if (status) {
      where.status = status;
    }
    if (year) {
      where.periodStart = {
        gte: new Date(Date.UTC(year, 0, 1)),
        lte: new Date(Date.UTC(year, 11, 31)),
      };
    }

    const timesheets = await this.prisma.timesheet.findMany({
      where,
      include: {
        approver: { select: { id: true, name: true, email: true } },
        approvalLogs: {
          include: { actor: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
        _count: { select: { entries: true } },
      },
      orderBy: { periodStart: 'desc' },
      take: limit,
    });

    return { timesheets };
  }

  async submitTimesheet(userId: string, timesheetId: string, comment?: string) {
    const timesheet = await this.prisma.timesheet.findUnique({
      where: { id: timesheetId },
      include: {
        _count: { select: { entries: true } },
        user: { select: { id: true, managerId: true } },
      },
    });

    if (!timesheet) {
      throw new NotFoundError('Timesheet not found');
    }
    if (timesheet.userId !== userId) {
      throw new ForbiddenError('You can only submit your own timesheet');
    }
    if (
      timesheet.status !== TimesheetStatus.DRAFT &&
      timesheet.status !== TimesheetStatus.RETURNED &&
      timesheet.status !== TimesheetStatus.REJECTED
    ) {
      throw new BadRequestError(
        `Timesheet cannot be submitted from ${timesheet.status} status`,
      );
    }
    if (timesheet._count.entries === 0 || timesheet.totalMinutes <= 0) {
      throw new BadRequestError('Cannot submit an empty timesheet with 0 logged hours');
    }

    let approverId = timesheet.user.managerId;
    if (!approverId) {
      const fallbackApprover = await this.prisma.user.findFirst({
        where: {
          id: { not: userId },
          isActive: true,
          role: { in: [UserRole.HR_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN] },
        },
        select: { id: true },
      });
      approverId = fallbackApprover?.id ?? null;
    }

    const action =
      timesheet.status === TimesheetStatus.DRAFT
        ? TimesheetApprovalAction.SUBMITTED
        : TimesheetApprovalAction.RESUBMITTED;

    const updated = await this.prisma.$transaction(async (tx) => {
      const ts = await tx.timesheet.update({
        where: { id: timesheet.id },
        data: {
          status: TimesheetStatus.SUBMITTED,
          submittedAt: new Date(),
          approverId,
          returnReason: null,
        },
      });

      await tx.timesheetApprovalLog.create({
        data: {
          timesheetId: timesheet.id,
          actorId: userId,
          action,
          comment: comment ?? null,
        },
      });

      return ts;
    });

    return { timesheet: updated };
  }

  async getPendingApprovals(actorId: string, actorRole: string) {
    const isOrgApprover = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(
      actorRole,
    );

    const where: Prisma.TimesheetWhereInput = {
      status: TimesheetStatus.SUBMITTED,
      userId: { not: actorId },
    };

    if (!isOrgApprover) {
      where.OR = [{ approverId: actorId }, { user: { managerId: actorId } }];
    }

    const timesheets = await this.prisma.timesheet.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            department: { select: { name: true } },
          },
        },
        entries: {
          include: {
            project: { select: { code: true, name: true } },
            task: { select: { name: true } },
          },
          orderBy: [{ workDate: 'asc' }, { startTime: 'asc' }],
        },
        _count: { select: { entries: true } },
      },
      orderBy: { submittedAt: 'asc' },
    });

    return { timesheets };
  }

  async decideTimesheet(
    actorId: string,
    actorRole: string,
    timesheetId: string,
    decision: 'APPROVED' | 'REJECTED' | 'RETURNED',
    comment?: string,
  ) {
    const timesheet = await this.prisma.timesheet.findUnique({
      where: { id: timesheetId },
      include: { user: { select: { managerId: true } } },
    });

    if (!timesheet) {
      throw new NotFoundError('Timesheet not found');
    }
    if (timesheet.userId === actorId) {
      throw new ForbiddenError('You cannot approve or reject your own timesheet');
    }
    if (timesheet.status !== TimesheetStatus.SUBMITTED) {
      throw new BadRequestError('Only submitted timesheets can be reviewed');
    }

    const isOrgApprover = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(
      actorRole,
    );
    const isDirectManager =
      timesheet.approverId === actorId || timesheet.user.managerId === actorId;
    if (!isOrgApprover && !isDirectManager) {
      throw new ForbiddenError('You are not authorized to review this timesheet');
    }

    if (decision !== 'APPROVED' && (!comment || !comment.trim())) {
      throw new BadRequestError('A reason/comment is required when rejecting or returning');
    }

    const statusMap: Record<'APPROVED' | 'REJECTED' | 'RETURNED', TimesheetStatus> = {
      APPROVED: TimesheetStatus.APPROVED,
      REJECTED: TimesheetStatus.REJECTED,
      RETURNED: TimesheetStatus.RETURNED,
    };
    const actionMap: Record<'APPROVED' | 'REJECTED' | 'RETURNED', TimesheetApprovalAction> = {
      APPROVED: TimesheetApprovalAction.APPROVED,
      REJECTED: TimesheetApprovalAction.REJECTED,
      RETURNED: TimesheetApprovalAction.RETURNED,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      const ts = await tx.timesheet.update({
        where: { id: timesheet.id },
        data: {
          status: statusMap[decision],
          approverId: actorId,
          decidedAt: new Date(),
          returnReason: decision === 'APPROVED' ? null : comment!.trim(),
        },
      });

      await tx.timesheetApprovalLog.create({
        data: {
          timesheetId: timesheet.id,
          actorId,
          action: actionMap[decision],
          comment: comment?.trim() || null,
        },
      });

      return ts;
    });

    return { timesheet: updated };
  }
}
