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

  async findAll(query: ListDepartmentsQueryDto) {
    const rows = await this.departmentsRepository.findAll(query);
    return rows.map((d) => serializeDepartment(d));
  }

  async findById(id: string, viewer?: ViewerContext) {
    const department = await this.departmentsRepository.findById(id);
    if (!department) {
      throw new NotFoundError('Department not found');
    }
    const serialized = serializeDepartment(department);
    if (viewer && Array.isArray((serialized as any).users)) {
      return {
        ...serialized,
        users: filterOrgMembersForViewer((serialized as any).users, viewer),
      };
    }
    return serialized;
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
