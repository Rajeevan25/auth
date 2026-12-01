import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  CreateHolidayDto,
  CreateLeaveYearDto,
  UpsertApprovalRuleDto,
  UpsertLeavePolicyDto,
  UpsertLeaveTypeDto,
} from './dto/leave.dto';
import { LeaveCalculatorService } from './leave-calculator.service';

@Injectable()
export class LeaveAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: LeaveCalculatorService,
  ) {}

  async listLeaveYears() {
    return this.prisma.leaveYearConfig.findMany({ orderBy: { year: 'desc' } });
  }

  async createLeaveYear(dto: CreateLeaveYearDto) {
    const existing = await this.prisma.leaveYearConfig.findUnique({
      where: { year: dto.year },
    });
    if (existing) {
      throw new ConflictError(`Leave year ${dto.year} already exists`);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isActive) {
        await tx.leaveYearConfig.updateMany({ data: { isActive: false } });
      }
      return tx.leaveYearConfig.create({
        data: {
          year: dto.year,
          startDate: this.calculator.parseUtcDate(dto.startDate),
          endDate: this.calculator.parseUtcDate(dto.endDate),
          isActive: dto.isActive,
        },
      });
    });
  }

  async activateLeaveYear(year: number) {
    const existing = await this.prisma.leaveYearConfig.findUnique({ where: { year } });
    if (!existing) throw new NotFoundError(`Leave year ${year} not found`);

    return this.prisma.$transaction(async (tx) => {
      await tx.leaveYearConfig.updateMany({ data: { isActive: false } });
      return tx.leaveYearConfig.update({
        where: { year },
        data: { isActive: true },
      });
    });
  }

  async upsertLeaveType(dto: UpsertLeaveTypeDto, id?: string) {
    if (id) {
      return this.prisma.leaveType.update({ where: { id }, data: dto });
    }
    return this.prisma.leaveType.create({ data: dto });
  }

  async upsertPolicy(dto: UpsertLeavePolicyDto) {
    const data = {
      leaveTypeId: dto.leaveTypeId,
      employmentType: dto.employmentType ?? null,
      designationId: dto.designationId ?? null,
      annualQuota: dto.annualQuota,
      accrualType: dto.accrualType,
      accrualDayOfMonth: dto.accrualDayOfMonth,
      prorateOnJoin: dto.prorateOnJoin,
      carryForwardAllowed: dto.carryForwardAllowed,
      maxCarryForwardDays: dto.maxCarryForwardDays,
      carryForwardExpiryMonths: dto.carryForwardExpiryMonths ?? null,
      minNoticeDays: dto.minNoticeDays,
      maxConsecutiveDays: dto.maxConsecutiveDays ?? null,
      requiresDocAfterDays: dto.requiresDocAfterDays ?? null,
      allowNegativeBalance: dto.allowNegativeBalance,
      isActive: dto.isActive,
    };

    if (dto.id) {
      return this.prisma.leavePolicy.update({ where: { id: dto.id }, data });
    }
    return this.prisma.leavePolicy.create({ data });
  }

  async upsertApprovalRule(dto: UpsertApprovalRuleDto) {
    const data = {
      name: dto.name,
      leaveTypeId: dto.leaveTypeId ?? null,
      departmentId: dto.departmentId ?? null,
      requireManagerApproval: dto.requireManagerApproval,
      requireDeptHeadAboveDays: dto.requireDeptHeadAboveDays ?? null,
      requireHrVerification: dto.requireHrVerification,
      isActive: dto.isActive,
    };

    if (dto.id) {
      return this.prisma.approvalThresholdRule.update({ where: { id: dto.id }, data });
    }
    return this.prisma.approvalThresholdRule.create({ data });
  }

  async deleteApprovalRule(id: string) {
    return this.prisma.approvalThresholdRule.delete({ where: { id } });
  }

  async listHolidays(year?: number) {
    const holidays = await this.prisma.holiday.findMany({
      where: year ? { year } : undefined,
      orderBy: { date: 'asc' },
    });
    return holidays.map((h) => ({
      ...h,
      date: this.calculator.formatUtcDate(h.date),
    }));
  }

  async createHoliday(dto: CreateHolidayDto) {
    const date = this.calculator.parseUtcDate(dto.date);
    const year = date.getUTCFullYear();
    const created = await this.prisma.holiday.create({
      data: {
        name: dto.name,
        date,
        year,
        isOptional: dto.isOptional,
        description: dto.description ?? null,
      },
    });
    return { ...created, date: this.calculator.formatUtcDate(created.date) };
  }

  async deleteHoliday(id: string) {
    return this.prisma.holiday.delete({ where: { id } });
  }
}
