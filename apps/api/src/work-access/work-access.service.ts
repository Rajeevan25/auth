import { Injectable } from '@nestjs/common';
import { TaskParticipantRole, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';
import { WorkActorRole, WorkUserContext } from './work-access.types';

@Injectable()
export class WorkAccessService {
  constructor(private readonly prisma: PrismaService) {}

  isAdmin(role: UserRole | string): boolean {
    return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;
  }

  async isDepartmentHead(
    userId: string,
    departmentId: string,
    options?: { includeAncestors?: boolean },
  ): Promise<boolean> {
    const includeAncestors = options?.includeAncestors ?? false;
    const visited = new Set<string>();
    let currentDeptId: string | null = departmentId;

    while (currentDeptId) {
      if (visited.has(currentDeptId)) {
        break;
      }
      visited.add(currentDeptId);

      const dept: { headId: string | null; parentDepartmentId: string | null } | null =
        await this.prisma.department.findUnique({
          where: { id: currentDeptId },
          select: { headId: true, parentDepartmentId: true },
        });

      if (!dept) {
        return false;
      }
      if (dept.headId === userId) {
        return true;
      }
      if (!includeAncestors) {
        return false;
      }
      currentDeptId = dept.parentDepartmentId;
    }

    return false;
  }

  async getHeadedDepartmentIds(userId: string): Promise<string[]> {
    const departments = await this.prisma.department.findMany({
      where: { headId: userId },
      select: { id: true },
    });
    return departments.map((d) => d.id);
  }

  canManageDepartmentStructure(user: WorkUserContext): boolean {
    return (
      this.isAdmin(user.role) ||
      user.role === UserRole.HR_MANAGER
    );
  }

  async canManageDepartmentObjectives(
    user: WorkUserContext,
    departmentId: string,
  ): Promise<boolean> {
    if (this.isAdmin(user.role)) {
      return true;
    }
    return this.isDepartmentHead(user.userId, departmentId);
  }

  async canCreateProjectInDepartment(
    user: WorkUserContext,
    departmentId: string,
  ): Promise<boolean> {
    if (this.isAdmin(user.role) || user.role === UserRole.MANAGER) {
      return true;
    }
    return this.isDepartmentHead(user.userId, departmentId);
  }

  async canApproveProject(
    user: WorkUserContext,
    project: { owningDepartmentId?: string | null; sponsorId?: string | null },
  ): Promise<boolean> {
    if (this.isAdmin(user.role)) {
      return true;
    }
    if (project.sponsorId && project.sponsorId === user.userId) {
      return true;
    }
    if (project.owningDepartmentId) {
      return this.isDepartmentHead(user.userId, project.owningDepartmentId);
    }
    return false;
  }

  async canManageProject(
    user: WorkUserContext,
    project: { owningDepartmentId?: string | null; projectManagerId?: string | null },
  ): Promise<boolean> {
    if (this.isAdmin(user.role)) {
      return true;
    }
    if (project.projectManagerId && project.projectManagerId === user.userId) {
      return true;
    }
    if (project.owningDepartmentId) {
      return this.isDepartmentHead(user.userId, project.owningDepartmentId);
    }
    return false;
  }

  async canAssignTeamHead(
    user: WorkUserContext,
    project: { owningDepartmentId?: string | null; projectManagerId?: string | null },
  ): Promise<boolean> {
    return this.canManageProject(user, project);
  }

  canManageTeamMembers(
    user: WorkUserContext,
    team: { headId?: string | null },
    project: { projectManagerId?: string | null },
  ): boolean {
    if (this.isAdmin(user.role)) {
      return true;
    }
    if (project.projectManagerId && project.projectManagerId === user.userId) {
      return true;
    }
    return Boolean(team.headId && team.headId === user.userId);
  }

  canAssignTasks(
    user: WorkUserContext,
    team: { headId?: string | null } | null,
    project: { projectManagerId?: string | null },
  ): boolean {
    if (this.isAdmin(user.role)) {
      return true;
    }
    if (project.projectManagerId && project.projectManagerId === user.userId) {
      return true;
    }
    return Boolean(team?.headId && team.headId === user.userId);
  }

  async resolveProjectActorRoles(
    user: WorkUserContext,
    project: {
      owningDepartmentId?: string | null;
      projectManagerId?: string | null;
      sponsorId?: string | null;
    },
  ): Promise<Set<WorkActorRole>> {
    const roles = new Set<WorkActorRole>();
    if (this.isAdmin(user.role)) {
      roles.add('ADMIN');
    }
    if (project.projectManagerId === user.userId) {
      roles.add('PROJECT_MANAGER');
    }
    if (project.sponsorId === user.userId) {
      roles.add('PROJECT_SPONSOR');
    }
    if (project.owningDepartmentId) {
      const isHead = await this.isDepartmentHead(user.userId, project.owningDepartmentId);
      if (isHead) {
        roles.add('DEPT_HEAD');
      }
    }
    return roles;
  }

  async resolveTaskActorRoles(
    user: WorkUserContext,
    taskId: string,
  ): Promise<Set<WorkActorRole>> {
    const task = await this.prisma.projectTask.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        assigneeId: true,
        reporterId: true,
        reviewerId: true,
        participants: {
          where: { userId: user.userId },
          select: { role: true },
        },
        team: {
          select: {
            headId: true,
            members: {
              where: { userId: user.userId, isActive: true },
              select: { id: true },
            },
          },
        },
        project: {
          select: {
            projectManagerId: true,
            sponsorId: true,
            owningDepartment: {
              select: { headId: true },
            },
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const roles = new Set<WorkActorRole>();

    if (this.isAdmin(user.role)) {
      roles.add('ADMIN');
    }
    if (task.project.owningDepartment?.headId === user.userId) {
      roles.add('DEPT_HEAD');
    }
    if (task.project.projectManagerId === user.userId) {
      roles.add('PROJECT_MANAGER');
    }
    if (task.project.sponsorId === user.userId) {
      roles.add('PROJECT_SPONSOR');
    }
    if (task.team?.headId === user.userId) {
      roles.add('TEAM_HEAD');
    }
    if ((task.team?.members.length ?? 0) > 0) {
      roles.add('TEAM_MEMBER');
    }
    if (task.assigneeId === user.userId) {
      roles.add('ASSIGNEE');
    }
    if (task.reporterId === user.userId) {
      roles.add('REPORTER');
    }
    if (task.reviewerId === user.userId) {
      roles.add('REVIEWER');
    }

    for (const participant of task.participants) {
      if (participant.role === TaskParticipantRole.COLLABORATOR) {
        roles.add('COLLABORATOR');
      } else if (participant.role === TaskParticipantRole.WATCHER) {
        roles.add('WATCHER');
      }
    }

    return roles;
  }

  async detectHierarchyCycle(
    startId: string,
    candidateParentId: string,
    fetchParentId: (id: string) => Promise<string | null>,
  ): Promise<boolean> {
    if (startId === candidateParentId) {
      return true;
    }

    const visited = new Set<string>([startId]);
    let currentId: string | null = candidateParentId;

    while (currentId) {
      if (visited.has(currentId)) {
        return true;
      }
      visited.add(currentId);
      currentId = await fetchParentId(currentId);
    }

    return false;
  }

  async detectDependencyCycle(
    taskId: string,
    dependsOnTaskId: string,
    fetchDependencies: (id: string) => Promise<string[]>,
  ): Promise<boolean> {
    if (taskId === dependsOnTaskId) {
      return true;
    }

    const visited = new Set<string>();
    const stack: string[] = [dependsOnTaskId];

    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === taskId) {
        return true;
      }
      if (visited.has(current)) {
        continue;
      }
      visited.add(current);

      const nextDeps = await fetchDependencies(current);
      for (const depId of nextDeps) {
        if (!visited.has(depId)) {
          stack.push(depId);
        }
      }
    }

    return false;
  }
}
