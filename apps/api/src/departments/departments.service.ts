import { Injectable } from '@nestjs/common';
import {
  filterOrgMembersForViewer,
  ViewerContext,
} from '../common/utils/org-member-filter';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { DepartmentsRepository } from './departments.repository';
import {
  CreateDepartmentDto,
  ListDepartmentsQueryDto,
  UpdateDepartmentDto,
} from './dto/department.dto';

function serializeDepartment<T extends { budget?: unknown }>(dept: T): T & { budget: number | null } {
  return {
    ...dept,
    budget: dept.budget !== null && dept.budget !== undefined ? Number(dept.budget) : null,
  };
}

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly departmentsRepository: DepartmentsRepository,
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
  ) {}

  private async validateHeadUser(headId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: headId },
      select: { id: true, isActive: true },
    });
    if (!user) {
      throw new NotFoundError('Department head user not found');
    }
    if (!user.isActive) {
      throw new BadRequestError('Department head must be an active user');
    }
  }

  private async validateParentDepartment(parentDepartmentId: string, selfId?: string) {
    const parent = await this.prisma.department.findUnique({
      where: { id: parentDepartmentId },
      select: { id: true, isActive: true },
    });
    if (!parent) {
      throw new NotFoundError('Parent department not found');
    }
    if (!parent.isActive) {
      throw new BadRequestError('Parent department must be active');
    }
    if (selfId) {
      const createsCycle = await this.workAccess.detectHierarchyCycle(
        selfId,
        parentDepartmentId,
        (id) => this.departmentsRepository.findParentId(id),
      );
      if (createsCycle) {
        throw new BadRequestError('Setting this parent department would create a circular hierarchy');
      }
    }
  }

  async findAll(query: ListDepartmentsQueryDto, viewer?: ViewerContext) {
    const rows = await this.departmentsRepository.findAll(query);
    const isGlobalFinanceOrAdmin =
      !viewer ||
      viewer.role === 'SUPER_ADMIN' ||
      viewer.role === 'ADMIN' ||
      viewer.role === 'HR_MANAGER' ||
      viewer.role === 'FINANCE_MANAGER' ||
      viewer.role === 'FINANCE_EXECUTIVE';

    const headedIds =
      !isGlobalFinanceOrAdmin && viewer?.userId
        ? new Set(await this.workAccess.getHeadedDepartmentIds(viewer.userId))
        : new Set<string>();

    const ownDeptId =
      !isGlobalFinanceOrAdmin && viewer?.userId
        ? (
            await this.prisma.user?.findUnique?.({
              where: { id: viewer.userId },
              select: { departmentId: true },
            })
          )?.departmentId ?? null
        : null;

    return rows
      .filter(
        (d) =>
          isGlobalFinanceOrAdmin ||
          d.isActive !== false ||
          headedIds.has(d.id),
      )
      .map((d) => {
        const serialized = serializeDepartment(d);
        const canSeeFinancials = isGlobalFinanceOrAdmin || headedIds.has(d.id);
        const canSeeProjectsCount = canSeeFinancials || d.id === ownDeptId;

        if (canSeeFinancials && canSeeProjectsCount) {
          return serialized;
        }

        const safeCount =
          !canSeeProjectsCount && serialized._count
            ? { ...serialized._count, ownedProjects: undefined }
            : serialized._count;

        return {
          ...serialized,
          ...(canSeeFinancials ? {} : { budget: null, costCenter: null }),
          ...(safeCount ? { _count: safeCount } : {}),
        };
      });
  }

  async findById(id: string, viewer?: ViewerContext) {
    const department = await this.departmentsRepository.findById(id);
    if (!department) {
      throw new NotFoundError('Department not found');
    }

    const isPrivileged =
      !viewer ||
      viewer.role === 'SUPER_ADMIN' ||
      viewer.role === 'ADMIN' ||
      viewer.role === 'HR_MANAGER' ||
      viewer.role === 'FINANCE_MANAGER' ||
      viewer.role === 'FINANCE_EXECUTIVE' ||
      (viewer.userId
        ? await this.workAccess.isDepartmentHead(viewer.userId, id)
        : false);

    if (!isPrivileged && department.isActive === false) {
      throw new NotFoundError('Department not found');
    }

    const ownDeptId =
      !isPrivileged && viewer?.userId
        ? (
            await this.prisma.user?.findUnique?.({
              where: { id: viewer.userId },
              select: { departmentId: true },
            })
          )?.departmentId ?? null
        : null;
    const canSeeOperations = isPrivileged || ownDeptId === id;

    const serialized = serializeDepartment(department);
    const safeDept = isPrivileged
      ? serialized
      : {
          ...serialized,
          budget: null,
          costCenter: null,
          ...(!canSeeOperations
            ? {
                subDepartments: [],
                ...(serialized._count
                  ? { _count: { ...serialized._count, ownedProjects: undefined } }
                  : {}),
              }
            : {}),
        };

    if (viewer && Array.isArray((safeDept as any).users)) {
      return {
        ...safeDept,
        users: filterOrgMembersForViewer((safeDept as any).users, viewer),
      };
    }
    return safeDept;
  }

  async create(dto: CreateDepartmentDto) {
    const conflict = await this.departmentsRepository.findConflict(dto.name, dto.code);
    if (conflict) {
      throw new ConflictError('A department with this name or code already exists');
    }

    if (dto.headId) {
      await this.validateHeadUser(dto.headId);
    }

    if (dto.parentDepartmentId) {
      await this.validateParentDepartment(dto.parentDepartmentId);
    }

    const created = await this.departmentsRepository.create({
      name: dto.name,
      code: dto.code,
      description: dto.description ?? null,
      headId: dto.headId ?? null,
      ...(dto.parentDepartmentId !== undefined ? { parentDepartmentId: dto.parentDepartmentId } : {}),
      ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
      ...(dto.budgetCurrency !== undefined ? { budgetCurrency: dto.budgetCurrency } : {}),
      ...(dto.branchLocation !== undefined ? { branchLocation: dto.branchLocation } : {}),
      ...(dto.costCenter !== undefined ? { costCenter: dto.costCenter } : {}),
      ...(dto.objectivesSummary !== undefined ? { objectivesSummary: dto.objectivesSummary } : {}),
    });

    return serializeDepartment(created);
  }

  async update(id: string, dto: UpdateDepartmentDto) {
    await this.findById(id);

    if (dto.name || dto.code) {
      const conflict = await this.departmentsRepository.findConflict(dto.name, dto.code, id);
      if (conflict) {
        throw new ConflictError('A department with this name or code already exists');
      }
    }

    if (dto.headId) {
      await this.validateHeadUser(dto.headId);
    }

    if (dto.parentDepartmentId) {
      await this.validateParentDepartment(dto.parentDepartmentId, id);
    }

    if (dto.isActive === false) {
      const [activeUsers, activeSubDepts, activeProjects] = await Promise.all([
        this.departmentsRepository.countActiveUsers(id),
        this.departmentsRepository.countActiveSubDepartments(id),
        this.departmentsRepository.countActiveOwnedProjects(id),
      ]);

      if (activeUsers > 0) {
        throw new BadRequestError(
          `Cannot deactivate department with ${activeUsers} active user(s). Reassign them first.`,
        );
      }
      if (activeSubDepts > 0) {
        throw new BadRequestError(
          `Cannot deactivate department with ${activeSubDepts} active sub-department(s). Reassign or deactivate them first.`,
        );
      }
      if (activeProjects > 0) {
        throw new BadRequestError(
          `Cannot deactivate department with ${activeProjects} active owned project(s). Complete or transfer them first.`,
        );
      }
    }

    const updated = await this.departmentsRepository.update(id, dto);
    return serializeDepartment(updated);
  }

  async deactivate(id: string) {
    return this.update(id, { isActive: false });
  }
}
