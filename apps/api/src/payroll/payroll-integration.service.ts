import { Injectable } from '@nestjs/common';
import {
  AttendanceStatus,
  LeaveDurationType,
  LeaveRequestStatus,
  OvertimeStatus,
  PayrollAdjustmentStatus,
  TimesheetStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import { CreatePayrollAdjustmentDto } from './dto/payroll.dto';

export interface LeaveSnapshotItem {
  startDate: Date;
  endDate: Date;
  durationType: LeaveDurationType;
  isPaid: boolean;
  updatedAt: Date;
}

export interface AttendanceSnapshotItem {
  workDate: Date;
  status: AttendanceStatus;
  totalWorkingMinutes: number;
  overtimeMinutes: number;
  approvedOvertimeMinutes: number;
  overtimeStatus: OvertimeStatus;
}

export interface DailyResolutionResult {
  totalCalendarDaysInPeriod: number;
  workingDaysInPeriod: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  unexcusedAbsentDays: number;
  presentDays: number;
  approvedOvertimeMinutes: number;
  pendingOvertimeMinutes: number;
  postCutoffLeaveCount: number;
}

export interface EmployeeIntegrationSummary extends DailyResolutionResult {
  userId: string;
  employeeCode: string | null;
  name: string;
  departmentName: string | null;
  designationName: string | null;
  requiresAttendance: boolean;
  approvedTimesheetMinutes: number;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getIsoWeekday(isoDate: string): number {
  const day = new Date(`${isoDate}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day; // 1=Mon ... 7=Sun
}

function enumerateIsoDates(startIso: string, endIso: string): string[] {
  const result: string[] = [];
  const cur = new Date(`${startIso}T00:00:00.000Z`);
  const end = new Date(`${endIso}T00:00:00.000Z`);
  while (cur <= end) {
    result.push(toIsoDate(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return result;
}

@Injectable()
export class PayrollIntegrationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Pure daily resolution with strict double-deduction guard:
   * Priority: Holiday/Weekend -> Approved Paid Leave -> Approved Unpaid Leave -> Unexcused Absence.
   */
  resolveDailyPayrollImpact(params: {
    periodStartIso: string;
    periodEndIso: string;
    leaveCutoffDate?: Date;
    workingDaysOfWeek: number[];
    holidayDates: Set<string>;
    requiresAttendance: boolean;
    leaves: LeaveSnapshotItem[];
    attendance: AttendanceSnapshotItem[];
  }): DailyResolutionResult {
    const dates = enumerateIsoDates(params.periodStartIso, params.periodEndIso);
    const workingSet = new Set(params.workingDaysOfWeek);

    const paidLeaveByDate = new Map<string, number>();
    const unpaidLeaveByDate = new Map<string, number>();
    let postCutoffLeaveCount = 0;

    for (const leave of params.leaves) {
      if (params.leaveCutoffDate && leave.updatedAt > params.leaveCutoffDate) {
        postCutoffLeaveCount += 1;
        continue;
      }

      const lStart = toIsoDate(leave.startDate);
      const lEnd = toIsoDate(leave.endDate);
      const weight =
        leave.durationType === LeaveDurationType.HALF_DAY_FIRST ||
        leave.durationType === LeaveDurationType.HALF_DAY_SECOND
          ? 0.5
          : 1;

      for (const d of dates) {
        if (d < lStart || d > lEnd) continue;
        if (params.holidayDates.has(d) || !workingSet.has(getIsoWeekday(d))) continue;

        const targetMap = leave.isPaid ? paidLeaveByDate : unpaidLeaveByDate;
        const current = targetMap.get(d) ?? 0;
        targetMap.set(d, Math.min(1, current + weight));
      }
    }

    const attendanceByDate = new Map<string, AttendanceSnapshotItem>();
    for (const rec of params.attendance) {
      attendanceByDate.set(toIsoDate(rec.workDate), rec);
    }

    let workingDaysInPeriod = 0;
    let paidLeaveDays = 0;
    let unpaidLeaveDays = 0;
    let unexcusedAbsentDays = 0;
    let presentDays = 0;
    let approvedOvertimeMinutes = 0;
    let pendingOvertimeMinutes = 0;

    for (const d of dates) {
      const att = attendanceByDate.get(d);
      if (att) {
        if (att.overtimeStatus === OvertimeStatus.APPROVED) {
          approvedOvertimeMinutes += att.approvedOvertimeMinutes;
        } else if (att.overtimeStatus === OvertimeStatus.PENDING) {
          pendingOvertimeMinutes += att.overtimeMinutes;
        }
      }

      const isWorkingDay = workingSet.has(getIsoWeekday(d)) && !params.holidayDates.has(d);
      if (!isWorkingDay) continue;

      workingDaysInPeriod += 1;

      const paidWeight = paidLeaveByDate.get(d) ?? 0;
      const unpaidWeight = Math.min(1 - paidWeight, unpaidLeaveByDate.get(d) ?? 0);

      paidLeaveDays += paidWeight;
      unpaidLeaveDays += unpaidWeight;

      const coveredByLeave = paidWeight + unpaidWeight;
      if (coveredByLeave >= 1) {
        // Double-deduction guard: approved leave completely excuses attendance absence
        continue;
      }

      if (att) {
        if (att.status === AttendanceStatus.ABSENT && params.requiresAttendance) {
          unexcusedAbsentDays += Math.max(0, 1 - coveredByLeave);
        } else if (
          att.status === AttendanceStatus.PRESENT ||
          att.status === AttendanceStatus.LATE ||
          att.status === AttendanceStatus.HALF_DAY
        ) {
          presentDays += att.status === AttendanceStatus.HALF_DAY ? 0.5 : 1;
        }
      }
    }

    return {
      totalCalendarDaysInPeriod: dates.length,
      workingDaysInPeriod,
      paidLeaveDays,
      unpaidLeaveDays,
      unexcusedAbsentDays,
      presentDays,
      approvedOvertimeMinutes,
      pendingOvertimeMinutes,
      postCutoffLeaveCount,
    };
  }

  async getPeriodIntegrationSummaries(params: {
    periodStart: string;
    periodEnd: string;
    leaveCutoffDate?: string;
    departmentId?: string;
    managerId?: string;
  }): Promise<{ hoursPerDay: number; employees: EmployeeIntegrationSummary[] }> {
    const startDate = new Date(`${params.periodStart}T00:00:00.000Z`);
    const endDate = new Date(`${params.periodEnd}T00:00:00.000Z`);
    const cutoffDate = params.leaveCutoffDate
      ? new Date(`${params.leaveCutoffDate}T23:59:59.999Z`)
      : undefined;

    const [workSchedule, holidays, users] = await Promise.all([
      this.prisma.workSchedule.findFirst({ where: { isDefault: true } }),
      this.prisma.holiday.findMany({
        where: { date: { gte: startDate, lte: endDate } },
        select: { date: true },
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          departmentId: params.departmentId,
          managerId: params.managerId,
        },
        select: {
          id: true,
          name: true,
          requiresAttendance: true,
          profile: { select: { employeeCode: true } },
          department: { select: { name: true } },
          designation: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const workingDaysOfWeek = workSchedule?.workingDays ?? [1, 2, 3, 4, 5];
    const hoursPerDay = Number(workSchedule?.hoursPerDay ?? 8);
    const holidayDates = new Set(holidays.map((h) => toIsoDate(h.date)));
    const userIds = users.map((u) => u.id);

    if (userIds.length === 0) {
      return { hoursPerDay, employees: [] };
    }

    const [leaves, attendance, timesheets] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where: {
          employeeId: { in: userIds },
          status: LeaveRequestStatus.APPROVED,
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        select: {
          employeeId: true,
          startDate: true,
          endDate: true,
          durationType: true,
          updatedAt: true,
          leaveType: { select: { isPaid: true } },
        },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          userId: { in: userIds },
          workDate: { gte: startDate, lte: endDate },
          // Exclude auto-closed missed clock-outs until HR approves them
          pendingHrApproval: false,
        },
        select: {
          userId: true,
          workDate: true,
          status: true,
          totalWorkingMinutes: true,
          overtimeMinutes: true,
          approvedOvertimeMinutes: true,
          overtimeStatus: true,
        },
      }),
      this.prisma.timesheet.findMany({
        where: {
          userId: { in: userIds },
          status: TimesheetStatus.APPROVED,
          periodStart: { lte: endDate },
          periodEnd: { gte: startDate },
        },
        select: { userId: true, totalMinutes: true },
      }),
    ]);

    const leavesByUser = new Map<string, LeaveSnapshotItem[]>();
    for (const l of leaves) {
      const list = leavesByUser.get(l.employeeId) ?? [];
      list.push({
        startDate: l.startDate,
        endDate: l.endDate,
        durationType: l.durationType,
        isPaid: l.leaveType.isPaid,
        updatedAt: l.updatedAt,
      });
      leavesByUser.set(l.employeeId, list);
    }

    const attByUser = new Map<string, AttendanceSnapshotItem[]>();
    for (const a of attendance) {
      const list = attByUser.get(a.userId) ?? [];
      list.push(a);
      attByUser.set(a.userId, list);
    }

    const tsMinutesByUser = new Map<string, number>();
    for (const ts of timesheets) {
      tsMinutesByUser.set(ts.userId, (tsMinutesByUser.get(ts.userId) ?? 0) + ts.totalMinutes);
    }

    const employees: EmployeeIntegrationSummary[] = users.map((u) => {
      const resolved = this.resolveDailyPayrollImpact({
        periodStartIso: params.periodStart,
        periodEndIso: params.periodEnd,
        leaveCutoffDate: cutoffDate,
        workingDaysOfWeek,
        holidayDates,
        requiresAttendance: u.requiresAttendance,
        leaves: leavesByUser.get(u.id) ?? [],
        attendance: attByUser.get(u.id) ?? [],
      });

      return {
        userId: u.id,
        employeeCode: u.profile?.employeeCode ?? null,
        name: u.name,
        departmentName: u.department?.name ?? null,
        designationName: u.designation?.name ?? null,
        requiresAttendance: u.requiresAttendance,
        approvedTimesheetMinutes: tsMinutesByUser.get(u.id) ?? 0,
        ...resolved,
      };
    });

    return { hoursPerDay, employees };
  }

  async listAdjustments(filters?: { userId?: string; status?: PayrollAdjustmentStatus }) {
    return this.prisma.payrollAdjustment.findMany({
      where: {
        userId: filters?.userId,
        status: filters?.status,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            profile: { select: { employeeCode: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: [{ targetPeriodStart: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAdjustment(dto: CreatePayrollAdjustmentDto) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) {
      throw new AppError('Employee not found', 404);
    }

    return this.prisma.payrollAdjustment.create({
      data: {
        userId: dto.userId,
        type: dto.type,
        description: dto.description,
        amount: dto.amount,
        isTaxable: dto.isTaxable,
        isEpfEtfLiable: dto.isEpfEtfLiable,
        targetPeriodStart: new Date(`${dto.targetPeriodStart}T00:00:00.000Z`),
        status: PayrollAdjustmentStatus.PENDING,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });
  }
}
