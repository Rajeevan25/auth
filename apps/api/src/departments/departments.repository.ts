import { Injectable } from '@nestjs/common';
import { Prisma, ProjectStatus } from '@prisma/client';
import { ORG_MEMBER_SELECT } from '../common/utils/org-member-filter';
import { PrismaService } from '../prisma/prisma.service';

export const DEPARTMENT_SELECT = {
  id: true,
  name: true,
  code: true,
  description: true,
  headId: true,
  parentDepartmentId: true,
  budget: true,
  budgetCurrency: true,
  branchLocation: true,
  costCenter: true,
  objectivesSummary: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  head: {
    select: { id: true, name: true, email: true, role: true },
  },
  parentDepartment: {
    select: { id: true, name: true, code: true },
  },
  _count: {
    select: {
      users: true,
      ownedProjects: true,
      subDepartments: true,
      objectives: true,
    },
  },
} as const;

@Injectable()
export class DepartmentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: { search?: string; isActive?: boolean }) {
    const where: Prisma.DepartmentWhereInput = {};
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { costCenter: { contains: filters.search, mode: 'insensitive' } },
        { branchLocation: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.department.findMany({
      where,
      select: DEPARTMENT_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  async findAllForTree() {
    return this.prisma.department.findMany({
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        parentDepartmentId: true,
        headId: true,
        budget: true,
        budgetCurrency: true,
        branchLocation: true,
        costCenter: true,
        isActive: true,
        createdAt: true,
        head: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: {
            users: true,
            ownedProjects: true,
            subDepartments: true,
            objectives: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    return this.prisma.department.findUnique({
      where: { id },
      select: {
        ...DEPARTMENT_SELECT,
        subDepartments: {
          select: {
            id: true,
            name: true,
            code: true,
            isActive: true,
            head: {
              select: { id: true, name: true, email: true },
            },
            _count: {
              select: { users: true, ownedProjects: true },
            },
          },
          orderBy: { name: 'asc' },
        },
        users: {
          select: ORG_MEMBER_SELECT,
          orderBy: { name: 'asc' },
        },
      },
    });
  }

  async findParentId(id: string): Promise<string | null> {
    const row = await this.prisma.department.findUnique({
      where: { id },
      select: { parentDepartmentId: true },
    });
    return row?.parentDepartmentId ?? null;
  }

  async findConflict(name?: string, code?: string, excludeId?: string) {
    const orConditions: Prisma.DepartmentWhereInput[] = [];
    if (name) orConditions.push({ name: { equals: name, mode: 'insensitive' } });
    if (code) orConditions.push({ code: { equals: code, mode: 'insensitive' } });
    if (orConditions.length === 0) return null;

    return this.prisma.department.findFirst({
      where: {
        OR: orConditions,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true, name: true, code: true },
    });
  }

  async create(data: {
    name: string;
    code: string;
    description?: string | null;
    headId?: string | null;
    parentDepartmentId?: string | null;
    budget?: number | null;
    budgetCurrency?: string;
    branchLocation?: string | null;
    costCenter?: string | null;
    objectivesSummary?: string | null;
  }) {
    return this.prisma.department.create({
      data,
      select: DEPARTMENT_SELECT,
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      code?: string;
      description?: string | null;
      headId?: string | null;
      parentDepartmentId?: string | null;
      budget?: number | null;
      budgetCurrency?: string;
      branchLocation?: string | null;
      costCenter?: string | null;
      objectivesSummary?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.prisma.department.update({
      where: { id },
      data,
      select: DEPARTMENT_SELECT,
    });
  }

  async countActiveUsers(departmentId: string): Promise<number> {
    return this.prisma.user.count({
      where: { departmentId, isActive: true },
    });
  }

  async countActiveSubDepartments(departmentId: string): Promise<number> {
    return this.prisma.department.count({
      where: { parentDepartmentId: departmentId, isActive: true },
    });
  }

  async countActiveOwnedProjects(departmentId: string): Promise<number> {
    return this.prisma.project.count({
      where: {
        owningDepartmentId: departmentId,
        status: {
          notIn: [
            ProjectStatus.COMPLETED,
            ProjectStatus.ARCHIVED,
            ProjectStatus.CANCELLED,
            ProjectStatus.REJECTED,
          ],
        },
      },
    });
  }
}
