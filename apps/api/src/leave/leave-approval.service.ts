import { Injectable } from '@nestjs/common';
import {
  LeaveApprovalStatus,
  LeaveRequestStatus,
  LeaveWorkflowStage,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { ApprovalActionDto } from './dto/leave.dto';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveCalculatorService } from './leave-calculator.service';

const HR_ROLES: string[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

@Injectable()
export class LeaveApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balanceService: LeaveBalanceService,
    private readonly calculator: LeaveCalculatorService,
  ) {}

  private pendingWhere(approverId: string, approverRole: string) {
    const isHrOrAdmin = HR_ROLES.includes(approverRole);
    return {
      status: LeaveApprovalStatus.PENDING,
      request: {
        status: { in: [LeaveRequestStatus.SUBMITTED, LeaveRequestStatus.IN_REVIEW] },
        // Approvers never act on their own requests
        employeeId: { not: approverId },
      },
      OR: [
        { approverId },
        ...(isHrOrAdmin ? [{ stage: LeaveWorkflowStage.HR_VERIFICATION }] : []),
      ],
    };
  }

  async countPendingApprovals(approverId: string, approverRole: string) {
    return this.prisma.leaveApprovalStep.count({
      where: this.pendingWhere(approverId, approverRole),
    });
  }

  async listPendingApprovals(approverId: string, approverRole: string) {
    const steps = await this.prisma.leaveApprovalStep.findMany({
      where: this.pendingWhere(approverId, approverRole),
      include: {
        request: {
          include: {
            employee: {
              select: {
                id: true,
                name: true,
                email: true,
                department: { select: { name: true } },
              },
            },
            leaveType: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return steps.map((s) => ({
      stepId: s.id,
      stage: s.stage,
      requestId: s.request.id,
      requestNumber: s.request.requestNumber,
      employee: s.request.employee,
      leaveType: s.request.leaveType,
      startDate: this.calculator.formatUtcDate(s.request.startDate),
      endDate: this.calculator.formatUtcDate(s.request.endDate),
      durationType: s.request.durationType,
      totalDays: Number(s.request.totalDays),
      reason: s.request.reason,
      attachmentUrl: s.request.attachmentUrl,
      createdAt: s.request.createdAt,
    }));
  }

  async actOnRequest(
    approverId: string,
    approverRole: string,
    requestId: string,
    dto: ApprovalActionDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.leaveRequest.findUnique({
        where: { id: requestId },
        include: {
          employee: true,
          leaveType: true,
          approvalSteps: { orderBy: { sequence: 'asc' } },
        },
      });
      if (!request) throw new NotFoundError('Leave request not found');

      if (request.employeeId === approverId) {
        throw new ForbiddenError('You cannot approve or reject your own leave request');
      }

      const activeStep = request.approvalSteps.find(
        (s) => s.status === LeaveApprovalStatus.PENDING,
      );
      if (!activeStep) {
        throw new BadRequestError('No pending approval step found for this request');
      }

      const isHrOrAdmin = HR_ROLES.includes(approverRole);
      const canAct =
        activeStep.approverId === approverId ||
        (activeStep.stage === LeaveWorkflowStage.HR_VERIFICATION && isHrOrAdmin) ||
        approverRole === UserRole.SUPER_ADMIN;

      if (!canAct) {
        throw new ForbiddenError('You are not authorized to act on this approval stage');
      }

      if (dto.action === 'REJECT') {
        await tx.leaveApprovalStep.update({
          where: { id: activeStep.id },
          data: {
            status: LeaveApprovalStatus.REJECTED,
            approverId,
            comment: dto.comment ?? null,
            actedAt: new Date(),
          },
        });

        await this.balanceService.releaseHold(tx, {
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          year: request.year,
          days: Number(request.totalDays),
          requestId: request.id,
          actorId: approverId,
          note: `Rejected at ${activeStep.stage}: ${dto.comment ?? ''}`,
        });

        const updated = await tx.leaveRequest.update({
          where: { id: request.id },
          data: {
            status: LeaveRequestStatus.REJECTED,
            currentStage: LeaveWorkflowStage.FINAL_DECISION,
          },
        });

        await tx.leaveNotification.create({
          data: {
            userId: request.employeeId,
            requestId: request.id,
            title: `Leave Request ${request.requestNumber} Rejected`,
            message: `Your ${request.leaveType.name} request was rejected. Reason: ${dto.comment}`,
            type: 'REJECTED',
          },
        });

        return updated;
      }

      if (dto.action === 'RETURN_FOR_CORRECTION') {
        await tx.leaveApprovalStep.update({
          where: { id: activeStep.id },
          data: {
            status: LeaveApprovalStatus.RETURNED,
            approverId,
            comment: dto.comment ?? null,
            actedAt: new Date(),
          },
        });

        const updated = await tx.leaveRequest.update({
          where: { id: request.id },
          data: {
            status: LeaveRequestStatus.RETURNED_FOR_CORRECTION,
          },
        });

        await tx.leaveNotification.create({
          data: {
            userId: request.employeeId,
            requestId: request.id,
            title: `Correction Requested on ${request.requestNumber}`,
            message: `Please update and resubmit your ${request.leaveType.name} request: ${dto.comment}`,
            type: 'WARNING',
          },
        });

        return updated;
      }

      // APPROVE
      await tx.leaveApprovalStep.update({
        where: { id: activeStep.id },
        data: {
          status: LeaveApprovalStatus.APPROVED,
          approverId,
          comment: dto.comment ?? null,
          actedAt: new Date(),
        },
      });

      const nextWaitingStep = request.approvalSteps.find(
        (s) =>
          s.sequence > activeStep.sequence &&
          s.status === LeaveApprovalStatus.WAITING,
      );

      if (nextWaitingStep) {
        await tx.leaveApprovalStep.update({
          where: { id: nextWaitingStep.id },
          data: { status: LeaveApprovalStatus.PENDING },
        });

        const updated = await tx.leaveRequest.update({
          where: { id: request.id },
          data: {
            status: LeaveRequestStatus.IN_REVIEW,
            currentStage: nextWaitingStep.stage,
          },
        });

        if (nextWaitingStep.approverId) {
          await tx.leaveNotification.create({
            data: {
              userId: nextWaitingStep.approverId,
              requestId: request.id,
              title: `Leave Request ${request.requestNumber} Awaiting Your Review`,
              message: `${request.employee.name}'s ${request.leaveType.name} request moved to ${nextWaitingStep.stage}.`,
              type: 'ACTION_REQUIRED',
            },
          });
        }

        await tx.leaveNotification.create({
          data: {
            userId: request.employeeId,
            requestId: request.id,
            title: `Stage Approved: ${activeStep.stage}`,
            message: `Your request ${request.requestNumber} passed ${activeStep.stage} and is now at ${nextWaitingStep.stage}.`,
            type: 'INFO',
          },
        });

        return updated;
      }

      // Final approval reached!
      await this.balanceService.deductApproved(tx, {
        employeeId: request.employeeId,
        leaveTypeId: request.leaveTypeId,
        year: request.year,
        days: Number(request.totalDays),
        requestId: request.id,
        actorId: approverId,
      });

      const updated = await tx.leaveRequest.update({
        where: { id: request.id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          currentStage: LeaveWorkflowStage.FINAL_DECISION,
        },
      });

      await tx.leaveNotification.create({
        data: {
          userId: request.employeeId,
          requestId: request.id,
          title: `Leave Request ${request.requestNumber} Approved`,
          message: `Your ${request.leaveType.name} (${Number(request.totalDays)} day(s)) has been fully approved.`,
          type: 'APPROVED',
        },
      });

      return updated;
    });
  }
}
