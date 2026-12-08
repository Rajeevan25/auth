import { Injectable } from '@nestjs/common';
import {
  EntitySettlementMode,
  LifecycleEventType,
  SalaryRevisionReason,
  SalaryStructureStatus,
  ServiceContinuityMode,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { LifecycleService } from './lifecycle.service';

@Injectable()
export class PromotionsTransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecycle: LifecycleService,
  ) {}

  async listSalaryGrades() {
    return this.prisma.salaryGrade.findMany({
      where: { isActive: true },
      orderBy: [{ rank: 'asc' }, { name: 'asc' }],
    });
  }

  async createPromotionRequest(
    actorId: string,
    dto: {
      employeeId: string;
      eventType?: 'PROMOTION' | 'GRADE_CHANGE' | 'DESIGNATION_CHANGE';
      effectiveDate: string;
      proposedDesignationId?: string;
      proposedGradeId?: string;
      proposedManagerId?: string;
      proposedDepartmentId?: string;
      proposedBasicSalary?: number;
      proposedGrossSalary?: number;
      currency?: string;
      reason: string;
      justification?: string;
      submitImmediately?: boolean;
    },
    ipAddress?: string,
  ) {
    const employee = await this.prisma.user.findUnique({
      where: { id: dto.employeeId },
      include: { grade: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');

    if (dto.proposedGradeId && employee.grade) {
      const targetGrade = await this.prisma.salaryGrade.findUnique({
        where: { id: dto.proposedGradeId },
      });
      if (!targetGrade) throw new NotFoundError('Proposed salary grade not found');
      if (targetGrade.rank < employee.grade.rank && dto.eventType === 'PROMOTION') {
        throw new BadRequestError(
          `Promotion target grade "${targetGrade.name}" (rank ${targetGrade.rank}) cannot be lower than current grade "${employee.grade.name}" (rank ${employee.grade.rank})`,
        );
      }
    }

    let salaryStructureId: string | undefined;
    if (dto.proposedBasicSalary !== undefined && dto.proposedGrossSalary !== undefined) {
      const structure = await this.prisma.employeeSalaryStructure.create({
        data: {
          userId: dto.employeeId,
          gradeId: dto.proposedGradeId ?? employee.gradeId,
          effectiveFrom: new Date(dto.effectiveDate),
          status: SalaryStructureStatus.DRAFT,
          basicSalary: dto.proposedBasicSalary,
          grossSalary: dto.proposedGrossSalary,
          currency: dto.currency ?? 'LKR',
          revisionReason: SalaryRevisionReason.PROMOTION,
          notes: dto.reason,
          createdById: actorId,
        },
      });
      salaryStructureId = structure.id;
    }

    const event = await this.lifecycle.createEvent(actorId, {
      employeeId: dto.employeeId,
      eventType: (dto.eventType ?? 'PROMOTION') as LifecycleEventType,
      effectiveDate: dto.effectiveDate,
      proposed: {
        ...(dto.proposedDesignationId ? { designationId: dto.proposedDesignationId } : {}),
        ...(dto.proposedGradeId ? { gradeId: dto.proposedGradeId } : {}),
        ...(dto.proposedManagerId ? { managerId: dto.proposedManagerId } : {}),
        ...(dto.proposedDepartmentId ? { departmentId: dto.proposedDepartmentId } : {}),
      },
      reason: dto.reason,
      justification: dto.justification,
      salaryStructureId,
      source: 'PROMOTION_REQUEST',
    });

    if (dto.submitImmediately) {
      return this.lifecycle.submitEvent(event.id, actorId, ipAddress);
    }
    return event;
  }

  async createTransferRequest(
    actorId: string,
    dto: {
      employeeId: string;
      eventType:
        | 'DEPARTMENT_TRANSFER'
        | 'BRANCH_TRANSFER'
        | 'MANAGER_CHANGE'
        | 'ENTITY_TRANSFER'
        | 'TEMPORARY_ASSIGNMENT_START'
        | 'SECONDMENT_START';
      effectiveDate: string;
      endDate?: string;
      proposedLegalEntityId?: string;
      proposedDepartmentId?: string;
      proposedBranchId?: string;
      proposedManagerId?: string;
      serviceContinuity?: ServiceContinuityMode;
      settlementMode?: EntitySettlementMode;
      reason: string;
      justification?: string;
      submitImmediately?: boolean;
    },
    ipAddress?: string,
  ) {
    if (
      (dto.eventType === 'TEMPORARY_ASSIGNMENT_START' ||
        dto.eventType === 'SECONDMENT_START') &&
      !dto.endDate
    ) {
      throw new BadRequestError('End date is required for temporary assignments and secondments');
    }

    const event = await this.lifecycle.createEvent(actorId, {
      employeeId: dto.employeeId,
      eventType: dto.eventType as LifecycleEventType,
      effectiveDate: dto.effectiveDate,
      endDate: dto.endDate,
      proposed: {
        ...(dto.proposedLegalEntityId ? { legalEntityId: dto.proposedLegalEntityId } : {}),
        ...(dto.proposedDepartmentId ? { departmentId: dto.proposedDepartmentId } : {}),
        ...(dto.proposedBranchId ? { branchId: dto.proposedBranchId } : {}),
        ...(dto.proposedManagerId ? { managerId: dto.proposedManagerId } : {}),
      },
      reason: dto.reason,
      justification: dto.justification,
      serviceContinuity: dto.serviceContinuity,
      settlementMode: dto.settlementMode,
      source: 'TRANSFER_REQUEST',
    });

    if (dto.submitImmediately) {
      return this.lifecycle.submitEvent(event.id, actorId, ipAddress);
    }
    return event;
  }
}
