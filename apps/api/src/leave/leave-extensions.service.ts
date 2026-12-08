import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  LeaveLedgerChangeType,
  PayrollAdjustmentStatus,
  PayrollAdjustmentType,
  SalaryStructureStatus,
} from '@prisma/client';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';

@Injectable()
export class LeaveExtensionsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly notifications: NotificationsService,
    private readonly scheduler: SchedulerService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'leave.carry-forward-lapse',
      intervalMs: 24 * 60 * 60 * 1000,
      handler: () => this.processCompOffExpiry().then(() => undefined),
    });

    this.approvals.registerHandler('LEAVE.ENCASHMENT', {
      onApproved: async (instance) => {
        await this.applyApprovedEncashment(instance.subjectId);
      },
      onRejected: async (instance) => {
        await this.prisma.leaveEncashmentRequest.updateMany({
          where: { id: instance.subjectId },
          data: { status: 'REJECTED' },
        });
      },
    });
  }

  async listEncashmentPolicies() {
    return this.prisma.leaveEncashmentPolicy.findMany({ where: { isActive: true } });
  }

  async upsertEncashmentPolicy(dto: {
    legalEntityId?: string;
    leaveTypeId: string;
    minDays?: number;
    maxDaysPerYear?: number;
    allowEmployeeApply?: boolean;
    encashOnExit?: boolean;
    dailyRateDivisor?: number;
  }) {
    const existing = await this.prisma.leaveEncashmentPolicy.findFirst({
      where: { legalEntityId: dto.legalEntityId ?? null, leaveTypeId: dto.leaveTypeId },
    });
    if (existing) {
      return this.prisma.leaveEncashmentPolicy.update({
        where: { id: existing.id },
        data: dto,
      });
    }
    return this.prisma.leaveEncashmentPolicy.create({ data: dto });
  }

  async requestEncashment(
    employeeId: string,
    dto: { leaveTypeId: string; year: number; daysRequested: number },
    ipAddress?: string,
  ) {
    const emp = await this.prisma.user.findUnique({ where: { id: employeeId } });
    if (!emp) throw new NotFoundError('Employee not found');

    const policy = await this.prisma.leaveEncashmentPolicy.findFirst({
      where: {
        leaveTypeId: dto.leaveTypeId,
        isActive: true,
        OR: [{ legalEntityId: emp.legalEntityId }, { legalEntityId: null }],
      },
    });
    if (!policy) throw new BadRequestError('Leave encashment is not enabled for this leave type');
    if (dto.daysRequested < Number(policy.minDays) || dto.daysRequested > Number(policy.maxDaysPerYear)) {
      throw new BadRequestError(
        `Requested days must be between ${policy.minDays} and ${policy.maxDaysPerYear}`,
      );
    }

    const bal = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId,
          leaveTypeId: dto.leaveTypeId,
          year: dto.year,
        },
      },
    });
    if (!bal) throw new BadRequestError('No leave balance found for the requested year');

    const available =
      Number(bal.entitled) +
      Number(bal.carriedForward) +
      Number(bal.accrued) +
      Number(bal.adjusted) -
      Number(bal.used) -
      Number(bal.pending);
    if (dto.daysRequested > available) {
      throw new BadRequestError(`Insufficient leave balance (available: ${available})`);
    }

    const salary = await this.prisma.employeeSalaryStructure.findFirst({
      where: { userId: employeeId, status: SalaryStructureStatus.ACTIVE },
      orderBy: { effectiveFrom: 'desc' },
    });
    const dailyRate = salary ? Number(salary.basicSalary) / policy.dailyRateDivisor : 0;
    const estimatedAmount = Math.round(dailyRate * dto.daysRequested * 100) / 100;

    const requestNumber = await this.numbering.next('LEAVE_ENCASH', undefined, {
      prefix: 'LENC-',
      padding: 5,
    });

    const req = await this.prisma.leaveEncashmentRequest.create({
      data: {
        requestNumber,
        employeeId,
        legalEntityId: emp.legalEntityId,
        leaveTypeId: dto.leaveTypeId,
        year: dto.year,
        daysRequested: dto.daysRequested,
        estimatedAmount,
      },
    });

    const instance = await this.approvals.start({
      processKey: 'LEAVE.ENCASHMENT',
      subjectType: 'LeaveEncashmentRequest',
      subjectId: req.id,
      legalEntityId: emp.legalEntityId,
      requesterId: employeeId,
      ipAddress,
      context: {
        employeeId,
        amount: estimatedAmount,
        title: `Leave Encashment ${requestNumber}: ${dto.daysRequested} days (${emp.name})`,
        linkUrl: '/leave/manage',
      },
    });

    return this.prisma.leaveEncashmentRequest.update({
      where: { id: req.id },
      data: { approvalInstanceId: instance.id },
    });
  }

  private async applyApprovedEncashment(requestId: string) {
    const req = await this.prisma.leaveEncashmentRequest.findUnique({ where: { id: requestId } });
    if (!req || req.status === 'APPLIED') return;

    const bal = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: req.employeeId,
          leaveTypeId: req.leaveTypeId,
          year: req.year,
        },
      },
    });
    if (!bal) return;

    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);

    await this.prisma.$transaction(async (tx) => {
      const updatedBal = await tx.leaveBalance.update({
        where: { id: bal.id },
        data: { used: { increment: req.daysRequested } },
      });

      const availableAfter =
        Number(updatedBal.entitled) +
        Number(updatedBal.carriedForward) +
        Number(updatedBal.accrued) +
        Number(updatedBal.adjusted) -
        Number(updatedBal.used) -
        Number(updatedBal.pending);

      await tx.leaveBalanceLedger.create({
        data: {
          balanceId: bal.id,
          changeType: LeaveLedgerChangeType.ENCASHMENT,
          daysDelta: -Number(req.daysRequested),
          balanceAfter: availableAfter,
          note: `Leave encashment ${req.requestNumber}`,
        },
      });

      const adj = await tx.payrollAdjustment.create({
        data: {
          userId: req.employeeId,
          type: PayrollAdjustmentType.LEAVE_ENCASHMENT,
          description: `Leave Encashment ${req.requestNumber} (${req.daysRequested} days)`,
          amount: req.estimatedAmount,
          isTaxable: true,
          isEpfEtfLiable: false,
          targetPeriodStart: periodStart,
          status: PayrollAdjustmentStatus.PENDING,
          sourceType: 'LEAVE_ENCASHMENT',
          sourceId: req.id,
        },
      });

      await tx.leaveEncashmentRequest.update({
        where: { id: req.id },
        data: { status: 'APPLIED', payrollAdjId: adj.id },
      });
    });
  }

  async grantCompOff(
    actorId: string,
    dto: {
      employeeId: string;
      workDate: string;
      hoursWorked: number;
      daysCredited: number;
      expiryDays?: number;
      reason: string;
    },
  ) {
    const expiresAt = new Date(dto.workDate);
    expiresAt.setDate(expiresAt.getDate() + (dto.expiryDays ?? 90));
    return this.prisma.compOffCredit.create({
      data: {
        employeeId: dto.employeeId,
        workDate: new Date(dto.workDate),
        hoursWorked: dto.hoursWorked,
        daysCredited: dto.daysCredited,
        expiresAt,
        approvedById: actorId,
        reason: dto.reason,
      },
    });
  }

  async listCompOffs(employeeId: string) {
    return this.prisma.compOffCredit.findMany({
      where: { employeeId },
      orderBy: { expiresAt: 'asc' },
    });
  }

  async listSandwichRules() {
    return this.prisma.sandwichRule.findMany({ where: { isActive: true } });
  }

  async upsertSandwichRule(dto: {
    legalEntityId?: string;
    leaveTypeId: string;
    countWeekends: boolean;
    countHolidays: boolean;
    requireBothSidesOff?: boolean;
  }) {
    const existing = await this.prisma.sandwichRule.findFirst({
      where: { legalEntityId: dto.legalEntityId ?? null, leaveTypeId: dto.leaveTypeId },
    });
    if (existing) {
      return this.prisma.sandwichRule.update({ where: { id: existing.id }, data: dto });
    }
    return this.prisma.sandwichRule.create({ data: dto });
  }

  async processCompOffExpiry(now = new Date()): Promise<{ expired: number }> {
    const due = await this.prisma.compOffCredit.findMany({
      where: { status: 'ACTIVE', expiresAt: { lt: now } },
    });
    if (due.length === 0) return { expired: 0 };

    await this.prisma.compOffCredit.updateMany({
      where: { id: { in: due.map((d) => d.id) } },
      data: { status: 'EXPIRED' },
    });

    for (const c of due) {
      await this.notifications.notify({
        userIds: [c.employeeId],
        type: 'COMP_OFF_EXPIRED',
        title: 'Comp-off credit expired',
        body: `Your comp-off credit from ${c.workDate.toISOString().slice(0, 10)} has expired.`,
        linkUrl: '/employee/leave',
      });
    }
    return { expired: due.length };
  }
}
