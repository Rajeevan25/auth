import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ORG_MEMBER_SELECT } from '../common/utils/org-member-filter';
import { PrismaService } from '../prisma/prisma.service';

const DESIGNATION_SELECT = {
  id: true,
  name: true,
  code: true,
  level: true,
  leaveQuota: true,
  description: true,
  category: true,
  track: true,
  departmentId: true,
  department: {
    select: { id: true, name: true, code: true },
  },
  isPreset: true,
  wfhEligible: true,
  defaultRoleCode: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      users: true,
      leavePolicies: true,
      salaryGrades: true,
    },
  },
} as const;

@Injectable()
export class DesignationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: {
    search?: string;
    isActive?: boolean;
    category?: string;
    track?: string;
    departmentId?: string;
    isPreset?: boolean;
  }) {
    const where: Prisma.DesignationWhereInput = {};
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters.category) {
      where.category = filters.category;
    }
    if (filters.track) {
      where.track = filters.track;
    }
    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    }
    if (filters.isPreset !== undefined) {
      where.isPreset = filters.isPreset;
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.designation.findMany({
      where,
      select: DESIGNATION_SELECT,
      orderBy: [{ level: 'desc' }, { name: 'asc' }],
    });
  }

  async findById(id: string) {
    return this.prisma.designation.findUnique({
      where: { id },
      select: {
        ...DESIGNATION_SELECT,
        users: {
          select: ORG_MEMBER_SELECT,
          orderBy: { name: 'asc' },
        },
      },
    });
  }

  async findByCodes(codes: string[]) {
    return this.prisma.designation.findMany({
      where: { code: { in: codes } },
      select: DESIGNATION_SELECT,
    });
  }

  async findByIds(ids: string[]) {
    return this.prisma.designation.findMany({
      where: { id: { in: ids } },
      select: DESIGNATION_SELECT,
    });
  }

  async findConflict(name?: string, code?: string, excludeId?: string) {
    const orConditions: Prisma.DesignationWhereInput[] = [];
    if (name) orConditions.push({ name: { equals: name, mode: 'insensitive' } });
    if (code) orConditions.push({ code: { equals: code, mode: 'insensitive' } });
    if (orConditions.length === 0) return null;

    return this.prisma.designation.findFirst({
      where: {
        OR: orConditions,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true, name: true, code: true },
    });
  }

  async findActiveDepartment(departmentId: string) {
    return this.prisma.department.findUnique({
      where: { id: departmentId },
      select: { id: true, name: true, isActive: true },
    });
  }

  async create(data: {
    name: string;
    code: string;
    level: number;
    leaveQuota: number;
    description?: string | null;
    category?: string;
    track?: string;
    departmentId?: string | null;
    wfhEligible?: boolean;
    defaultRoleCode?: string | null;
    isPreset?: boolean;
  }) {
    return this.prisma.designation.create({
      data,
      select: DESIGNATION_SELECT,
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      code?: string;
      level?: number;
      leaveQuota?: number;
      description?: string | null;
      category?: string;
      track?: string;
      departmentId?: string | null;
      wfhEligible?: boolean;
      defaultRoleCode?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.prisma.designation.update({
      where: { id },
      data,
      select: DESIGNATION_SELECT,
    });
  }

  async bulkUpdateStatus(ids: string[], isActive: boolean) {
    await this.prisma.designation.updateMany({
      where: { id: { in: ids } },
      data: { isActive },
    });
    return this.findByIds(ids);
  }

  async countActiveUsers(designationId: string): Promise<number> {
    return this.prisma.user.count({
      where: { designationId, isActive: true },
    });
  }

  async countReferences(designationId: string): Promise<{
    activeUsers: number;
    leavePolicies: number;
    salaryGrades: number;
  }> {
    const [activeUsers, leavePolicies, salaryGrades] = await Promise.all([
      this.prisma.user.count({ where: { designationId, isActive: true } }),
      this.prisma.leavePolicy.count({ where: { designationId } }),
      this.prisma.salaryGrade.count({ where: { designationId } }),
    ]);
    return { activeUsers, leavePolicies, salaryGrades };
  }

  async findUsersWithoutDesignation() {
    return this.prisma.user.findMany({
      where: { isActive: true, designationId: null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
  }
}
