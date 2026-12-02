import { Injectable } from '@nestjs/common';
import { SalaryComponentCategory, SalaryStructureStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import {
  CreateSalaryStructureDto,
  UpsertEmployeePayrollProfileDto,
} from './dto/payroll.dto';
import { encryptSensitiveValue, maskAccountNumber } from './payroll-crypto.utils';

@Injectable()
export class SalaryStructureService {
  constructor(private readonly prisma: PrismaService) {}

  async getPayrollProfile(userId: string) {
    const profile = await this.prisma.employeePayrollProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        bankName: true,
        bankBranch: true,
        accountHolderName: true,
        accountNumberMasked: true,
        routingOrSwiftCode: true,
        taxIdentificationNumber: true,
        statutoryNumber: true,
        taxStatus: true,
        paymentMethod: true,
        payFrequency: true,
        isProbationary: true,
        probationEndDate: true,
        updatedAt: true,
      },
    });
    return profile;
  }

  async upsertPayrollProfile(userId: string, dto: UpsertEmployeePayrollProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new AppError('Employee not found', 404);
    }

    const accountData = dto.accountNumber
      ? {
          accountNumberEncrypted: encryptSensitiveValue(dto.accountNumber),
          accountNumberMasked: maskAccountNumber(dto.accountNumber),
        }
      : {};

    const payload = {
      bankName: dto.bankName,
      bankBranch: dto.bankBranch,
      accountHolderName: dto.accountHolderName,
      routingOrSwiftCode: dto.routingOrSwiftCode,
      taxIdentificationNumber: dto.taxIdentificationNumber,
      statutoryNumber: dto.statutoryNumber,
      taxStatus: dto.taxStatus,
      paymentMethod: dto.paymentMethod,
      payFrequency: dto.payFrequency,
      isProbationary: dto.isProbationary,
      probationEndDate: dto.probationEndDate
        ? new Date(`${dto.probationEndDate}T00:00:00.000Z`)
        : dto.probationEndDate === null
          ? null
          : undefined,
      ...accountData,
    };

    const saved = await this.prisma.employeePayrollProfile.upsert({
      where: { userId },
      create: { userId, ...payload },
      update: payload,
      select: {
        id: true,
        userId: true,
        bankName: true,
        bankBranch: true,
        accountHolderName: true,
        accountNumberMasked: true,
        routingOrSwiftCode: true,
        taxIdentificationNumber: true,
        statutoryNumber: true,
        taxStatus: true,
        paymentMethod: true,
        payFrequency: true,
        isProbationary: true,
        probationEndDate: true,
        updatedAt: true,
      },
    });

    return saved;
  }

  async listEmployeeSalaries(filters?: { departmentId?: string; status?: SalaryStructureStatus }) {
    return this.prisma.employeeSalaryStructure.findMany({
      where: {
        status: filters?.status ?? SalaryStructureStatus.ACTIVE,
        user: filters?.departmentId ? { departmentId: filters.departmentId } : undefined,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            department: { select: { id: true, name: true } },
            designation: { select: { id: true, name: true, code: true } },
            profile: { select: { employeeCode: true, employmentType: true } },
          },
        },
        grade: { select: { id: true, code: true, name: true } },
        band: { select: { id: true, name: true, minAmount: true, maxAmount: true } },
        items: { include: { component: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async getEmployeeSalaryHistory(userId: string) {
    return this.prisma.employeeSalaryStructure.findMany({
      where: { userId },
      include: {
        grade: { select: { id: true, code: true, name: true } },
        band: { select: { id: true, name: true, minAmount: true, maxAmount: true } },
        items: {
          include: { component: true },
          orderBy: { component: { displayOrder: 'asc' } },
        },
        createdBy: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getMyActiveSalary(userId: string) {
    return this.prisma.employeeSalaryStructure.findFirst({
      where: { userId, status: SalaryStructureStatus.ACTIVE },
      include: {
        grade: { select: { id: true, code: true, name: true } },
        band: { select: { id: true, name: true } },
        items: {
          include: { component: true },
          orderBy: { component: { displayOrder: 'asc' } },
        },
      },
    });
  }

  async createSalaryStructure(actorId: string, dto: CreateSalaryStructureDto) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) {
      throw new AppError('Employee not found', 404);
    }

    if (dto.bandId) {
      const band = await this.prisma.salaryBand.findUnique({ where: { id: dto.bandId } });
      if (!band) {
        throw new AppError('Salary band not found', 404);
      }
      if (dto.basicSalary < Number(band.minAmount) || dto.basicSalary > Number(band.maxAmount)) {
        throw new AppError(
          `Basic salary (${dto.basicSalary}) is outside the selected band range (${band.minAmount} - ${band.maxAmount})`,
          400,
        );
      }
    }

    const componentIds = dto.items.map((i) => i.componentId);
    const components = componentIds.length
      ? await this.prisma.salaryComponent.findMany({ where: { id: { in: componentIds } } })
      : [];
    const compMap = new Map(components.map((c) => [c.id, c]));

    let earningsTotal = dto.basicSalary;
    for (const item of dto.items) {
      const comp = compMap.get(item.componentId);
      if (!comp) {
        throw new AppError(`Salary component ${item.componentId} not found`, 400);
      }
      if (comp.category === SalaryComponentCategory.EARNING) {
        earningsTotal += item.amount;
      }
    }

    const effectiveFrom = new Date(`${dto.effectiveFrom}T00:00:00.000Z`);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const isFuture = effectiveFrom > today;
    const status = dto.activateImmediately
      ? isFuture
        ? SalaryStructureStatus.SCHEDULED
        : SalaryStructureStatus.ACTIVE
      : SalaryStructureStatus.DRAFT;

    return this.prisma.$transaction(async (tx) => {
      if (status === SalaryStructureStatus.ACTIVE) {
        const dayBefore = new Date(effectiveFrom);
        dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
        await tx.employeeSalaryStructure.updateMany({
          where: { userId: dto.userId, status: SalaryStructureStatus.ACTIVE },
          data: { status: SalaryStructureStatus.SUPERSEDED, effectiveTo: dayBefore },
        });
      }

      return tx.employeeSalaryStructure.create({
        data: {
          userId: dto.userId,
          gradeId: dto.gradeId ?? null,
          bandId: dto.bandId ?? null,
          effectiveFrom,
          status,
          structureType: dto.structureType,
          basicSalary: dto.basicSalary,
          grossSalary: earningsTotal,
          currency: dto.currency,
          revisionReason: dto.revisionReason,
          notes: dto.notes ?? null,
          createdById: actorId,
          approvedById: status === SalaryStructureStatus.ACTIVE ? actorId : null,
          approvedAt: status === SalaryStructureStatus.ACTIVE ? new Date() : null,
          items: {
            create: dto.items.map((i) => ({
              componentId: i.componentId,
              amount: i.amount,
              percentage: i.percentage ?? null,
              isOverride: i.isOverride,
            })),
          },
        },
        include: {
          grade: true,
          band: true,
          items: { include: { component: true } },
        },
      });
    });
  }

  async activateScheduledStructure(structureId: string, actorId: string) {
    const structure = await this.prisma.employeeSalaryStructure.findUnique({
      where: { id: structureId },
    });
    if (!structure) {
      throw new AppError('Salary structure not found', 404);
    }
    if (structure.status === SalaryStructureStatus.ACTIVE) {
      return structure;
    }

    return this.prisma.$transaction(async (tx) => {
      const dayBefore = new Date(structure.effectiveFrom);
      dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
      await tx.employeeSalaryStructure.updateMany({
        where: { userId: structure.userId, status: SalaryStructureStatus.ACTIVE },
        data: { status: SalaryStructureStatus.SUPERSEDED, effectiveTo: dayBefore },
      });

      return tx.employeeSalaryStructure.update({
        where: { id: structureId },
        data: {
          status: SalaryStructureStatus.ACTIVE,
          approvedById: actorId,
          approvedAt: new Date(),
        },
        include: { grade: true, band: true, items: { include: { component: true } } },
      });
    });
  }
}
