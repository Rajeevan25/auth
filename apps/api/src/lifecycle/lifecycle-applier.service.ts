import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import {
  AssignmentType,
  EmploymentStatus,
  EmploymentType,
  LifecycleEventStatus,
  LifecycleEventType,
  Prisma,
  SalaryStructureStatus,
} from '@prisma/client';
import { ESignService } from '../platform/esign/esign.service';
import { ScheduledActionService } from '../platform/scheduler/scheduled-action.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';

export interface ProposedEmploymentFields {
  legalEntityId?: string;
  departmentId?: string | null;
  designationId?: string | null;
  gradeId?: string | null;
  managerId?: string | null;
  branchId?: string | null;
  costCenterId?: string | null;
  employmentType?: EmploymentType;
  employeeCategoryId?: string | null;
  employmentStatus?: EmploymentStatus;
  contractEndDate?: string | null;
  workScheduleId?: string | null;
  shiftConfigId?: string | null;
}

@Injectable()
export class LifecycleApplierService implements OnModuleInit {
  private readonly logger = new Logger(LifecycleApplierService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: SchedulerService,
    private readonly scheduledActions: ScheduledActionService,
    @Optional() private readonly templates?: TemplatesService,
    @Optional() private readonly esign?: ESignService,
  ) {}

  onModuleInit(): void {
    this.scheduledActions.registerHandler('APPLY_LIFECYCLE_EVENT', async (payload) => {
      const eventId = payload.eventId as string;
      if (eventId) {
        await this.applyEvent(eventId, 'SYSTEM_SCHEDULER');
      }
    });

    this.scheduler.registerJob({
      name: 'lifecycle.apply-effective-events',
      intervalMs: 60 * 60 * 1000,
      handler: () => this.applyDueEvents().then(() => undefined),
    });

    this.scheduler.registerJob({
      name: 'lifecycle.projection-consistency',
      intervalMs: 24 * 60 * 60 * 1000,
      handler: () => this.checkProjectionConsistency().then(() => undefined),
    });
  }

  async applyEvent(eventId: string, actorId = 'SYSTEM') {
    const event = await this.prisma.lifecycleEvent.findUnique({
      where: { id: eventId },
      include: { employee: { include: { profile: true } } },
    });
    if (!event) throw new NotFoundError('Lifecycle event not found');

    // Idempotent: already applied
    if (event.status === LifecycleEventStatus.APPLIED) {
      return event;
    }

    if (
      event.status !== LifecycleEventStatus.APPROVED &&
      event.status !== LifecycleEventStatus.SCHEDULED &&
      event.status !== LifecycleEventStatus.FAILED
    ) {
      throw new BadRequestError(`Lifecycle event in status ${event.status} cannot be applied`);
    }

    const proposed = (event.proposedJson ?? {}) as ProposedEmploymentFields;

    try {
      const applied = await this.prisma.$transaction(async (tx) => {
        const isTemporary =
          event.eventType === LifecycleEventType.TEMPORARY_ASSIGNMENT_START ||
          event.eventType === LifecycleEventType.SECONDMENT_START;

        const openPrimary = await tx.employmentRecord.findFirst({
          where: {
            employeeId: event.employeeId,
            assignmentType: AssignmentType.PRIMARY,
            validTo: null,
            supersededAt: null,
          },
          orderBy: { validFrom: 'desc' },
        });

        const defaultEntity =
          proposed.legalEntityId ??
          event.legalEntityId ??
          openPrimary?.legalEntityId ??
          event.employee.legalEntityId ??
          (await tx.legalEntity.findFirst({ where: { isDefault: true } }))?.id;

        if (!defaultEntity) {
          throw new BadRequestError('No legal entity resolved for employment record');
        }

        if (isTemporary) {
          const assignmentType =
            event.eventType === LifecycleEventType.SECONDMENT_START
              ? AssignmentType.SECONDMENT
              : AssignmentType.TEMPORARY;

          await tx.employmentRecord.create({
            data: {
              employeeId: event.employeeId,
              legalEntityId: defaultEntity,
              departmentId:
                proposed.departmentId !== undefined
                  ? proposed.departmentId
                  : openPrimary?.departmentId ?? event.employee.departmentId,
              designationId:
                proposed.designationId !== undefined
                  ? proposed.designationId
                  : openPrimary?.designationId ?? event.employee.designationId,
              gradeId:
                proposed.gradeId !== undefined
                  ? proposed.gradeId
                  : openPrimary?.gradeId ?? event.employee.gradeId,
              managerId:
                proposed.managerId !== undefined
                  ? proposed.managerId
                  : openPrimary?.managerId ?? event.employee.managerId,
              branchId:
                proposed.branchId !== undefined
                  ? proposed.branchId
                  : openPrimary?.branchId ?? event.employee.branchId,
              employmentType:
                proposed.employmentType ??
                openPrimary?.employmentType ??
                event.employee.profile?.employmentType ??
                EmploymentType.FULL_TIME,
              employeeCategoryId:
                proposed.employeeCategoryId !== undefined
                  ? proposed.employeeCategoryId
                  : openPrimary?.employeeCategoryId ?? event.employee.employeeCategoryId,
              employmentStatus:
                proposed.employmentStatus ??
                openPrimary?.employmentStatus ??
                event.employee.profile?.employmentStatus ??
                EmploymentStatus.ACTIVE,
              assignmentType,
              validFrom: event.effectiveDate,
              validTo: event.endDate ?? null,
              sourceEventId: event.id,
            },
          });
        } else {
          // Close existing open PRIMARY record (or handle retroactive overlap by superseding)
          if (openPrimary) {
            if (openPrimary.validFrom < event.effectiveDate) {
              await tx.employmentRecord.update({
                where: { id: openPrimary.id },
                data: { validTo: event.effectiveDate },
              });
            } else {
              // Same-day or retroactive replacement: supersede the overlapping record
              await tx.employmentRecord.update({
                where: { id: openPrimary.id },
                data: {
                  supersededAt: new Date(),
                  supersededById: event.id,
                },
              });
            }
          }

          const nextStatus =
            event.eventType === LifecycleEventType.SEPARATION
              ? proposed.employmentStatus ?? EmploymentStatus.RESIGNED
              : event.eventType === LifecycleEventType.CONFIRMATION
                ? EmploymentStatus.ACTIVE
                : proposed.employmentStatus ??
                  openPrimary?.employmentStatus ??
                  event.employee.profile?.employmentStatus ??
                  EmploymentStatus.ACTIVE;

          const newRecord = await tx.employmentRecord.create({
            data: {
              employeeId: event.employeeId,
              legalEntityId: defaultEntity,
              departmentId:
                proposed.departmentId !== undefined
                  ? proposed.departmentId
                  : openPrimary?.departmentId ?? event.employee.departmentId,
              designationId:
                proposed.designationId !== undefined
                  ? proposed.designationId
                  : openPrimary?.designationId ?? event.employee.designationId,
              gradeId:
                proposed.gradeId !== undefined
                  ? proposed.gradeId
                  : openPrimary?.gradeId ?? event.employee.gradeId,
              managerId:
                proposed.managerId !== undefined
                  ? proposed.managerId
                  : openPrimary?.managerId ?? event.employee.managerId,
              branchId:
                proposed.branchId !== undefined
                  ? proposed.branchId
                  : openPrimary?.branchId ?? event.employee.branchId,
              costCenterId:
                proposed.costCenterId !== undefined
                  ? proposed.costCenterId
                  : openPrimary?.costCenterId ?? null,
              employmentType:
                proposed.employmentType ??
                openPrimary?.employmentType ??
                event.employee.profile?.employmentType ??
                EmploymentType.FULL_TIME,
              employeeCategoryId:
                proposed.employeeCategoryId !== undefined
                  ? proposed.employeeCategoryId
                  : openPrimary?.employeeCategoryId ?? event.employee.employeeCategoryId,
              employmentStatus: nextStatus,
              assignmentType: AssignmentType.PRIMARY,
              contractEndDate: proposed.contractEndDate
                ? new Date(proposed.contractEndDate)
                : openPrimary?.contractEndDate ?? null,
              workScheduleId:
                proposed.workScheduleId !== undefined
                  ? proposed.workScheduleId
                  : openPrimary?.workScheduleId ?? null,
              shiftConfigId:
                proposed.shiftConfigId !== undefined
                  ? proposed.shiftConfigId
                  : openPrimary?.shiftConfigId ?? event.employee.shiftConfigId,
              validFrom: event.effectiveDate,
              validTo:
                event.eventType === LifecycleEventType.SEPARATION ? event.effectiveDate : null,
              sourceEventId: event.id,
            },
          });

          // Maintain User & UserProfile projection
          await tx.user.update({
            where: { id: event.employeeId },
            data: {
              legalEntityId: newRecord.legalEntityId,
              departmentId: newRecord.departmentId,
              designationId: newRecord.designationId,
              gradeId: newRecord.gradeId,
              managerId: newRecord.managerId,
              branchId: newRecord.branchId,
              employeeCategoryId: newRecord.employeeCategoryId,
              shiftConfigId: newRecord.shiftConfigId,
              ...(event.eventType === LifecycleEventType.SEPARATION
                ? { isActive: false }
                : {}),
            },
          });

          if (event.employee.profile) {
            await tx.userProfile.update({
              where: { userId: event.employeeId },
              data: {
                employmentType: newRecord.employmentType,
                employmentStatus: newRecord.employmentStatus,
                ...(event.eventType === LifecycleEventType.CONFIRMATION
                  ? { confirmationDate: event.effectiveDate }
                  : {}),
                ...(event.eventType === LifecycleEventType.SEPARATION
                  ? { exitDate: event.effectiveDate, exitReason: event.reason ?? undefined }
                  : {}),
              },
            });
          }
        }

        if (event.salaryStructureId) {
          await tx.employeeSalaryStructure.update({
            where: { id: event.salaryStructureId },
            data: {
              status: SalaryStructureStatus.ACTIVE,
              effectiveFrom: event.effectiveDate,
              approvedAt: new Date(),
              approvedById: actorId === 'SYSTEM_SCHEDULER' ? null : actorId,
            },
          });
        }

        const updatedEvent = await tx.lifecycleEvent.update({
          where: { id: event.id },
          data: {
            status: LifecycleEventStatus.APPLIED,
            appliedAt: new Date(),
            appliedById: actorId,
            failureReason: null,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: actorId === 'SYSTEM_SCHEDULER' ? null : actorId,
            action: `LIFECYCLE_${event.eventType}_APPLIED`,
            entityType: 'LifecycleEvent',
            entityId: event.id,
            beforeJson: (event.previousJson ?? {}) as Prisma.InputJsonValue,
            afterJson: (event.proposedJson ?? {}) as Prisma.InputJsonValue,
          },
        });

        return updatedEvent;
      });

      await this.tryGenerateLifecycleLetter(applied);

      return applied;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to apply LifecycleEvent ${event.id}: ${msg}`);
      await this.prisma.lifecycleEvent.update({
        where: { id: event.id },
        data: {
          status: LifecycleEventStatus.FAILED,
          failureReason: msg.slice(0, 2000),
        },
      });
      throw err;
    }
  }

  async applyDueEvents(now = new Date()): Promise<{ applied: number; failed: number }> {
    const due = await this.prisma.lifecycleEvent.findMany({
      where: {
        status: { in: [LifecycleEventStatus.APPROVED, LifecycleEventStatus.SCHEDULED] },
        effectiveDate: { lte: now },
      },
      orderBy: [{ effectiveDate: 'asc' }, { createdAt: 'asc' }],
      take: 200,
    });

    let applied = 0;
    let failed = 0;
    for (const ev of due) {
      try {
        await this.applyEvent(ev.id, 'SYSTEM_SCHEDULER');
        applied += 1;
      } catch {
        failed += 1;
      }
    }
    return { applied, failed };
  }

  async checkProjectionConsistency(): Promise<{ checked: number; drifted: number }> {
    const records = await this.prisma.employmentRecord.findMany({
      where: {
        assignmentType: AssignmentType.PRIMARY,
        validTo: null,
        supersededAt: null,
      },
      include: {
        employee: {
          select: {
            id: true,
            legalEntityId: true,
            departmentId: true,
            designationId: true,
            gradeId: true,
            managerId: true,
          },
        },
      },
    });

    let drifted = 0;
    for (const rec of records) {
      const u = rec.employee;
      const mismatch =
        u.legalEntityId !== rec.legalEntityId ||
        u.departmentId !== rec.departmentId ||
        u.designationId !== rec.designationId ||
        u.gradeId !== rec.gradeId ||
        u.managerId !== rec.managerId;

      if (mismatch) {
        drifted += 1;
        await this.prisma.systemLog.create({
          data: {
            level: 'WARN',
            source: 'JOB',
            message: `Projection drift detected for employee ${u.id}`,
            stackOrMetaJson: {
              user: u,
              recordId: rec.id,
            },
          },
        });
      }
    }

    return { checked: records.length, drifted };
  }

  private async tryGenerateLifecycleLetter(event: {
    id: string;
    eventNumber: string;
    employeeId: string;
    legalEntityId: string | null;
    eventType: LifecycleEventType;
    effectiveDate: Date;
    reason: string | null;
    generatedDocumentIds: string[];
  }): Promise<void> {
    if (!this.templates || event.generatedDocumentIds.length > 0) return;

    const templateKeyMap: Partial<Record<LifecycleEventType, string>> = {
      PROMOTION: 'PROMOTION_LETTER',
      GRADE_CHANGE: 'SALARY_REVISION_LETTER',
      DESIGNATION_CHANGE: 'DESIGNATION_CHANGE_LETTER',
      DEPARTMENT_TRANSFER: 'TRANSFER_LETTER',
      BRANCH_TRANSFER: 'TRANSFER_LETTER',
      ENTITY_TRANSFER: 'ENTITY_TRANSFER_LETTER',
      TEMPORARY_ASSIGNMENT_START: 'TEMPORARY_ASSIGNMENT_LETTER',
    };

    const templateKey = templateKeyMap[event.eventType];
    if (!templateKey) return;

    try {
      const emp = await this.prisma.user.findUnique({
        where: { id: event.employeeId },
        include: {
          department: true,
          designation: true,
          grade: true,
          legalEntity: true,
          profile: true,
        },
      });
      if (!emp) return;

      const doc = await this.templates.generateDocument({
        templateKey,
        legalEntityId: event.legalEntityId,
        employeeId: emp.id,
        subjectType: 'LifecycleEvent',
        subjectId: event.id,
        data: {
          eventNumber: event.eventNumber,
          employeeName: emp.name,
          employeeCode: emp.profile?.employeeCode ?? '',
          legalEntity: emp.legalEntity?.legalName ?? '',
          department: emp.department?.name ?? '',
          designation: emp.designation?.name ?? '',
          grade: emp.grade?.name ?? '',
          effectiveDate: event.effectiveDate.toISOString().slice(0, 10),
          reason: event.reason ?? '',
        },
      });

      await this.prisma.lifecycleEvent.update({
        where: { id: event.id },
        data: { generatedDocumentIds: [doc.id] },
      });

      if (this.esign) {
        await this.esign.createSignatureRequest({
          documentId: doc.id,
          signatories: [{ userId: emp.id, roleLabel: 'Employee' }],
        });
      }
    } catch (err) {
      this.logger.debug(
        `Auto-letter skipped for ${event.eventType}: ${(err as Error).message}`,
      );
    }
  }
}
