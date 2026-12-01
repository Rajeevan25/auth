import { Injectable } from '@nestjs/common';
import {
  EmploymentType,
  LeaveApprovalStatus,
  LeaveDurationType,
  LeaveRequestStatus,
  LeaveWorkflowStage,
  Prisma,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import {
  CalculateDaysDto,
  CreateLeaveRequestDto,
  ListLeaveRequestsQueryDto,
  UpdateLeaveRequestDto,
} from './dto/leave.dto';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveCalculatorService } from './leave-calculator.service';
import { LeaveWorkflowService } from './leave-workflow.service';

type TxClient = Prisma.TransactionClient;

@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: LeaveCalculatorService,
    private readonly balanceService: LeaveBalanceService,
    private readonly workflowService: LeaveWorkflowService,
  ) {}

  private async getWorkSchedule(client: PrismaService | TxClient = this.prisma) {
    const schedule = await client.workSchedule.findFirst({
      where: { isDefault: true },
    });
    return {
      workingDaysOfWeek: schedule?.workingDays ?? [1, 2, 3, 4, 5],
      hoursPerDay: schedule ? Number(schedule.hoursPerDay) : 8,
    };
  }

  private async getHolidayDatesSet(
    startDate: Date,
    endDate: Date,
    client: PrismaService | TxClient = this.prisma,
  ): Promise<Set<string>> {
    const holidays = await client.holiday.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      select: { date: true },
    });
    return new Set(holidays.map((h) => this.calculator.formatUtcDate(h.date)));
  }

  private async checkOverlap(
    tx: PrismaService | TxClient,
    params: {
      employeeId: string;
      startDate: Date;
      endDate: Date;
      durationType: LeaveDurationType;
      startTime?: string | null;
      endTime?: string | null;
      excludeRequestId?: string;
    },
  ): Promise<{ hasOverlap: boolean; conflictingRequestNumber?: string }> {
    const candidates = await tx.leaveRequest.findMany({
      where: {
        employeeId: params.employeeId,
        id: params.excludeRequestId ? { not: params.excludeRequestId } : undefined,
        status: {
          notIn: [
            LeaveRequestStatus.REJECTED,
            LeaveRequestStatus.WITHDRAWN,
            LeaveRequestStatus.CANCELLED,
          ],
        },
        startDate: { lte: params.endDate },
        endDate: { gte: params.startDate },
      },
      select: {
        requestNumber: true,
        startDate: true,
        endDate: true,
        durationType: true,
        startTime: true,
        endTime: true,
      },
    });

    const newStartStr = this.calculator.formatUtcDate(params.startDate);
    const newEndStr = this.calculator.formatUtcDate(params.endDate);

    for (const ex of candidates) {
      const exStartStr = this.calculator.formatUtcDate(ex.startDate);
      const exEndStr = this.calculator.formatUtcDate(ex.endDate);

      // Single-day non-overlapping half-day check
      if (
        newStartStr === newEndStr &&
        exStartStr === exEndStr &&
        newStartStr === exStartStr
      ) {
        const oppositeHalves =
          (params.durationType === LeaveDurationType.HALF_DAY_FIRST &&
            ex.durationType === LeaveDurationType.HALF_DAY_SECOND) ||
          (params.durationType === LeaveDurationType.HALF_DAY_SECOND &&
            ex.durationType === LeaveDurationType.HALF_DAY_FIRST);
        if (oppositeHalves) continue;

        if (
          params.durationType === LeaveDurationType.HOURLY &&
          ex.durationType === LeaveDurationType.HOURLY &&
          params.startTime &&
          params.endTime &&
          ex.startTime &&
          ex.endTime
        ) {
          const noTimeOverlap =
            params.endTime <= ex.startTime || params.startTime >= ex.endTime;
          if (noTimeOverlap) continue;
        }
      }

      return { hasOverlap: true, conflictingRequestNumber: ex.requestNumber };
    }

    return { hasOverlap: false };
  }

  async resolveActiveYear(requestedYear?: number): Promise<number> {
    if (requestedYear) return requestedYear;
    const active = await this.prisma.leaveYearConfig.findFirst({
      where: { isActive: true },
      orderBy: { year: 'desc' },
    });
    return active?.year ?? new Date().getUTCFullYear();
  }

  async getDashboard(userId: string, requestedYear?: number) {
    const year = await this.resolveActiveYear(requestedYear);
    await this.balanceService.ensureEmployeeBalances(userId, year);

    const todayStr = this.calculator.formatUtcDate(new Date());
    const todayDate = this.calculator.parseUtcDate(todayStr);

    const [balances, requests, upcomingHolidays, notifications] = await Promise.all([
      this.prisma.leaveBalance.findMany({
        where: { employeeId: userId, year },
        include: { leaveType: true },
        orderBy: { leaveType: { name: 'asc' } },
      }),
      this.prisma.leaveRequest.findMany({
        where: { employeeId: userId, year },
        include: { leaveType: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.holiday.findMany({
        where: { date: { gte: todayDate } },
        orderBy: { date: 'asc' },
        take: 5,
      }),
      this.prisma.leaveNotification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    let totalEntitlement = 0;
    let usedLeave = 0;
    let availableLeave = 0;

    const balancesByType = balances.map((b) => {
      const entitled =
        Number(b.entitled) +
        Number(b.carriedForward) +
        Number(b.accrued) +
        Number(b.adjusted);
      const used = Number(b.used);
      const pending = Number(b.pending);
      const available = this.balanceService.computeAvailable(b);

      if (b.leaveType.isPaid) {
        totalEntitlement += entitled;
        usedLeave += used;
        availableLeave += available;
      }

      return {
        id: b.id,
        leaveTypeId: b.leaveTypeId,
        code: b.leaveType.code,
        name: b.leaveType.name,
        color: b.leaveType.color,
        isPaid: b.leaveType.isPaid,
        entitled: Number(entitled.toFixed(2)),
        carriedForward: Number(b.carriedForward),
        accrued: Number(b.accrued),
        adjusted: Number(b.adjusted),
        used,
        pending,
        available,
      };
    });

    const pendingRequestsList = requests.filter(
      (r) =>
        r.status === LeaveRequestStatus.SUBMITTED ||
        r.status === LeaveRequestStatus.IN_REVIEW ||
        r.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION,
    );
    const upcomingLeaveList = requests.filter(
      (r) => r.status === LeaveRequestStatus.APPROVED && r.startDate >= todayDate,
    );
    const rejectedList = requests.filter(
      (r) => r.status === LeaveRequestStatus.REJECTED,
    );

    const kpis = {
      totalEntitlement: Number(totalEntitlement.toFixed(2)),
      usedLeave: Number(usedLeave.toFixed(2)),
      availableLeave: Number(availableLeave.toFixed(2)),
      pendingRequests: {
        count: pendingRequestsList.length,
        days: Number(
          pendingRequestsList.reduce((acc, r) => acc + Number(r.totalDays), 0).toFixed(2),
        ),
      },
      upcomingLeave: {
        count: upcomingLeaveList.length,
        days: Number(
          upcomingLeaveList.reduce((acc, r) => acc + Number(r.totalDays), 0).toFixed(2),
        ),
      },
      rejectedRequests: rejectedList.length,
    };

    const recentActivity = requests.slice(0, 6).map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      leaveTypeName: r.leaveType.name,
      leaveTypeColor: r.leaveType.color,
      startDate: this.calculator.formatUtcDate(r.startDate),
      endDate: this.calculator.formatUtcDate(r.endDate),
      totalDays: Number(r.totalDays),
      status: r.status,
      currentStage: r.currentStage,
      createdAt: r.createdAt,
    }));

    return {
      year,
      kpis,
      balancesByType,
      upcomingHolidays: upcomingHolidays.map((h) => ({
        id: h.id,
        name: h.name,
        date: this.calculator.formatUtcDate(h.date),
        isOptional: h.isOptional,
        description: h.description,
      })),
      recentActivity,
      notifications,
    };
  }

  async getBalances(userId: string, requestedYear?: number) {
    const year = await this.resolveActiveYear(requestedYear);
    await this.balanceService.ensureEmployeeBalances(userId, year);

    const balances = await this.prisma.leaveBalance.findMany({
      where: { employeeId: userId, year },
      include: {
        leaveType: true,
        ledger: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: {
            createdBy: { select: { name: true } },
            request: { select: { requestNumber: true } },
          },
        },
      },
      orderBy: { leaveType: { name: 'asc' } },
    });

    return {
      year,
      balances: balances.map((b) => ({
        id: b.id,
        leaveTypeId: b.leaveTypeId,
        leaveType: b.leaveType,
        entitled: Number(b.entitled),
        carriedForward: Number(b.carriedForward),
        accrued: Number(b.accrued),
        adjusted: Number(b.adjusted),
        used: Number(b.used),
        pending: Number(b.pending),
        available: this.balanceService.computeAvailable(b),
        ledger: b.ledger.map((l) => ({
          id: l.id,
          changeType: l.changeType,
          daysDelta: Number(l.daysDelta),
          balanceAfter: Number(l.balanceAfter),
          note: l.note,
          requestNumber: l.request?.requestNumber ?? null,
          createdByName: l.createdBy?.name ?? 'System',
          createdAt: l.createdAt,
        })),
      })),
    };
  }

  async getPolicies() {
    const [leaveTypes, policies, approvalRules, schedule, years] = await Promise.all([
      this.prisma.leaveType.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.leavePolicy.findMany({
        where: { isActive: true },
        include: { leaveType: true, designation: true },
      }),
      this.prisma.approvalThresholdRule.findMany({
        where: { isActive: true },
        include: { leaveType: true, department: true },
      }),
      this.getWorkSchedule(),
      this.prisma.leaveYearConfig.findMany({ orderBy: { year: 'desc' } }),
    ]);

    return { leaveTypes, policies, approvalRules, workSchedule: schedule, leaveYears: years };
  }

  async getCalendar(userId: string, fromStr?: string, toStr?: string) {
    const now = new Date();
    const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const defaultTo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const from = fromStr ? this.calculator.parseUtcDate(fromStr) : defaultFrom;
    const to = toStr ? this.calculator.parseUtcDate(toStr) : defaultTo;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { departmentId: true },
    });

    const [myRequests, holidays, teamRequests] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where: {
          employeeId: userId,
          status: {
            notIn: [
              LeaveRequestStatus.REJECTED,
              LeaveRequestStatus.WITHDRAWN,
              LeaveRequestStatus.CANCELLED,
            ],
          },
          startDate: { lte: to },
          endDate: { gte: from },
        },
        include: { leaveType: true },
      }),
      this.prisma.holiday.findMany({
        where: { date: { gte: from, lte: to } },
        orderBy: { date: 'asc' },
      }),
      user?.departmentId
        ? this.prisma.leaveRequest.findMany({
            where: {
              employeeId: { not: userId },
              employee: { departmentId: user.departmentId },
              status: LeaveRequestStatus.APPROVED,
              startDate: { lte: to },
              endDate: { gte: from },
            },
            include: {
              employee: { select: { id: true, name: true } },
              leaveType: { select: { name: true, color: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    return {
      from: this.calculator.formatUtcDate(from),
      to: this.calculator.formatUtcDate(to),
      myLeaves: myRequests.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        leaveTypeName: r.leaveType.name,
        color: r.leaveType.color,
        startDate: this.calculator.formatUtcDate(r.startDate),
        endDate: this.calculator.formatUtcDate(r.endDate),
        totalDays: Number(r.totalDays),
        status: r.status,
      })),
      holidays: holidays.map((h) => ({
        id: h.id,
        name: h.name,
        date: this.calculator.formatUtcDate(h.date),
        isOptional: h.isOptional,
      })),
      teamLeaves: teamRequests.map((r) => ({
        id: r.id,
        employeeName: r.employee.name,
        leaveTypeName: r.leaveType.name,
        color: r.leaveType.color,
        startDate: this.calculator.formatUtcDate(r.startDate),
        endDate: this.calculator.formatUtcDate(r.endDate),
      })),
    };
  }

  async calculateDaysPreview(userId: string, dto: CalculateDaysDto) {
    const leaveType = await this.prisma.leaveType.findUnique({
      where: { id: dto.leaveTypeId },
    });
    if (!leaveType || !leaveType.isActive) {
      throw new NotFoundError('Active leave type not found');
    }

    const start = this.calculator.parseUtcDate(dto.startDate);
    const end = this.calculator.parseUtcDate(dto.endDate);
    const schedule = await this.getWorkSchedule();
    const holidayDates = await this.getHolidayDatesSet(start, end);

    const calc = this.calculator.calculate({
      startDate: dto.startDate,
      endDate: dto.endDate,
      durationType: dto.durationType,
      startTime: dto.startTime,
      endTime: dto.endTime,
      countsWeekends: leaveType.countsWeekends,
      countsHolidays: leaveType.countsHolidays,
      allowHalfDay: leaveType.allowHalfDay,
      allowHourly: leaveType.allowHourly,
      workingDaysOfWeek: schedule.workingDaysOfWeek,
      hoursPerDay: schedule.hoursPerDay,
      holidayDates,
    });

    const year = start.getUTCFullYear();
    await this.balanceService.ensureEmployeeBalances(userId, year);

    const [user, balance, overlap] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      }),
      this.prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: userId,
            leaveTypeId: dto.leaveTypeId,
            year,
          },
        },
      }),
      this.checkOverlap(this.prisma, {
        employeeId: userId,
        startDate: start,
        endDate: end,
        durationType: dto.durationType,
        startTime: dto.startTime,
        endTime: dto.endTime,
        excludeRequestId: dto.excludeRequestId,
      }),
    ]);

    const policy = await this.balanceService.resolvePolicyForEmployee(
      dto.leaveTypeId,
      user?.designationId ?? null,
      user?.profile?.employmentType ?? EmploymentType.FULL_TIME,
    );

    const available = balance ? this.balanceService.computeAvailable(balance) : 0;
    const requiresDocument =
      policy?.requiresDocAfterDays != null && calc.totalDays > policy.requiresDocAfterDays;

    const warnings: string[] = [];
    if (overlap.hasOverlap) {
      warnings.push(
        `Overlaps with existing request ${overlap.conflictingRequestNumber}`,
      );
    }
    if (!policy?.allowNegativeBalance && available < calc.totalDays) {
      warnings.push(
        `Insufficient balance (${available} available vs ${calc.totalDays} requested)`,
      );
    }
    if (policy?.maxConsecutiveDays && calc.totalDays > policy.maxConsecutiveDays) {
      warnings.push(`Exceeds max consecutive days (${policy.maxConsecutiveDays})`);
    }

    return {
      ...calc,
      availableBalance: available,
      requiresDocument,
      hasOverlap: overlap.hasOverlap,
      conflictingRequestNumber: overlap.conflictingRequestNumber ?? null,
      warnings,
    };
  }

  async submitRequest(userId: string, dto: CreateLeaveRequestDto) {
    // 1. Idempotency check (safe against double-clicks / retries)
    const existingByKey = await this.prisma.leaveRequest.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { leaveType: true, approvalSteps: true },
    });
    if (existingByKey) {
      return existingByKey;
    }

    const startDate = this.calculator.parseUtcDate(dto.startDate);
    const endDate = this.calculator.parseUtcDate(dto.endDate);
    const year = startDate.getUTCFullYear();

    return this.prisma.$transaction(async (tx) => {
      // 2. Per-employee row lock to serialize simultaneous submissions
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const leaveType = await tx.leaveType.findUnique({
        where: { id: dto.leaveTypeId },
      });
      if (!leaveType || !leaveType.isActive) {
        throw new NotFoundError('Active leave type not found');
      }

      const schedule = await this.getWorkSchedule(tx);
      const holidayDates = await this.getHolidayDatesSet(startDate, endDate, tx);

      const calc = this.calculator.calculate({
        startDate: dto.startDate,
        endDate: dto.endDate,
        durationType: dto.durationType,
        startTime: dto.startTime,
        endTime: dto.endTime,
        countsWeekends: leaveType.countsWeekends,
        countsHolidays: leaveType.countsHolidays,
        allowHalfDay: leaveType.allowHalfDay,
        allowHourly: leaveType.allowHourly,
        workingDaysOfWeek: schedule.workingDaysOfWeek,
        hoursPerDay: schedule.hoursPerDay,
        holidayDates,
      });

      // 3. Overlap & duplicate guard inside locked transaction
      const overlap = await this.checkOverlap(tx, {
        employeeId: userId,
        startDate,
        endDate,
        durationType: dto.durationType,
        startTime: dto.startTime,
        endTime: dto.endTime,
      });
      if (overlap.hasOverlap) {
        throw new ConflictError(
          `Leave dates overlap with existing request ${overlap.conflictingRequestNumber}`,
        );
      }

      // 4. Policy validation
      const employee = await tx.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      });
      if (!employee) throw new NotFoundError('Employee not found');

      const policy = await this.balanceService.resolvePolicyForEmployee(
        dto.leaveTypeId,
        employee.designationId,
        employee.profile?.employmentType ?? EmploymentType.FULL_TIME,
        tx,
      );

      if (policy) {
        if (policy.minNoticeDays > 0) {
          const today = this.calculator.parseUtcDate(
            this.calculator.formatUtcDate(new Date()),
          );
          const diffDays = Math.floor(
            (startDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
          );
          if (diffDays < policy.minNoticeDays) {
            throw new BadRequestError(
              `This leave type requires at least ${policy.minNoticeDays} day(s) advance notice`,
            );
          }
        }

        if (policy.maxConsecutiveDays && calc.totalDays > policy.maxConsecutiveDays) {
          throw new BadRequestError(
            `Maximum consecutive days allowed is ${policy.maxConsecutiveDays}`,
          );
        }

        if (
          policy.requiresDocAfterDays != null &&
          calc.totalDays > policy.requiresDocAfterDays &&
          !dto.attachmentUrl
        ) {
          throw new BadRequestError(
            `Supporting document is required for ${leaveType.name} exceeding ${policy.requiresDocAfterDays} day(s)`,
          );
        }
      }

      await this.balanceService.ensureEmployeeBalances(userId, year, tx);

      // 5. Build approval workflow steps
      const { steps, initialStage, initialStatus } =
        await this.workflowService.buildApprovalSteps(
          {
            employeeId: userId,
            leaveTypeId: dto.leaveTypeId,
            totalDays: calc.totalDays,
          },
          tx,
        );

      const requestNumber = `LR-${year}-${Date.now().toString().slice(-6)}`;

      const created = await tx.leaveRequest.create({
        data: {
          requestNumber,
          employeeId: userId,
          leaveTypeId: dto.leaveTypeId,
          year,
          startDate,
          endDate,
          durationType: dto.durationType,
          startTime: dto.startTime ?? null,
          endTime: dto.endTime ?? null,
          totalDays: calc.totalDays,
          reason: dto.reason,
          attachmentUrl: dto.attachmentUrl ?? null,
          attachmentName: dto.attachmentName ?? null,
          contactDuringLeave: dto.contactDuringLeave ?? null,
          handoverEmployeeId: dto.handoverEmployeeId ?? null,
          emergencyContact: dto.emergencyContact ?? null,
          status: initialStatus,
          currentStage: initialStage,
          idempotencyKey: dto.idempotencyKey,
          approvalSteps: {
            create: steps.map((s) => ({
              stage: s.stage,
              sequence: s.sequence,
              approverId: s.approverId,
              status: s.status,
            })),
          },
        },
        include: {
          leaveType: true,
          approvalSteps: true,
        },
      });

      // 6. Hold balance (or deduct immediately if auto-approved)
      await this.balanceService.holdBalance(tx, {
        employeeId: userId,
        leaveTypeId: dto.leaveTypeId,
        year,
        days: calc.totalDays,
        requestId: created.id,
        actorId: userId,
        allowNegativeBalance: policy?.allowNegativeBalance ?? false,
      });

      if (initialStatus === LeaveRequestStatus.APPROVED) {
        await this.balanceService.deductApproved(tx, {
          employeeId: userId,
          leaveTypeId: dto.leaveTypeId,
          year,
          days: calc.totalDays,
          requestId: created.id,
          actorId: userId,
        });
      } else {
        const firstPending = steps.find(
          (s) => s.status === LeaveApprovalStatus.PENDING,
        );
        if (firstPending?.approverId) {
          await tx.leaveNotification.create({
            data: {
              userId: firstPending.approverId,
              requestId: created.id,
              title: 'New Leave Request Pending Review',
              message: `${employee.name} requested ${calc.totalDays} day(s) of ${leaveType.name} (${dto.startDate} to ${dto.endDate}).`,
              type: 'ACTION_REQUIRED',
            },
          });
        }
      }

      return created;
    });
  }

  async listMyRequests(userId: string, query: ListLeaveRequestsQueryDto) {
    const where: Prisma.LeaveRequestWhereInput = {
      employeeId: userId,
      ...(query.year ? { year: query.year } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.leaveRequest.count({ where }),
      this.prisma.leaveRequest.findMany({
        where,
        include: {
          leaveType: true,
          handoverEmployee: { select: { id: true, name: true } },
          approvalSteps: {
            include: { approver: { select: { id: true, name: true, role: true } } },
            orderBy: { sequence: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      total,
      page: query.page,
      limit: query.limit,
      requests: items.map((r) => ({
        ...r,
        startDate: this.calculator.formatUtcDate(r.startDate),
        endDate: this.calculator.formatUtcDate(r.endDate),
        totalDays: Number(r.totalDays),
      })),
    };
  }

  async getRequestDetail(userId: string, userRole: string, requestId: string) {
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id: requestId },
      include: {
        employee: { select: { id: true, name: true, email: true, managerId: true } },
        leaveType: true,
        handoverEmployee: { select: { id: true, name: true, email: true } },
        approvalSteps: {
          include: { approver: { select: { id: true, name: true, role: true } } },
          orderBy: { sequence: 'asc' },
        },
        revisions: {
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!request) throw new NotFoundError('Leave request not found');

    const isPrivileged = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.HR_EXECUTIVE,
        UserRole.MANAGER,
        UserRole.TEAM_LEAD,
      ] as string[]
    ).includes(userRole);

    if (request.employeeId !== userId && !isPrivileged) {
      throw new ForbiddenError('You do not have access to this leave request');
    }

    const timeline = this.workflowService.buildTimeline(request);
    const todayStr = this.calculator.formatUtcDate(new Date());
    const startStr = this.calculator.formatUtcDate(request.startDate);

    const canEdit =
      request.employeeId === userId &&
      request.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION;
    const canWithdraw =
      request.employeeId === userId &&
      (request.status === LeaveRequestStatus.SUBMITTED ||
        request.status === LeaveRequestStatus.IN_REVIEW ||
        request.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION ||
        (request.status === LeaveRequestStatus.APPROVED && startStr > todayStr));

    return {
      request: {
        ...request,
        startDate: startStr,
        endDate: this.calculator.formatUtcDate(request.endDate),
        totalDays: Number(request.totalDays),
      },
      timeline,
      canEdit,
      canWithdraw,
    };
  }

  async updateAndResubmit(
    userId: string,
    requestId: string,
    dto: UpdateLeaveRequestDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existing = await tx.leaveRequest.findUnique({
        where: { id: requestId },
        include: { approvalSteps: { orderBy: { sequence: 'asc' } } },
      });
      if (!existing) throw new NotFoundError('Leave request not found');
      if (existing.employeeId !== userId) {
        throw new ForbiddenError('You can only edit your own leave request');
      }
      if (existing.status !== LeaveRequestStatus.RETURNED_FOR_CORRECTION) {
        throw new BadRequestError(
          'Only requests returned for correction can be edited and resubmitted',
        );
      }

      const newLeaveTypeId = dto.leaveTypeId ?? existing.leaveTypeId;
      const newStartStr =
        dto.startDate ?? this.calculator.formatUtcDate(existing.startDate);
      const newEndStr =
        dto.endDate ?? this.calculator.formatUtcDate(existing.endDate);
      const newDuration = dto.durationType ?? existing.durationType;
      const newStartTime =
        dto.startTime !== undefined ? dto.startTime : existing.startTime;
      const newEndTime = dto.endTime !== undefined ? dto.endTime : existing.endTime;

      const startDate = this.calculator.parseUtcDate(newStartStr);
      const endDate = this.calculator.parseUtcDate(newEndStr);
      const newYear = startDate.getUTCFullYear();

      const leaveType = await tx.leaveType.findUnique({
        where: { id: newLeaveTypeId },
      });
      if (!leaveType || !leaveType.isActive) {
        throw new NotFoundError('Active leave type not found');
      }

      const schedule = await this.getWorkSchedule(tx);
      const holidayDates = await this.getHolidayDatesSet(startDate, endDate, tx);

      const calc = this.calculator.calculate({
        startDate: newStartStr,
        endDate: newEndStr,
        durationType: newDuration,
        startTime: newStartTime,
        endTime: newEndTime,
        countsWeekends: leaveType.countsWeekends,
        countsHolidays: leaveType.countsHolidays,
        allowHalfDay: leaveType.allowHalfDay,
        allowHourly: leaveType.allowHourly,
        workingDaysOfWeek: schedule.workingDaysOfWeek,
        hoursPerDay: schedule.hoursPerDay,
        holidayDates,
      });

      const overlap = await this.checkOverlap(tx, {
        employeeId: userId,
        startDate,
        endDate,
        durationType: newDuration,
        startTime: newStartTime,
        endTime: newEndTime,
        excludeRequestId: existing.id,
      });
      if (overlap.hasOverlap) {
        throw new ConflictError(
          `Updated dates overlap with existing request ${overlap.conflictingRequestNumber}`,
        );
      }

      // Release old hold and place new hold
      await this.balanceService.releaseHold(tx, {
        employeeId: userId,
        leaveTypeId: existing.leaveTypeId,
        year: existing.year,
        days: Number(existing.totalDays),
        requestId: existing.id,
        actorId: userId,
        note: 'Released hold during request edit/resubmission',
      });

      await this.balanceService.ensureEmployeeBalances(userId, newYear, tx);
      await this.balanceService.holdBalance(tx, {
        employeeId: userId,
        leaveTypeId: newLeaveTypeId,
        year: newYear,
        days: calc.totalDays,
        requestId: existing.id,
        actorId: userId,
        allowNegativeBalance: false,
      });

      // Log revision
      const changes: Record<string, { from: unknown; to: unknown }> = {};
      if (newStartStr !== this.calculator.formatUtcDate(existing.startDate)) {
        changes.startDate = {
          from: this.calculator.formatUtcDate(existing.startDate),
          to: newStartStr,
        };
      }
      if (newEndStr !== this.calculator.formatUtcDate(existing.endDate)) {
        changes.endDate = {
          from: this.calculator.formatUtcDate(existing.endDate),
          to: newEndStr,
        };
      }
      if (calc.totalDays !== Number(existing.totalDays)) {
        changes.totalDays = { from: Number(existing.totalDays), to: calc.totalDays };
      }
      if (dto.reason && dto.reason !== existing.reason) {
        changes.reason = { from: existing.reason, to: dto.reason };
      }

      await tx.leaveRequestRevision.create({
        data: {
          requestId: existing.id,
          changedById: userId,
          changesJson: changes as Prisma.InputJsonValue,
          note: 'Employee edited and resubmitted request',
        },
      });

      // Reset approval steps cleanly
      await tx.leaveApprovalStep.deleteMany({ where: { requestId: existing.id } });
      const { steps, initialStage, initialStatus } =
        await this.workflowService.buildApprovalSteps(
          {
            employeeId: userId,
            leaveTypeId: newLeaveTypeId,
            totalDays: calc.totalDays,
          },
          tx,
        );

      return tx.leaveRequest.update({
        where: { id: existing.id },
        data: {
          leaveTypeId: newLeaveTypeId,
          year: newYear,
          startDate,
          endDate,
          durationType: newDuration,
          startTime: newStartTime,
          endTime: newEndTime,
          totalDays: calc.totalDays,
          reason: dto.reason ?? existing.reason,
          attachmentUrl:
            dto.attachmentUrl !== undefined ? dto.attachmentUrl : existing.attachmentUrl,
          attachmentName:
            dto.attachmentName !== undefined ? dto.attachmentName : existing.attachmentName,
          contactDuringLeave:
            dto.contactDuringLeave !== undefined
              ? dto.contactDuringLeave
              : existing.contactDuringLeave,
          handoverEmployeeId:
            dto.handoverEmployeeId !== undefined
              ? dto.handoverEmployeeId
              : existing.handoverEmployeeId,
          emergencyContact:
            dto.emergencyContact !== undefined
              ? dto.emergencyContact
              : existing.emergencyContact,
          status: initialStatus,
          currentStage: initialStage,
          approvalSteps: {
            create: steps.map((s) => ({
              stage: s.stage,
              sequence: s.sequence,
              approverId: s.approverId,
              status: s.status,
            })),
          },
        },
        include: { leaveType: true, approvalSteps: true },
      });
    });
  }

  async withdrawRequest(userId: string, requestId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

      const existing = await tx.leaveRequest.findUnique({
        where: { id: requestId },
      });
      if (!existing) throw new NotFoundError('Leave request not found');
      if (existing.employeeId !== userId) {
        throw new ForbiddenError('You can only withdraw your own leave request');
      }

      if (
        existing.status === LeaveRequestStatus.SUBMITTED ||
        existing.status === LeaveRequestStatus.IN_REVIEW ||
        existing.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION
      ) {
        await this.balanceService.releaseHold(tx, {
          employeeId: userId,
          leaveTypeId: existing.leaveTypeId,
          year: existing.year,
          days: Number(existing.totalDays),
          requestId: existing.id,
          actorId: userId,
          note: 'Employee withdrew pending request',
        });

        return tx.leaveRequest.update({
          where: { id: existing.id },
          data: {
            status: LeaveRequestStatus.WITHDRAWN,
            currentStage: LeaveWorkflowStage.FINAL_DECISION,
          },
        });
      }

      if (existing.status === LeaveRequestStatus.APPROVED) {
        const todayStr = this.calculator.formatUtcDate(new Date());
        const startStr = this.calculator.formatUtcDate(existing.startDate);
        if (startStr <= todayStr) {
          throw new BadRequestError(
            'Past or ongoing approved leave cannot be cancelled by employee; contact HR',
          );
        }

        await this.balanceService.refundApproved(tx, {
          employeeId: userId,
          leaveTypeId: existing.leaveTypeId,
          year: existing.year,
          days: Number(existing.totalDays),
          requestId: existing.id,
          actorId: userId,
          note: 'Employee cancelled upcoming approved leave',
        });

        return tx.leaveRequest.update({
          where: { id: existing.id },
          data: {
            status: LeaveRequestStatus.CANCELLED,
            currentStage: LeaveWorkflowStage.FINAL_DECISION,
          },
        });
      }

      throw new BadRequestError(`Request in status ${existing.status} cannot be withdrawn`);
    });
  }

  async getAnalytics(userId: string, userRole: string, requestedYear?: number) {
    const year = await this.resolveActiveYear(requestedYear);

    const myRequests = await this.prisma.leaveRequest.findMany({
      where: { employeeId: userId, year, status: LeaveRequestStatus.APPROVED },
      include: { leaveType: true },
    });

    const monthlyUsage = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      days: 0,
    }));
    const byTypeMap = new Map<string, { name: string; color: string; days: number }>();

    for (const r of myRequests) {
      const m = r.startDate.getUTCMonth();
      monthlyUsage[m].days = Number(
        (monthlyUsage[m].days + Number(r.totalDays)).toFixed(2),
      );
      const prev = byTypeMap.get(r.leaveTypeId) ?? {
        name: r.leaveType.name,
        color: r.leaveType.color,
        days: 0,
      };
      prev.days = Number((prev.days + Number(r.totalDays)).toFixed(2));
      byTypeMap.set(r.leaveTypeId, prev);
    }

    const canViewOrg = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.HR_EXECUTIVE,
        UserRole.MANAGER,
      ] as string[]
    ).includes(userRole);

    let departmentSummary: Array<{ departmentName: string; totalDays: number; requestsCount: number }> = [];
    if (canViewOrg) {
      const orgRequests = await this.prisma.leaveRequest.findMany({
        where: { year, status: LeaveRequestStatus.APPROVED },
        include: { employee: { include: { department: true } } },
      });
      const deptMap = new Map<string, { departmentName: string; totalDays: number; requestsCount: number }>();
      for (const r of orgRequests) {
        const dName = r.employee.department?.name ?? 'Unassigned';
        const prev = deptMap.get(dName) ?? { departmentName: dName, totalDays: 0, requestsCount: 0 };
        prev.totalDays = Number((prev.totalDays + Number(r.totalDays)).toFixed(2));
        prev.requestsCount += 1;
        deptMap.set(dName, prev);
      }
      departmentSummary = Array.from(deptMap.values());
    }

    return {
      year,
      monthlyUsage,
      byType: Array.from(byTypeMap.values()),
      departmentSummary,
    };
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const notif = await this.prisma.leaveNotification.findUnique({
      where: { id: notificationId },
    });
    if (!notif || notif.userId !== userId) {
      throw new NotFoundError('Notification not found');
    }
    return this.prisma.leaveNotification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async listHandoverCandidates(userId: string) {
    const me = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { departmentId: true },
    });
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        id: { not: userId },
        ...(me?.departmentId ? { departmentId: me.departmentId } : {}),
      },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
      take: 50,
    });
  }
}
