import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  AssignmentType,
  EntitySettlementMode,
  LifecycleEventStatus,
  LifecycleEventType,
  Prisma,
  ServiceContinuityMode,
} from '@prisma/client';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { ScheduledActionService } from '../platform/scheduler/scheduled-action.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { LegalEntitiesService } from './legal-entities.service';
import { LifecycleApplierService, ProposedEmploymentFields } from './lifecycle-applier.service';

@Injectable()
export class LifecycleService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly scheduledActions: ScheduledActionService,
    private readonly applier: LifecycleApplierService,
    private readonly legalEntities: LegalEntitiesService,
  ) {}

  onModuleInit(): void {
    const processKeys = ['LIFECYCLE.EVENT', 'LIFECYCLE.ENTITY_TRANSFER', 'LIFECYCLE.PROMOTION'];
    for (const key of processKeys) {
      this.approvals.registerHandler(key, {
        onApproved: async (instance) => {
          const ev = await this.prisma.lifecycleEvent.findUnique({
            where: { id: instance.subjectId },
          });
          if (!ev) return;
          const today = new Date();
          today.setHours(23, 59, 59, 999);

          if (ev.effectiveDate <= today) {
            await this.prisma.lifecycleEvent.update({
              where: { id: ev.id },
              data: { status: LifecycleEventStatus.APPROVED },
            });
            await this.applier.applyEvent(ev.id, 'APPROVAL_ENGINE');
          } else {
            await this.prisma.lifecycleEvent.update({
              where: { id: ev.id },
              data: { status: LifecycleEventStatus.SCHEDULED },
            });
            await this.scheduledActions.schedule({
              actionType: 'APPLY_LIFECYCLE_EVENT',
              runAt: ev.effectiveDate,
              payload: { eventId: ev.id },
              subjectType: 'LifecycleEvent',
              subjectId: ev.id,
              idempotencyKey: `lifecycle-apply:${ev.id}`,
            });
          }
        },
        onRejected: async (instance) => {
          await this.prisma.lifecycleEvent.updateMany({
            where: { id: instance.subjectId },
            data: { status: LifecycleEventStatus.REJECTED },
          });
        },
        onReturned: async (instance) => {
          await this.prisma.lifecycleEvent.updateMany({
            where: { id: instance.subjectId },
            data: { status: LifecycleEventStatus.DRAFT },
          });
        },
        onWithdrawn: async (instance) => {
          await this.prisma.lifecycleEvent.updateMany({
            where: { id: instance.subjectId },
            data: { status: LifecycleEventStatus.CANCELLED },
          });
        },
      });
    }
  }

  async getEmployeeRecords(employeeId: string, asOf?: Date) {
    return this.prisma.employmentRecord.findMany({
      where: {
        employeeId,
        supersededAt: null,
        ...(asOf
          ? {
              validFrom: { lte: asOf },
              OR: [{ validTo: null }, { validTo: { gt: asOf } }],
            }
          : {}),
      },
      include: {
        legalEntity: { select: { id: true, code: true, legalName: true } },
      },
      orderBy: [{ validFrom: 'desc' }, { recordedAt: 'desc' }],
    });
  }

  async getEmployeeTimeline(employeeId: string) {
    const [records, events] = await Promise.all([
      this.getEmployeeRecords(employeeId),
      this.prisma.lifecycleEvent.findMany({
        where: { employeeId },
        include: {
          legalEntity: { select: { id: true, code: true, legalName: true } },
        },
        orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    return { records, events };
  }

  async listEvents(filters: {
    employeeId?: string;
    legalEntityId?: string;
    eventType?: LifecycleEventType;
    status?: LifecycleEventStatus;
    futureOnly?: boolean;
  }) {
    const now = new Date();
    return this.prisma.lifecycleEvent.findMany({
      where: {
        ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
        ...(filters.legalEntityId ? { legalEntityId: filters.legalEntityId } : {}),
        ...(filters.eventType ? { eventType: filters.eventType } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.futureOnly ? { effectiveDate: { gt: now } } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { employeeCode: true } },
          },
        },
        legalEntity: { select: { id: true, code: true, legalName: true } },
      },
      orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
  }

  async createEvent(
    actorId: string,
    dto: {
      employeeId: string;
      eventType: LifecycleEventType;
      effectiveDate: string;
      endDate?: string;
      proposed: ProposedEmploymentFields;
      reason?: string;
      justification?: string;
      attachmentIds?: string[];
      salaryStructureId?: string;
      serviceContinuity?: ServiceContinuityMode;
      settlementMode?: EntitySettlementMode;
      source?: string;
    },
  ) {
    const employee = await this.prisma.user.findUnique({
      where: { id: dto.employeeId },
      include: { profile: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');

    const currentRecord = await this.prisma.employmentRecord.findFirst({
      where: {
        employeeId: dto.employeeId,
        assignmentType: AssignmentType.PRIMARY,
        validTo: null,
        supersededAt: null,
      },
    });

    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const legalEntityId =
      dto.proposed.legalEntityId ??
      currentRecord?.legalEntityId ??
      employee.legalEntityId ??
      defaultEntity.id;

    const previousSnapshot = {
      legalEntityId: currentRecord?.legalEntityId ?? employee.legalEntityId ?? defaultEntity.id,
      departmentId: currentRecord?.departmentId ?? employee.departmentId,
      designationId: currentRecord?.designationId ?? employee.designationId,
      gradeId: currentRecord?.gradeId ?? employee.gradeId,
      managerId: currentRecord?.managerId ?? employee.managerId,
      branchId: currentRecord?.branchId ?? employee.branchId,
      employmentType: currentRecord?.employmentType ?? employee.profile?.employmentType,
      employeeCategoryId: currentRecord?.employeeCategoryId ?? employee.employeeCategoryId,
      employmentStatus: currentRecord?.employmentStatus ?? employee.profile?.employmentStatus,
    };

    const eventNumber = await this.numbering.next('LIFECYCLE_EVENT');

    return this.prisma.lifecycleEvent.create({
      data: {
        eventNumber,
        employeeId: dto.employeeId,
        legalEntityId,
        eventType: dto.eventType,
        effectiveDate: new Date(dto.effectiveDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        status: LifecycleEventStatus.DRAFT,
        previousJson: previousSnapshot as Prisma.InputJsonValue,
        proposedJson: dto.proposed as Prisma.InputJsonValue,
        reason: dto.reason ?? null,
        justification: dto.justification ?? null,
        attachmentIds: dto.attachmentIds ?? [],
        salaryStructureId: dto.salaryStructureId ?? null,
        serviceContinuity: dto.serviceContinuity ?? null,
        settlementMode: dto.settlementMode ?? null,
        source: dto.source ?? 'UI',
        createdById: actorId,
      },
    });
  }

  async submitEvent(eventId: string, actorId: string, ipAddress?: string) {
    const ev = await this.prisma.lifecycleEvent.findUnique({
      where: { id: eventId },
      include: { employee: true },
    });
    if (!ev) throw new NotFoundError('Lifecycle event not found');
    if (ev.status !== LifecycleEventStatus.DRAFT) {
      throw new BadRequestError('Only DRAFT events can be submitted for approval');
    }

    const processKey =
      ev.eventType === LifecycleEventType.ENTITY_TRANSFER
        ? 'LIFECYCLE.ENTITY_TRANSFER'
        : ev.eventType === LifecycleEventType.PROMOTION
          ? 'LIFECYCLE.PROMOTION'
          : 'LIFECYCLE.EVENT';

    const proposed = (ev.proposedJson ?? {}) as ProposedEmploymentFields;

    await this.prisma.lifecycleEvent.update({
      where: { id: ev.id },
      data: { status: LifecycleEventStatus.PENDING_APPROVAL },
    });

    const instance = await this.approvals.start({
      processKey,
      subjectType: 'LifecycleEvent',
      subjectId: ev.id,
      legalEntityId: ev.legalEntityId,
      requesterId: actorId,
      ipAddress,
      context: {
        employeeId: ev.employeeId,
        departmentId: ev.employee.departmentId,
        targetDepartmentId: proposed.departmentId ?? ev.employee.departmentId,
        designationId: ev.employee.designationId,
        employeeCategoryId: ev.employee.employeeCategoryId,
        eventType: ev.eventType,
        title: `${ev.eventType} for ${ev.employee.name} (${ev.eventNumber})`,
        linkUrl: `/users/${ev.employeeId}`,
      },
    });

    return this.prisma.lifecycleEvent.update({
      where: { id: ev.id },
      data: { approvalInstanceId: instance.id },
    });
  }

  async cancelEvent(eventId: string, actorId: string) {
    const ev = await this.prisma.lifecycleEvent.findUnique({ where: { id: eventId } });
    if (!ev) throw new NotFoundError('Lifecycle event not found');
    if (ev.status === LifecycleEventStatus.APPLIED) {
      throw new BadRequestError('Applied events cannot be cancelled; create a CORRECTION event instead');
    }

    await this.scheduledActions.cancelBySubject('LifecycleEvent', ev.id);

    if (ev.approvalInstanceId && ev.status === LifecycleEventStatus.PENDING_APPROVAL) {
      await this.approvals
        .withdraw({
          instanceId: ev.approvalInstanceId,
          actorId,
          comment: 'Lifecycle event cancelled',
        })
        .catch(() => undefined);
    }

    return this.prisma.lifecycleEvent.update({
      where: { id: ev.id },
      data: { status: LifecycleEventStatus.CANCELLED },
    });
  }
}
