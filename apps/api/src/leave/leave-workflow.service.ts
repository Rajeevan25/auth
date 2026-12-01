import { Injectable } from '@nestjs/common';
import {
  ApprovalThresholdRule,
  LeaveApprovalStatus,
  LeaveRequestStatus,
  LeaveWorkflowStage,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type TxClient = Prisma.TransactionClient;

export interface PlannedApprovalStep {
  stage: LeaveWorkflowStage;
  sequence: number;
  approverId: string | null;
  status: LeaveApprovalStatus;
}

@Injectable()
export class LeaveWorkflowService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveThresholdRule(
    leaveTypeId: string,
    departmentId: string | null,
    client: PrismaService | TxClient = this.prisma,
  ): Promise<ApprovalThresholdRule | null> {
    const rules = await client.approvalThresholdRule.findMany({
      where: { isActive: true },
    });

    return (
      rules.find((r) => r.leaveTypeId === leaveTypeId && r.departmentId === departmentId) ??
      rules.find((r) => r.leaveTypeId === leaveTypeId && r.departmentId === null) ??
      rules.find((r) => r.leaveTypeId === null && r.departmentId === departmentId) ??
      rules.find((r) => r.leaveTypeId === null && r.departmentId === null) ??
      null
    );
  }

  /**
   * Build the ordered approval steps for a leave request based on Admin-configured thresholds.
   */
  async buildApprovalSteps(
    params: {
      employeeId: string;
      leaveTypeId: string;
      totalDays: number;
    },
    client: PrismaService | TxClient = this.prisma,
  ): Promise<{
    steps: PlannedApprovalStep[];
    initialStage: LeaveWorkflowStage;
    initialStatus: LeaveRequestStatus;
  }> {
    const employee = await client.user.findUnique({
      where: { id: params.employeeId },
      include: { department: true },
    });

    const rule = await this.resolveThresholdRule(
      params.leaveTypeId,
      employee?.departmentId ?? null,
      client,
    );

    const requireManager = rule?.requireManagerApproval ?? true;
    const deptHeadThreshold = rule?.requireDeptHeadAboveDays
      ? Number(rule.requireDeptHeadAboveDays)
      : null;
    const requireHr = rule?.requireHrVerification ?? true;

    const managerId = employee?.managerId ?? null;
    const deptHeadId = employee?.department?.headId ?? null;

    const needManager = requireManager && Boolean(managerId);
    const needDeptHead =
      deptHeadThreshold !== null &&
      params.totalDays >= deptHeadThreshold &&
      Boolean(deptHeadId) &&
      deptHeadId !== managerId;

    const rawSteps: Array<{
      stage: LeaveWorkflowStage;
      sequence: number;
      approverId: string | null;
      required: boolean;
    }> = [
      {
        stage: LeaveWorkflowStage.MANAGER_REVIEW,
        sequence: 1,
        approverId: managerId,
        required: needManager,
      },
      {
        stage: LeaveWorkflowStage.DEPT_HEAD_REVIEW,
        sequence: 2,
        approverId: deptHeadId,
        required: needDeptHead,
      },
      {
        stage: LeaveWorkflowStage.HR_VERIFICATION,
        sequence: 3,
        approverId: null, // Any HR_MANAGER / HR_EXECUTIVE / ADMIN / SUPER_ADMIN
        required: requireHr,
      },
    ];

    let firstPendingAssigned = false;
    let initialStage: LeaveWorkflowStage = LeaveWorkflowStage.FINAL_DECISION;

    const steps: PlannedApprovalStep[] = rawSteps.map((s) => {
      if (!s.required) {
        return {
          stage: s.stage,
          sequence: s.sequence,
          approverId: s.approverId,
          status: LeaveApprovalStatus.SKIPPED,
        };
      }
      if (!firstPendingAssigned) {
        firstPendingAssigned = true;
        initialStage = s.stage;
        return {
          stage: s.stage,
          sequence: s.sequence,
          approverId: s.approverId,
          status: LeaveApprovalStatus.PENDING,
        };
      }
      return {
        stage: s.stage,
        sequence: s.sequence,
        approverId: s.approverId,
        status: LeaveApprovalStatus.WAITING,
      };
    });

    const initialStatus = firstPendingAssigned
      ? LeaveRequestStatus.IN_REVIEW
      : LeaveRequestStatus.APPROVED;

    return { steps, initialStage, initialStatus };
  }

  /**
   * Build the 5-stage employee-facing timeline and compute expectedNextAction.
   */
  buildTimeline(request: {
    status: LeaveRequestStatus;
    currentStage: LeaveWorkflowStage;
    createdAt: Date;
    updatedAt: Date;
    employee: { name: string };
    approvalSteps: Array<{
      id: string;
      stage: LeaveWorkflowStage;
      sequence: number;
      status: LeaveApprovalStatus;
      comment: string | null;
      actedAt: Date | null;
      approver: { id: string; name: string; role: string } | null;
    }>;
  }) {
    const stepMap = new Map(request.approvalSteps.map((s) => [s.stage, s]));

    const managerStep = stepMap.get(LeaveWorkflowStage.MANAGER_REVIEW);
    const deptHeadStep = stepMap.get(LeaveWorkflowStage.DEPT_HEAD_REVIEW);
    const hrStep = stepMap.get(LeaveWorkflowStage.HR_VERIFICATION);

    const rejectedStep = request.approvalSteps.find(
      (s) => s.status === LeaveApprovalStatus.REJECTED,
    );
    const returnedStep = request.approvalSteps.find(
      (s) => s.status === LeaveApprovalStatus.RETURNED,
    );

    let finalStatus: 'COMPLETED' | 'REJECTED' | 'RETURNED' | 'PENDING' = 'PENDING';
    let finalSummary = 'Awaiting completion of approval stages';
    if (request.status === LeaveRequestStatus.APPROVED) {
      finalStatus = 'COMPLETED';
      finalSummary = 'Leave request approved and balance deducted';
    } else if (request.status === LeaveRequestStatus.REJECTED) {
      finalStatus = 'REJECTED';
      finalSummary = rejectedStep?.comment
        ? `Rejected: ${rejectedStep.comment}`
        : 'Leave request was rejected';
    } else if (request.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION) {
      finalStatus = 'RETURNED';
      finalSummary = returnedStep?.comment
        ? `Returned for correction: ${returnedStep.comment}`
        : 'Returned to employee for correction';
    } else if (request.status === LeaveRequestStatus.WITHDRAWN) {
      finalStatus = 'REJECTED';
      finalSummary = 'Withdrawn by employee';
    } else if (request.status === LeaveRequestStatus.CANCELLED) {
      finalStatus = 'REJECTED';
      finalSummary = 'Cancelled after approval (balance refunded)';
    }

    let expectedNextAction = 'No further action required';
    if (request.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION) {
      expectedNextAction = 'Employee needs to update and resubmit this request';
    } else if (
      request.status === LeaveRequestStatus.SUBMITTED ||
      request.status === LeaveRequestStatus.IN_REVIEW
    ) {
      const activeStep = request.approvalSteps.find(
        (s) => s.status === LeaveApprovalStatus.PENDING,
      );
      if (activeStep?.stage === LeaveWorkflowStage.MANAGER_REVIEW) {
        expectedNextAction = `Waiting on ${activeStep.approver?.name ?? 'Reporting Manager'} (Manager Review)`;
      } else if (activeStep?.stage === LeaveWorkflowStage.DEPT_HEAD_REVIEW) {
        expectedNextAction = `Waiting on ${activeStep.approver?.name ?? 'Department Head'} (Department Head Review)`;
      } else if (activeStep?.stage === LeaveWorkflowStage.HR_VERIFICATION) {
        expectedNextAction = 'Waiting on HR team for policy verification and finalization';
      }
    }

    const stages = [
      {
        stage: LeaveWorkflowStage.REQUEST_SUBMITTED,
        title: 'Request Submitted',
        description: `${request.employee.name} submitted the request`,
        status: 'COMPLETED',
        actorName: request.employee.name,
        actedAt: request.createdAt,
        comment: null,
      },
      {
        stage: LeaveWorkflowStage.MANAGER_REVIEW,
        title: 'Manager Review',
        description: 'Assigned reporting manager review',
        status: managerStep?.status ?? LeaveApprovalStatus.SKIPPED,
        actorName: managerStep?.approver?.name ?? null,
        actedAt: managerStep?.actedAt ?? null,
        comment: managerStep?.comment ?? null,
      },
      {
        stage: LeaveWorkflowStage.DEPT_HEAD_REVIEW,
        title: 'Department Head Review',
        description: 'Second-level approval when required by policy',
        status: deptHeadStep?.status ?? LeaveApprovalStatus.SKIPPED,
        actorName: deptHeadStep?.approver?.name ?? null,
        actedAt: deptHeadStep?.actedAt ?? null,
        comment: deptHeadStep?.comment ?? null,
      },
      {
        stage: LeaveWorkflowStage.HR_VERIFICATION,
        title: 'HR Verification',
        description: 'HR checks policy and finalizes the request',
        status: hrStep?.status ?? LeaveApprovalStatus.SKIPPED,
        actorName: hrStep?.approver?.name ?? null,
        actedAt: hrStep?.actedAt ?? null,
        comment: hrStep?.comment ?? null,
      },
      {
        stage: LeaveWorkflowStage.FINAL_DECISION,
        title: 'Final Decision',
        description: finalSummary,
        status: finalStatus,
        actorName:
          rejectedStep?.approver?.name ??
          hrStep?.approver?.name ??
          deptHeadStep?.approver?.name ??
          managerStep?.approver?.name ??
          null,
        actedAt:
          request.status === LeaveRequestStatus.APPROVED ||
          request.status === LeaveRequestStatus.REJECTED ||
          request.status === LeaveRequestStatus.RETURNED_FOR_CORRECTION
            ? request.updatedAt
            : null,
        comment: rejectedStep?.comment ?? returnedStep?.comment ?? null,
      },
    ];

    return {
      stages,
      expectedNextAction,
      approvedBy: request.approvalSteps
        .filter((s) => s.status === LeaveApprovalStatus.APPROVED && s.approver)
        .map((s) => ({
          stage: s.stage,
          name: s.approver!.name,
          actedAt: s.actedAt,
        })),
      rejectedBy: rejectedStep?.approver
        ? {
            stage: rejectedStep.stage,
            name: rejectedStep.approver.name,
            actedAt: rejectedStep.actedAt,
            reason: rejectedStep.comment,
          }
        : null,
    };
  }
}
