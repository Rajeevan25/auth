import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';
import { WorkAccessService } from './work-access.service';
import { WorkUserContext } from './work-access.types';

/**
 * Centralised backend visibility & resource-scoping service for
 * Departments, Projects, Teams, and Tasks.
 *
 * All list and detail queries in the work modules MUST apply these scopes so
 * users only see their own department, assigned projects, team boards, and
 * authorized tasks. Detail assertions throw NotFoundError (404) rather than
 * ForbiddenError (403) to avoid leaking resource existence.
 */
@Injectable()
export class WorkScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
  ) {}

  async assertCanViewDepartment(
    departmentId: string,
    actor: WorkUserContext,
  ): Promise<void> {
    const dept = await this.prisma.department.findUnique({
      where: { id: departmentId },
      select: { id: true },
    });
    if (!dept) {
      throw new NotFoundError('Department not found');
    }

    if (this.workAccess.isAdmin(actor.role)) {
      return;
    }

    const [user, isHead] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { departmentId: true },
      }),
      this.workAccess.isDepartmentHead(actor.userId, departmentId, {
        includeAncestors: true,
      }),
    ]);

    if (isHead || user?.departmentId === departmentId) {
      return;
    }

    throw new NotFoundError('Department not found');
  }

  async buildProjectVisibilityWhere(
    actor: WorkUserContext,
  ): Promise<Prisma.ProjectWhereInput> {
    if (this.workAccess.isAdmin(actor.role)) {
      return {};
    }

    const headedDeptIds = await this.workAccess.getHeadedDepartmentIds(
      actor.userId,
    );

    return {
      OR: [
        { projectManagerId: actor.userId },
        { sponsorId: actor.userId },
        { members: { some: { userId: actor.userId } } },
        {
          teams: {
            some: {
              OR: [
                { headId: actor.userId },
                { members: { some: { userId: actor.userId, isActive: true } } },
              ],
            },
          },
        },
        ...(headedDeptIds.length > 0
          ? [{ owningDepartmentId: { in: headedDeptIds } }]
          : []),
      ],
    };
  }

  async assertCanViewProject(
    projectId: string,
    actor: WorkUserContext,
  ): Promise<void> {
    if (this.workAccess.isAdmin(actor.role)) {
      const exists = await this.prisma.project.count({
        where: { id: projectId },
      });
      if (exists === 0) {
        throw new NotFoundError('Project not found');
      }
      return;
    }

    const visibilityWhere = await this.buildProjectVisibilityWhere(actor);
    const count = await this.prisma.project.count({
      where: {
        AND: [{ id: projectId }, visibilityWhere],
      },
    });
    if (count === 0) {
      throw new NotFoundError('Project not found');
    }
  }

  async buildTeamVisibilityWhere(
    actor: WorkUserContext,
  ): Promise<Prisma.ProjectTeamWhereInput> {
    if (this.workAccess.isAdmin(actor.role)) {
      return {};
    }

    const headedDeptIds = await this.workAccess.getHeadedDepartmentIds(
      actor.userId,
    );

    return {
      OR: [
        { headId: actor.userId },
        { subLeaderId: actor.userId },
        { members: { some: { userId: actor.userId, isActive: true } } },
        {
          project: {
            OR: [
              { projectManagerId: actor.userId },
              { sponsorId: actor.userId },
              ...(headedDeptIds.length > 0
                ? [{ owningDepartmentId: { in: headedDeptIds } }]
                : []),
            ],
          },
        },
      ],
    };
  }

  async assertCanViewTeam(
    teamId: string,
    actor: WorkUserContext,
  ): Promise<void> {
    if (this.workAccess.isAdmin(actor.role)) {
      const exists = await this.prisma.projectTeam.count({
        where: { id: teamId },
      });
      if (exists === 0) {
        throw new NotFoundError('Project team not found');
      }
      return;
    }

    const visibilityWhere = await this.buildTeamVisibilityWhere(actor);
    const count = await this.prisma.projectTeam.count({
      where: {
        AND: [{ id: teamId }, visibilityWhere],
      },
    });
    if (count === 0) {
      throw new NotFoundError('Project team not found');
    }
  }

  /**
   * Team members see the whole team board (per approved design), plus their
   * own / collaborating / watching / reviewing tasks, and PMs / Dept Heads see
   * all tasks in their managed projects / headed departments.
   */
  async buildTaskVisibilityWhere(
    actor: WorkUserContext,
  ): Promise<Prisma.ProjectTaskWhereInput> {
    if (this.workAccess.isAdmin(actor.role)) {
      return {};
    }

    const headedDeptIds = await this.workAccess.getHeadedDepartmentIds(
      actor.userId,
    );

    return {
      OR: [
        { assigneeId: actor.userId },
        { reviewerId: actor.userId },
        { reporterId: actor.userId },
        { participants: { some: { userId: actor.userId } } },
        {
          team: {
            OR: [
              { headId: actor.userId },
              { subLeaderId: actor.userId },
              { members: { some: { userId: actor.userId, isActive: true } } },
            ],
          },
        },
        {
          project: {
            OR: [
              { projectManagerId: actor.userId },
              { sponsorId: actor.userId },
              ...(headedDeptIds.length > 0
                ? [{ owningDepartmentId: { in: headedDeptIds } }]
                : []),
            ],
          },
        },
      ],
    };
  }

  async assertCanViewTask(
    taskId: string,
    actor: WorkUserContext,
  ): Promise<void> {
    if (this.workAccess.isAdmin(actor.role)) {
      const exists = await this.prisma.projectTask.count({
        where: { id: taskId },
      });
      if (exists === 0) {
        throw new NotFoundError('Task not found');
      }
      return;
    }

    const visibilityWhere = await this.buildTaskVisibilityWhere(actor);
    const count = await this.prisma.projectTask.count({
      where: {
        AND: [{ id: taskId }, visibilityWhere],
      },
    });
    if (count === 0) {
      throw new NotFoundError('Task not found');
    }
  }
}
