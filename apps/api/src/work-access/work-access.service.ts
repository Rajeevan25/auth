import { Injectable } from '@nestjs/common';
import {
  LeadershipRole,
  LeadershipScope,
  TaskParticipantRole,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';
import { WORK_PERMISSION_CATALOGUE } from './work-permissions.catalogue';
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
    options?: { includeAncestors?: boolean; includeDeputy?: boolean },
  ): Promise<boolean> {
    const includeAncestors = options?.includeAncestors ?? false;
    const includeDeputy = options?.includeDeputy ?? true;
    const visited = new Set<string>();
    let currentDeptId: string | null = departmentId;
    const now = new Date();

    while (currentDeptId) {
      if (visited.has(currentDeptId)) {
        break;
      }
      visited.add(currentDeptId);

      const [dept, assignment]: [
        { headId: string | null; parentDepartmentId: string | null } | null,
        { id: string } | null,
      ] = await Promise.all([
        this.prisma.department.findUnique({
          where: { id: currentDeptId },
          select: { headId: true, parentDepartmentId: true },
        }),
        this.prisma.leadershipAssignment.findFirst({
          where: {
            scope: LeadershipScope.DEPARTMENT,
            scopeId: currentDeptId,
            userId,
            role: {
              in: includeDeputy
                ? [LeadershipRole.DEPT_HEAD, LeadershipRole.DEPT_DEPUTY]
                : [LeadershipRole.DEPT_HEAD],
            },
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
          select: { id: true },
        }),
      ]);

      if (!dept) {
        return false;
      }
      if (dept.headId === userId || assignment) {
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
    const now = new Date();
    const [departments, assignments] = await Promise.all([
      this.prisma.department.findMany({
        where: { headId: userId },
        select: { id: true },
      }),
      this.prisma.leadershipAssignment.findMany({
        where: {
          scope: LeadershipScope.DEPARTMENT,
          userId,
          role: { in: [LeadershipRole.DEPT_HEAD, LeadershipRole.DEPT_DEPUTY] },
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        select: { scopeId: true },
      }),
    ]);
    return Array.from(
      new Set([
        ...departments.map((d) => d.id),
        ...assignments.map((a) => a.scopeId),
      ]),
    );
  }

  async getTeamDelegatedPerms(
    userId: string,
    teamId: string,
  ): Promise<Set<string>> {
    const now = new Date();
    const assignments = await this.prisma.leadershipAssignment.findMany({
      where: {
        scope: LeadershipScope.TEAM,
        scopeId: teamId,
        userId,
        role: { in: [LeadershipRole.TEAM_LEADER, LeadershipRole.TEAM_SUB_LEADER] },
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
      select: { role: true, delegatedPerms: true },
    });

    const perms = new Set<string>();
    for (const a of assignments) {
      if (a.role === LeadershipRole.TEAM_LEADER) {
        perms.add('team.act_as_leader');
        perms.add('team.assign_tasks');
        perms.add('team.reassign_tasks');
        perms.add('team.review_tasks');
        perms.add('team.approve_tasks');
        perms.add('team.members.manage');
      } else {
        for (const p of a.delegatedPerms) {
          perms.add(p);
        }
      }
    }
    return perms;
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
            id: true,
            headId: true,
            subLeaderId: true,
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
    if (task.team?.subLeaderId === user.userId) {
      roles.add('TEAM_SUB_LEADER');
    }
    if (task.team?.id) {
      const delegated = await this.getTeamDelegatedPerms(user.userId, task.team.id);
      if (delegated.has('team.act_as_leader') || delegated.has('team.assign_tasks')) {
        roles.add('TEAM_HEAD');
      }
      if (
        delegated.has('team.approve_tasks') ||
        delegated.has('team.review_tasks') ||
        delegated.has('task.approve')
      ) {
        roles.add('REVIEWER');
      }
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

  async seedWorkPermissions(): Promise<{ seeded: number }> {
    let seeded = 0;
    for (const def of WORK_PERMISSION_CATALOGUE) {
      await this.prisma.permission.upsert({
        where: { key: def.key },
        update: { module: def.module, description: def.description },
        create: { key: def.key, module: def.module, description: def.description },
      });
      seeded += 1;
    }
    return { seeded };
  }

  async getEffectiveWorkAccessSummary(actor: WorkUserContext) {
    const now = new Date();
    const [headedDeptIds, activeLeadership, teamMemberships, user] = await Promise.all([
      this.getHeadedDepartmentIds(actor.userId),
      this.prisma.leadershipAssignment.findMany({
        where: {
          userId: actor.userId,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        select: { scope: true, scopeId: true, role: true, delegatedPerms: true },
      }),
      this.prisma.projectTeamMember.findMany({
        where: { userId: actor.userId, isActive: true },
        select: { teamId: true, roleInTeam: true },
      }),
      this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { departmentId: true },
      }),
    ]);

    const permissions = new Set<string>(['task.view', 'task.create_subtask', 'task.submit_review']);
    if (user?.departmentId) permissions.add('department.view');

    if (this.isAdmin(actor.role)) {
      for (const p of WORK_PERMISSION_CATALOGUE) permissions.add(p.key);
    }
    if (headedDeptIds.length > 0) {
      permissions.add('department.view');
      permissions.add('department.manage');
      permissions.add('department.members.view');
      permissions.add('project.create');
      permissions.add('project.approve');
      permissions.add('task.override');
    }
    for (const a of activeLeadership) {
      if (a.role === LeadershipRole.TEAM_LEADER) {
        permissions.add('team.view');
        permissions.add('team.manage');
        permissions.add('team.assign_tasks');
        permissions.add('team.review_tasks');
        permissions.add('team.approve_tasks');
        permissions.add('task.create');
        permissions.add('task.assign');
        permissions.add('task.approve');
        permissions.add('task.request_changes');
      } else if (a.role === LeadershipRole.PROJECT_MANAGER) {
        permissions.add('project.view');
        permissions.add('project.update');
        permissions.add('project.team.create');
        permissions.add('project.team.manage');
        permissions.add('task.create');
        permissions.add('task.assign');
      }
      for (const p of a.delegatedPerms) permissions.add(p);
    }

    return {
      isAdmin: this.isAdmin(actor.role),
      departmentId: user?.departmentId ?? null,
      headedDepartmentIds: headedDeptIds,
      leadership: activeLeadership,
      teamCount: teamMemberships.length,
      permissions: Array.from(permissions),
    };
  }
}
