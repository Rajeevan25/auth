import { ConflictException, ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  filterOrgMembersForViewer,
  ViewerContext,
} from '../common/utils/org-member-filter';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { INDUSTRY_DESIGNATION_PACKS } from './designation-catalogue';
import { DesignationsRepository } from './designations.repository';
import {
  CreateDesignationDto,
  ListDesignationsQueryDto,
  UpdateDesignationDto,
  UpdateDesignationPackStatusDto,
} from './dto/designation.dto';

export interface DesignationActor {
  userId?: string;
  email?: string;
  role?: string;
}

@Injectable()
export class DesignationsService {
  constructor(
    private readonly designationsRepository: DesignationsRepository,
    @Optional() private readonly audit?: AuditService,
  ) {}

  private isPrivilegedViewer(viewer?: ViewerContext): boolean {
    if (!viewer) return true;
    return (
      viewer.role === 'SUPER_ADMIN' ||
      viewer.role === 'ADMIN' ||
      viewer.role === 'HR_MANAGER'
    );
  }

  private async logAudit(
    actor: DesignationActor | undefined,
    action: string,
    entityId?: string,
    before?: unknown,
    after?: unknown,
  ) {
    if (!this.audit || !actor?.userId) return;
    await this.audit.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      action,
      entityType: 'Designation',
      entityId,
      before,
      after,
    });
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

  async getIndustryPacks() {
    const allCodes = Array.from(
      new Set(INDUSTRY_DESIGNATION_PACKS.flatMap((p) => p.designationCodes)),
    );
    const existing = await this.designationsRepository.findByCodes(allCodes);
    const byCode = new Map(existing.map((d) => [d.code, d]));

    return INDUSTRY_DESIGNATION_PACKS.map((pack) => {
      const items = pack.designationCodes
        .map((code) => byCode.get(code))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));
      const activeCount = items.filter((d) => d.isActive).length;
      return {
        ...pack,
        totalCount: items.length,
        activeCount,
        inactiveCount: items.length - activeCount,
        designationIds: items.map((d) => d.id),
      };
    });
  }

  async getUnassignedUsers() {
    const users = await this.designationsRepository.findUsersWithoutDesignation();
    return { count: users.length, users };
  }

  async create(dto: CreateDesignationDto, actor?: DesignationActor) {
    const conflict = await this.designationsRepository.findConflict(dto.name, dto.code);
    if (conflict) {
      throw new ConflictError('A designation with this name or code already exists');
    }

    if (dto.departmentId) {
      const dept = await this.designationsRepository.findActiveDepartment(dto.departmentId);
      if (!dept) throw new NotFoundError('Department not found');
      if (!dept.isActive) throw new BadRequestError('Cannot link designation to an inactive department');
    }

    const created = await this.designationsRepository.create({
      name: dto.name,
      code: dto.code,
      level: dto.level,
      leaveQuota: dto.leaveQuota,
      description: dto.description ?? null,
      category: dto.category ?? 'GENERAL',
      track: dto.track ?? 'INDIVIDUAL_CONTRIBUTOR',
      departmentId: dto.departmentId ?? null,
      wfhEligible: dto.wfhEligible ?? true,
      defaultRoleCode: dto.defaultRoleCode ?? null,
      isPreset: false,
    });

    await this.logAudit(actor, 'DESIGNATION_CREATED', created.id, undefined, created);
    return created;
  }

  private async assertCanDeactivate(id: string, name: string) {
    const refs = this.designationsRepository.countReferences
      ? await this.designationsRepository.countReferences(id)
      : {
          activeUsers: await this.designationsRepository.countActiveUsers(id),
          leavePolicies: 0,
          salaryGrades: 0,
        };

    const parts: string[] = [];
    if (refs.activeUsers > 0) parts.push(`${refs.activeUsers} active user(s)`);
    if (refs.leavePolicies > 0) parts.push(`${refs.leavePolicies} leave policy(ies)`);
    if (refs.salaryGrades > 0) parts.push(`${refs.salaryGrades} salary grade(s)`);

    if (parts.length > 0) {
      throw new ConflictException({
        message: `Cannot deactivate designation "${name}" while still referenced by ${parts.join(', ')}. Reassign or update them first.`,
        references: refs,
      });
    }
  }

  async update(id: string, dto: UpdateDesignationDto, actor?: DesignationActor) {
    const existing = await this.findById(id);

    if (dto.name || dto.code) {
      const conflict = await this.designationsRepository.findConflict(dto.name, dto.code, id);
      if (conflict) {
        throw new ConflictError('A designation with this name or code already exists');
      }
    }

    if (dto.departmentId) {
      const dept = await this.designationsRepository.findActiveDepartment(dto.departmentId);
      if (!dept) throw new NotFoundError('Department not found');
      if (!dept.isActive) throw new BadRequestError('Cannot link designation to an inactive department');
    }

    // Option B guardrail: activating an inactive preset is SUPER_ADMIN-only
    if (
      (existing as any).isPreset &&
      existing.isActive === false &&
      dto.isActive === true &&
      actor?.role &&
      actor.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        'Only Super Admin can activate industry preset designations',
      );
    }

    if (dto.isActive === false) {
      await this.assertCanDeactivate(id, existing.name);
    }

    const updated = await this.designationsRepository.update(id, dto);

    const action =
      dto.isActive === false && existing.isActive !== false
        ? 'DESIGNATION_DEACTIVATED'
        : dto.isActive === true && existing.isActive === false
          ? 'DESIGNATION_ACTIVATED'
          : 'DESIGNATION_UPDATED';

    await this.logAudit(
      actor,
      action,
      id,
      {
        name: existing.name,
        code: existing.code,
        level: existing.level,
        leaveQuota: existing.leaveQuota,
        wfhEligible: (existing as any).wfhEligible,
        track: (existing as any).track,
        category: (existing as any).category,
        departmentId: (existing as any).departmentId,
        defaultRoleCode: (existing as any).defaultRoleCode,
        isActive: existing.isActive,
      },
      {
        name: updated.name,
        code: updated.code,
        level: updated.level,
        leaveQuota: updated.leaveQuota,
        wfhEligible: (updated as any).wfhEligible,
        track: (updated as any).track,
        category: (updated as any).category,
        departmentId: (updated as any).departmentId,
        defaultRoleCode: (updated as any).defaultRoleCode,
        isActive: updated.isActive,
      },
    );

    return updated;
  }

  async deactivate(id: string, actor?: DesignationActor) {
    return this.update(id, { isActive: false }, actor);
  }

  async reactivate(id: string, actor?: DesignationActor) {
    return this.update(id, { isActive: true }, actor);
  }

  async updatePackStatus(
    dto: UpdateDesignationPackStatusDto,
    actor: DesignationActor,
  ) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can activate or deactivate designation industry packs',
      );
    }

    let targets;
    if (dto.packId) {
      const pack = INDUSTRY_DESIGNATION_PACKS.find((p) => p.id === dto.packId);
      if (!pack) {
        throw new NotFoundError(`Industry designation pack "${dto.packId}" not found`);
      }
      targets = await this.designationsRepository.findByCodes(pack.designationCodes);
    } else {
      targets = await this.designationsRepository.findByIds(dto.designationIds ?? []);
    }

    if (targets.length === 0) {
      throw new NotFoundError('No matching designations found');
    }

    if (!dto.isActive) {
      for (const desig of targets) {
        await this.assertCanDeactivate(desig.id, desig.name);
      }
    }

    const updated = await this.designationsRepository.bulkUpdateStatus(
      targets.map((t) => t.id),
      dto.isActive,
    );

    await this.logAudit(
      actor,
      'DESIGNATION_PACK_UPDATED',
      dto.packId ?? undefined,
      { codes: targets.map((t) => t.code) },
      { packId: dto.packId ?? null, isActive: dto.isActive, updatedCount: updated.length },
    );

    return {
      packId: dto.packId ?? null,
      isActive: dto.isActive,
      updatedCount: updated.length,
      designations: updated,
    };
  }
}
