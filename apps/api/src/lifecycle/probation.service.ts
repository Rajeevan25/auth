import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  EmploymentStatus,
  EmploymentType,
  LifecycleEventStatus,
  LifecycleEventType,
  Prisma,
  ProbationRecommendation,
  ProbationReviewStatus,
  ProbationReviewType,
  ProbationStatus,
} from '@prisma/client';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { ESignService } from '../platform/esign/esign.service';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { LegalEntitiesService } from './legal-entities.service';
import { LifecycleApplierService } from './lifecycle-applier.service';

@Injectable()
export class ProbationService implements OnModuleInit {
  private readonly logger = new Logger(ProbationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ApprovalsService,
    private readonly notifications: NotificationsService,
    private readonly scheduler: SchedulerService,
    private readonly numbering: NumberingService,
    private readonly templates: TemplatesService,
    private readonly esign: ESignService,
    private readonly applier: LifecycleApplierService,
    private readonly legalEntities: LegalEntitiesService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'probation.review-reminders',
      intervalMs: 24 * 60 * 60 * 1000,
      handler: () => this.sendDueReviewReminders().then(() => undefined),
    });

    this.approvals.registerHandler('PROBATION.DECISION', {
      onApproved: async (instance) => {
        await this.applyApprovedDecision(instance.subjectId);
      },
      onRejected: async (instance) => {
        await this.prisma.probationRecord.updateMany({
          where: { id: instance.subjectId },
          data: { finalDecision: null, decisionNotes: 'Decision approval rejected' },
        });
      },
    });
  }

  async listPolicies(legalEntityId?: string) {
    return this.prisma.probationPolicy.findMany({
      where: {
        isActive: true,
        ...(legalEntityId ? { OR: [{ legalEntityId }, { legalEntityId: null }] } : {}),
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async createPolicy(dto: {
    name: string;
    legalEntityId?: string;
    gradeId?: string;
    employmentType?: EmploymentType;
    employeeCategoryId?: string;
    durationMonths?: number;
    reviewScheduleDays?: number[];
    maxExtensions?: number;
    maxExtensionMonths?: number;
    isDefault?: boolean;
  }) {
    return this.prisma.probationPolicy.create({
      data: {
        name: dto.name,
        legalEntityId: dto.legalEntityId ?? null,
        gradeId: dto.gradeId ?? null,
        employmentType: dto.employmentType ?? null,
        employeeCategoryId: dto.employeeCategoryId ?? null,
        durationMonths: dto.durationMonths ?? 3,
        reviewScheduleDays: dto.reviewScheduleDays ?? [30, 60, 90],
        maxExtensions: dto.maxExtensions ?? 2,
        maxExtensionMonths: dto.maxExtensionMonths ?? 3,
        isDefault: dto.isDefault ?? false,
      },
    });
  }

  async getOverview() {
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [active, extended, confirmed, dueSoon, overdueReviews] = await Promise.all([
      this.prisma.probationRecord.count({ where: { status: ProbationStatus.ACTIVE } }),
      this.prisma.probationRecord.count({ where: { status: ProbationStatus.EXTENDED } }),
      this.prisma.probationRecord.count({ where: { status: ProbationStatus.CONFIRMED } }),
      this.prisma.probationRecord.count({
        where: {
          status: { in: [ProbationStatus.ACTIVE, ProbationStatus.EXTENDED] },
          currentEndDate: { lte: in14Days },
        },
      }),
      this.prisma.probationReview.count({
        where: {
          status: ProbationReviewStatus.SCHEDULED,
          dueDate: { lt: now },
        },
      }),
    ]);

    return { active, extended, confirmed, dueSoon, overdueReviews };
  }

  async startProbation(
    employeeId: string,
    startDateStr?: string,
    customDurationMonths?: number,
  ) {
    const employee = await this.prisma.user.findUnique({
      where: { id: employeeId },
      include: { profile: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');

    const existing = await this.prisma.probationRecord.findFirst({
      where: {
        employeeId,
        status: { in: [ProbationStatus.ACTIVE, ProbationStatus.EXTENDED] },
      },
    });
    if (existing) {
      throw new ConflictError('Employee already has an active probation record');
    }

    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const legalEntityId = employee.legalEntityId ?? defaultEntity.id;

    const policies = await this.listPolicies(legalEntityId);
    const matchedPolicy =
      policies.find(
        (p) =>
          (!p.gradeId || p.gradeId === employee.gradeId) &&
          (!p.employmentType || p.employmentType === employee.profile?.employmentType) &&
          (!p.employeeCategoryId || p.employeeCategoryId === employee.employeeCategoryId) &&
          !p.isDefault,
      ) ?? policies.find((p) => p.isDefault) ?? policies[0];

    const durationMonths = customDurationMonths ?? matchedPolicy?.durationMonths ?? 3;
    const startDate = startDateStr
      ? new Date(startDateStr)
      : employee.profile?.joiningDate ?? new Date();
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + durationMonths);

    const scheduleDays = matchedPolicy?.reviewScheduleDays?.length
      ? matchedPolicy.reviewScheduleDays
      : [30, 60, 90];

    const record = await this.prisma.$transaction(async (tx) => {
      const created = await tx.probationRecord.create({
        data: {
          employeeId,
          legalEntityId,
          policyId: matchedPolicy?.id ?? null,
          startDate,
          originalEndDate: endDate,
          currentEndDate: endDate,
          status: ProbationStatus.ACTIVE,
          reviews: {
            create: [
              ...scheduleDays.map((d) => {
                const due = new Date(startDate);
                due.setDate(due.getDate() + d);
                return {
                  milestoneLabel: `Day ${d} Review`,
                  reviewType: ProbationReviewType.MILESTONE,
                  dueDate: due,
                  managerId: employee.managerId,
                };
              }),
              {
                milestoneLabel: 'Final Confirmation Review',
                reviewType: ProbationReviewType.FINAL,
                dueDate: endDate,
                managerId: employee.managerId,
              },
            ],
          },
        },
        include: { reviews: { orderBy: { dueDate: 'asc' } } },
      });

      await tx.userProfile.updateMany({
        where: { userId: employeeId },
        data: {
          employmentStatus: EmploymentStatus.PROBATION,
          probationEndDate: endDate,
        },
      });
      await tx.employeePayrollProfile.updateMany({
        where: { userId: employeeId },
        data: { isProbationary: true, probationEndDate: endDate },
      });

      return created;
    });

    return record;
  }

  async listRecords(status?: ProbationStatus) {
    const records = await this.prisma.probationRecord.findMany({
      where: status ? { status } : {},
      include: {
        policy: { select: { id: true, name: true, maxExtensions: true } },
        reviews: { orderBy: { dueDate: 'asc' } },
      },
      orderBy: [{ currentEndDate: 'asc' }, { createdAt: 'desc' }],
    });

    const empIds = Array.from(new Set(records.map((r) => r.employeeId)));
    const employees = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: {
        id: true,
        name: true,
        email: true,
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        manager: { select: { id: true, name: true } },
        profile: { select: { employeeCode: true } },
      },
    });
    const empMap = new Map(employees.map((e) => [e.id, e]));

    return records.map((r) => ({
      ...r,
      employee: empMap.get(r.employeeId) ?? null,
    }));
  }

  async listUpcomingReviews(daysAhead = 30) {
    const cutoff = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    const reviews = await this.prisma.probationReview.findMany({
      where: {
        dueDate: { lte: cutoff },
        status: { not: ProbationReviewStatus.COMPLETED },
      },
      include: { record: true },
      orderBy: { dueDate: 'asc' },
    });

    const empIds = Array.from(new Set(reviews.map((r) => r.record.employeeId)));
    const employees = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const empMap = new Map(employees.map((e) => [e.id, e]));

    return reviews.map((rev) => ({
      ...rev,
      employee: empMap.get(rev.record.employeeId) ?? null,
    }));
  }

  async submitManagerAssessment(
    reviewId: string,
    actorId: string,
    dto: {
      skills?: string;
      conduct?: string;
      goals?: string;
      summary: string;
      performanceRating: number;
      recommendation: ProbationRecommendation;
      extensionMonths?: number;
      performanceReviewId?: string;
    },
  ) {
    const review = await this.prisma.probationReview.findUnique({ where: { id: reviewId } });
    if (!review) throw new NotFoundError('Probation review not found');

    return this.prisma.probationReview.update({
      where: { id: reviewId },
      data: {
        managerId: actorId,
        managerAssessment: {
          skills: dto.skills ?? '',
          conduct: dto.conduct ?? '',
          goals: dto.goals ?? '',
          summary: dto.summary,
        } as Prisma.InputJsonValue,
        performanceRating: dto.performanceRating,
        recommendation: dto.recommendation,
        extensionMonths: dto.extensionMonths ?? null,
        performanceReviewId: dto.performanceReviewId ?? null,
        managerSubmittedAt: new Date(),
        status: ProbationReviewStatus.MANAGER_SUBMITTED,
      },
    });
  }

  async submitHrReview(
    reviewId: string,
    actorId: string,
    dto: {
      notes: string;
      recommendation: ProbationRecommendation;
      extensionMonths?: number;
    },
  ) {
    const review = await this.prisma.probationReview.findUnique({ where: { id: reviewId } });
    if (!review) throw new NotFoundError('Probation review not found');

    return this.prisma.probationReview.update({
      where: { id: reviewId },
      data: {
        hrReviewerId: actorId,
        hrAssessment: { notes: dto.notes } as Prisma.InputJsonValue,
        recommendation: dto.recommendation,
        extensionMonths: dto.extensionMonths ?? review.extensionMonths,
        hrReviewedAt: new Date(),
        status: ProbationReviewStatus.HR_REVIEWED,
      },
    });
  }

  async submitDecision(
    recordId: string,
    actorId: string,
    dto: {
      decision: ProbationRecommendation;
      notes?: string;
      extensionMonths?: number;
    },
    ipAddress?: string,
  ) {
    const record = await this.prisma.probationRecord.findUnique({
      where: { id: recordId },
      include: { policy: true },
    });
    if (!record) throw new NotFoundError('Probation record not found');
    if (
      record.status !== ProbationStatus.ACTIVE &&
      record.status !== ProbationStatus.EXTENDED
    ) {
      throw new BadRequestError('Probation record is already finalized');
    }

    if (dto.decision === ProbationRecommendation.EXTEND) {
      const maxExt = record.policy?.maxExtensions ?? 2;
      if (record.extensionsCount >= maxExt) {
        throw new BadRequestError(`Maximum probation extensions (${maxExt}) reached`);
      }
    }

    const emp = await this.prisma.user.findUnique({
      where: { id: record.employeeId },
      select: { id: true, name: true, departmentId: true, designationId: true, employeeCategoryId: true },
    });

    await this.prisma.probationRecord.update({
      where: { id: recordId },
      data: {
        finalDecision: dto.decision,
        decisionNotes: dto.notes ?? null,
      },
    });

    const instance = await this.approvals.start({
      processKey: 'PROBATION.DECISION',
      subjectType: 'ProbationRecord',
      subjectId: record.id,
      legalEntityId: record.legalEntityId,
      requesterId: actorId,
      ipAddress,
      context: {
        employeeId: record.employeeId,
        departmentId: emp?.departmentId,
        designationId: emp?.designationId,
        employeeCategoryId: emp?.employeeCategoryId,
        extensionMonths: dto.extensionMonths ?? 3,
        title: `Probation ${dto.decision} for ${emp?.name ?? record.employeeId}`,
        linkUrl: `/hr/lifecycle/probation`,
      },
    });

    return this.prisma.probationRecord.update({
      where: { id: record.id },
      data: { approvalInstanceId: instance.id },
    });
  }

  private async applyApprovedDecision(recordId: string): Promise<void> {
    const record = await this.prisma.probationRecord.findUnique({
      where: { id: recordId },
    });
    if (!record || !record.finalDecision) return;

    const emp = await this.prisma.user.findUnique({
      where: { id: record.employeeId },
      include: { department: true, designation: true, profile: true },
    });
    if (!emp) return;

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const eventNumber = await this.numbering.next('LIFECYCLE_EVENT');

    if (record.finalDecision === ProbationRecommendation.CONFIRM) {
      const ev = await this.prisma.lifecycleEvent.create({
        data: {
          eventNumber,
          employeeId: record.employeeId,
          legalEntityId: record.legalEntityId,
          eventType: LifecycleEventType.CONFIRMATION,
          effectiveDate: today,
          status: LifecycleEventStatus.APPROVED,
          proposedJson: { employmentStatus: EmploymentStatus.ACTIVE },
          reason: record.decisionNotes ?? 'Probation confirmed',
          source: 'PROBATION',
        },
      });
      await this.applier.applyEvent(ev.id, 'PROBATION_DECISION');

      await this.prisma.employeePayrollProfile.updateMany({
        where: { userId: record.employeeId },
        data: { isProbationary: false },
      });

      let generatedDocumentId: string | null = null;
      try {
        const doc = await this.templates.generateDocument({
          templateKey: 'PROBATION_CONFIRMATION',
          legalEntityId: record.legalEntityId,
          employeeId: record.employeeId,
          subjectType: 'ProbationRecord',
          subjectId: record.id,
          data: {
            employeeName: emp.name,
            employeeCode: emp.profile?.employeeCode ?? '',
            department: emp.department?.name ?? '',
            designation: emp.designation?.name ?? '',
            confirmationDate: today.toISOString().slice(0, 10),
          },
        });
        generatedDocumentId = doc.id;
        await this.esign.createSignatureRequest({
          documentId: doc.id,
          signatories: [{ userId: emp.id, roleLabel: 'Employee' }],
        });
      } catch (err) {
        this.logger.warn(`Confirmation letter skipped: ${(err as Error).message}`);
      }

      await this.prisma.$transaction([
        this.prisma.probationRecord.update({
          where: { id: record.id },
          data: {
            status: ProbationStatus.CONFIRMED,
            confirmedAt: today,
            decisionEventId: ev.id,
            generatedDocumentId,
          },
        }),
        this.prisma.probationReview.updateMany({
          where: { recordId: record.id, status: { not: ProbationReviewStatus.COMPLETED } },
          data: { status: ProbationReviewStatus.COMPLETED },
        }),
      ]);
    } else if (record.finalDecision === ProbationRecommendation.EXTEND) {
      const newEnd = new Date(record.currentEndDate);
      newEnd.setMonth(newEnd.getMonth() + 3);

      const ev = await this.prisma.lifecycleEvent.create({
        data: {
          eventNumber,
          employeeId: record.employeeId,
          legalEntityId: record.legalEntityId,
          eventType: LifecycleEventType.PROBATION_EXTENSION,
          effectiveDate: today,
          status: LifecycleEventStatus.APPROVED,
          proposedJson: { probationEndDate: newEnd.toISOString().slice(0, 10) },
          reason: record.decisionNotes ?? 'Probation extended',
          source: 'PROBATION',
        },
      });
      await this.applier.applyEvent(ev.id, 'PROBATION_DECISION');

      await this.prisma.$transaction([
        this.prisma.probationRecord.update({
          where: { id: record.id },
          data: {
            status: ProbationStatus.EXTENDED,
            currentEndDate: newEnd,
            extensionsCount: { increment: 1 },
            decisionEventId: ev.id,
          },
        }),
        this.prisma.probationReview.create({
          data: {
            recordId: record.id,
            milestoneLabel: `Extended Final Review`,
            reviewType: ProbationReviewType.FINAL,
            dueDate: newEnd,
            managerId: emp.managerId,
          },
        }),
        this.prisma.userProfile.updateMany({
          where: { userId: record.employeeId },
          data: { probationEndDate: newEnd },
        }),
        this.prisma.employeePayrollProfile.updateMany({
          where: { userId: record.employeeId },
          data: { probationEndDate: newEnd },
        }),
      ]);
    } else {
      await this.prisma.probationRecord.update({
        where: { id: record.id },
        data: { status: ProbationStatus.NOT_CONFIRMED },
      });
    }
  }

  async sendDueReviewReminders(): Promise<{ reminded: number }> {
    const in3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const due = await this.prisma.probationReview.findMany({
      where: {
        status: ProbationReviewStatus.SCHEDULED,
        dueDate: { lte: in3Days },
      },
      include: { record: true },
    });

    for (const rev of due) {
      if (rev.managerId) {
        await this.notifications.notify({
          userIds: [rev.managerId],
          type: 'PROBATION_REVIEW_DUE',
          title: `Probation review due: ${rev.milestoneLabel}`,
          body: `A probation review is due on ${rev.dueDate.toISOString().slice(0, 10)}.`,
          linkUrl: '/hr/lifecycle/probation',
          entityType: 'ProbationReview',
          entityId: rev.id,
        });
      }
    }
    return { reminded: due.length };
  }
}
