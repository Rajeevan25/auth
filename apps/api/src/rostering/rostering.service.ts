import { Injectable, OnModuleInit } from '@nestjs/common';
import { LeaveRequestStatus, RosterStatus } from '@prisma/client';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';

@Injectable()
export class RosteringService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ApprovalsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.approvals.registerHandler('ROSTER.SWAP', {
      onApproved: async (instance) => {
        const swap = await this.prisma.shiftSwapRequest.findUnique({
          where: { id: instance.subjectId },
        });
        if (!swap) return;
        const from = await this.prisma.rosterAssignment.findUnique({
          where: { id: swap.fromAssignmentId },
        });
        if (from) {
          await this.prisma.rosterAssignment.update({
            where: { id: from.id },
            data: { employeeId: swap.targetEmployeeId },
          });
        }
        await this.prisma.shiftSwapRequest.update({
          where: { id: swap.id },
          data: { status: 'APPROVED' },
        });
      },
      onRejected: async (instance) => {
        await this.prisma.shiftSwapRequest.updateMany({
          where: { id: instance.subjectId },
          data: { status: 'REJECTED' },
        });
      },
    });
  }

  async listShiftTemplates() {
    return this.prisma.shiftConfig.findMany({ orderBy: { name: 'asc' } });
  }

  async listRosters() {
    return this.prisma.roster.findMany({
      include: { assignments: true },
      orderBy: { periodStart: 'desc' },
    });
  }

  async createRoster(dto: {
    name: string;
    departmentId?: string;
    periodStart: string;
    periodEnd: string;
  }) {
    return this.prisma.roster.create({
      data: {
        name: dto.name,
        departmentId: dto.departmentId ?? null,
        periodStart: new Date(dto.periodStart),
        periodEnd: new Date(dto.periodEnd),
      },
    });
  }

  async assignShift(
    rosterId: string,
    dto: { employeeId: string; shiftConfigId: string; workDate: string; isOnCall?: boolean },
  ) {
    const workDate = new Date(dto.workDate);

    // Check approved leave conflict
    const leaveConflict = await this.prisma.leaveRequest.findFirst({
      where: {
        employeeId: dto.employeeId,
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: workDate },
        endDate: { gte: workDate },
      },
    });
    if (leaveConflict) {
      throw new BadRequestError(
        `Employee has approved leave on ${dto.workDate} (${leaveConflict.requestNumber})`,
      );
    }

    return this.prisma.rosterAssignment.create({
      data: {
        rosterId,
        employeeId: dto.employeeId,
        shiftConfigId: dto.shiftConfigId,
        workDate,
        isOnCall: dto.isOnCall ?? false,
      },
    });
  }

  async publishRoster(rosterId: string, actorId: string) {
    const roster = await this.prisma.roster.findUnique({
      where: { id: rosterId },
      include: { assignments: true },
    });
    if (!roster) throw new NotFoundError('Roster not found');

    const updated = await this.prisma.roster.update({
      where: { id: rosterId },
      data: {
        status: RosterStatus.PUBLISHED,
        publishedAt: new Date(),
        publishedById: actorId,
      },
    });

    const empIds = Array.from(new Set(roster.assignments.map((a) => a.employeeId)));
    await this.notifications.notify({
      userIds: empIds,
      type: 'ROSTER_PUBLISHED',
      title: `Shift roster published: ${roster.name}`,
      body: `Your schedule for ${roster.periodStart.toISOString().slice(0, 10)} – ${roster.periodEnd.toISOString().slice(0, 10)} is now live.`,
      linkUrl: '/workspace',
    });

    return updated;
  }

  async requestSwap(
    requesterId: string,
    dto: { targetEmployeeId: string; fromAssignmentId: string; reason: string },
    ipAddress?: string,
  ) {
    const swap = await this.prisma.shiftSwapRequest.create({
      data: {
        requesterId,
        targetEmployeeId: dto.targetEmployeeId,
        fromAssignmentId: dto.fromAssignmentId,
        reason: dto.reason,
      },
    });

    const instance = await this.approvals.start({
      processKey: 'ROSTER.SWAP',
      subjectType: 'ShiftSwapRequest',
      subjectId: swap.id,
      requesterId,
      ipAddress,
      context: {
        employeeId: requesterId,
        title: `Shift Swap Request`,
        linkUrl: '/hr/workforce/rostering',
      },
    });

    return this.prisma.shiftSwapRequest.update({
      where: { id: swap.id },
      data: { approvalInstanceId: instance.id },
    });
  }

  async myRoster(employeeId: string) {
    return this.prisma.rosterAssignment.findMany({
      where: { employeeId, roster: { status: RosterStatus.PUBLISHED } },
      include: { roster: { select: { name: true } } },
      orderBy: { workDate: 'asc' },
    });
  }
}
