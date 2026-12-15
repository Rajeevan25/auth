import { Injectable } from '@nestjs/common';
import {
  filterOrgMembersForViewer,
  ViewerContext,
} from '../common/utils/org-member-filter';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { DesignationsRepository } from './designations.repository';
import {
  CreateDesignationDto,
  ListDesignationsQueryDto,
  UpdateDesignationDto,
} from './dto/designation.dto';

@Injectable()
export class DesignationsService {
  constructor(private readonly designationsRepository: DesignationsRepository) {}

  private isPrivilegedViewer(viewer?: ViewerContext): boolean {
    if (!viewer) return true;
    return (
      viewer.role === 'SUPER_ADMIN' ||
      viewer.role === 'ADMIN' ||
      viewer.role === 'HR_MANAGER'
    );
  }

  async findAll(query: ListDesignationsQueryDto, viewer?: ViewerContext) {
    const effectiveQuery = this.isPrivilegedViewer(viewer)
      ? query
      : { ...query, isActive: true };
    return this.designationsRepository.findAll(effectiveQuery);
  }

  async findById(id: string, viewer?: ViewerContext) {
    const designation = await this.designationsRepository.findById(id);
    if (!designation) {
      throw new NotFoundError('Designation not found');
    }
    if (!this.isPrivilegedViewer(viewer) && designation.isActive === false) {
      throw new NotFoundError('Designation not found');
    }
    if (viewer && Array.isArray((designation as any).users)) {
      return {
        ...designation,
        users: filterOrgMembersForViewer((designation as any).users, viewer),
      };
    }
    return designation;
  }

  async create(dto: CreateDesignationDto) {
    const conflict = await this.designationsRepository.findConflict(dto.name, dto.code);
    if (conflict) {
      throw new ConflictError('A designation with this name or code already exists');
    }

    return this.designationsRepository.create({
      name: dto.name,
      code: dto.code,
      level: dto.level,
      leaveQuota: dto.leaveQuota,
      description: dto.description ?? null,
    });
  }

  async update(id: string, dto: UpdateDesignationDto) {
    await this.findById(id);

    if (dto.name || dto.code) {
      const conflict = await this.designationsRepository.findConflict(dto.name, dto.code, id);
      if (conflict) {
        throw new ConflictError('A designation with this name or code already exists');
      }
    }

    if (dto.isActive === false) {
      const activeUsers = await this.designationsRepository.countActiveUsers(id);
      if (activeUsers > 0) {
        throw new BadRequestError(
          `Cannot deactivate designation assigned to ${activeUsers} active user(s). Reassign them first.`,
        );
      }
    }

    return this.designationsRepository.update(id, dto);
  }

  async deactivate(id: string) {
    return this.update(id, { isActive: false });
  }
}
