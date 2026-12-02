import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import {
  UpdatePayrollConfigDto,
  UpsertSalaryBandDto,
  UpsertSalaryComponentDto,
  UpsertSalaryGradeDto,
  UpsertTaxSlabSetDto,
} from './dto/payroll.dto';

@Injectable()
export class PayrollConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async getConfig() {
    let config = await this.prisma.payrollConfig.findUnique({ where: { code: 'DEFAULT' } });
    if (!config) {
      config = await this.prisma.payrollConfig.create({ data: { code: 'DEFAULT' } });
    }
    return config;
  }

  async updateConfig(dto: UpdatePayrollConfigDto) {
    await this.getConfig();
    return this.prisma.payrollConfig.update({
      where: { code: 'DEFAULT' },
      data: dto,
    });
  }

  async listGrades() {
    return this.prisma.salaryGrade.findMany({
      include: {
        designation: { select: { id: true, name: true, code: true, level: true } },
        bands: { orderBy: { minAmount: 'asc' } },
      },
      orderBy: { minSalary: 'asc' },
    });
  }

  async upsertGrade(dto: UpsertSalaryGradeDto) {
    const data = {
      code: dto.code,
      name: dto.name,
      designationId: dto.designationId ?? null,
      minSalary: dto.minSalary,
      midSalary: dto.midSalary,
      maxSalary: dto.maxSalary,
      currency: dto.currency,
      isActive: dto.isActive,
    };

    if (dto.id) {
      return this.prisma.salaryGrade.update({
        where: { id: dto.id },
        data,
        include: { bands: true },
      });
    }

    return this.prisma.salaryGrade.create({
      data,
      include: { bands: true },
    });
  }

  async upsertBand(dto: UpsertSalaryBandDto) {
    const grade = await this.prisma.salaryGrade.findUnique({ where: { id: dto.gradeId } });
    if (!grade) {
      throw new AppError('Salary grade not found', 404);
    }

    const data = {
      gradeId: dto.gradeId,
      name: dto.name,
      minAmount: dto.minAmount,
      maxAmount: dto.maxAmount,
      isActive: dto.isActive,
    };

    if (dto.id) {
      return this.prisma.salaryBand.update({ where: { id: dto.id }, data });
    }
    return this.prisma.salaryBand.create({ data });
  }

  async listComponents(includeInactive = false) {
    return this.prisma.salaryComponent.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ category: 'asc' }, { displayOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async upsertComponent(dto: UpsertSalaryComponentDto) {
    const data = {
      code: dto.code,
      name: dto.name,
      category: dto.category,
      calculationType: dto.calculationType,
      defaultValue: dto.defaultValue,
      isTaxable: dto.isTaxable,
      isEpfEtfLiable: dto.isEpfEtfLiable,
      isStatutory: dto.isStatutory,
      isProratedOnLeave: dto.isProratedOnLeave,
      displayOrder: dto.displayOrder,
      isActive: dto.isActive,
      description: dto.description ?? null,
    };

    if (dto.id) {
      return this.prisma.salaryComponent.update({ where: { id: dto.id }, data });
    }
    return this.prisma.salaryComponent.create({ data });
  }

  async listTaxSlabSets() {
    return this.prisma.taxSlabSet.findMany({
      include: { slabs: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async upsertTaxSlabSet(dto: UpsertTaxSlabSetDto) {
    const effectiveFrom = new Date(`${dto.effectiveFrom}T00:00:00.000Z`);
    const effectiveTo = dto.effectiveTo ? new Date(`${dto.effectiveTo}T00:00:00.000Z`) : null;

    return this.prisma.$transaction(async (tx) => {
      if (dto.id) {
        await tx.taxSlab.deleteMany({ where: { slabSetId: dto.id } });
        return tx.taxSlabSet.update({
          where: { id: dto.id },
          data: {
            name: dto.name,
            taxTableType: dto.taxTableType,
            currency: dto.currency,
            effectiveFrom,
            effectiveTo,
            isActive: dto.isActive,
            slabs: { create: dto.slabs },
          },
          include: { slabs: { orderBy: { sortOrder: 'asc' } } },
        });
      }

      return tx.taxSlabSet.create({
        data: {
          name: dto.name,
          taxTableType: dto.taxTableType,
          currency: dto.currency,
          effectiveFrom,
          effectiveTo,
          isActive: dto.isActive,
          slabs: { create: dto.slabs },
        },
        include: { slabs: { orderBy: { sortOrder: 'asc' } } },
      });
    });
  }
}
