import { Injectable } from '@nestjs/common';
import { MilestoneStatus, ProjectStatus, TaskStatus } from '@prisma/client';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkUserContext } from '../work-access/work-access.types';
import {
  AssignSprintTasksDto,
  CreateChangeRequestDto,
  CreateProjectBaselineDto,
  CreateProjectIssueDto,
  CreateProjectMeetingDto,
  CreateProjectRiskDto,
  CreateSprintDto,
  DecideChangeRequestDto,
  UpdateClosureChecklistDto,
  UpdateProjectIssueDto,
  UpdateProjectRiskDto,
  UpdateSprintDto,
} from './dto/project.dto';

const USER_MINI_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

function toUtcDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  return new Date(`${dateStr}T00:00:00.000Z`);
}

@Injectable()
export class ProjectGovernanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workAccess: WorkAccessService,
    private readonly workScope: WorkScopeService,
    private readonly numbering: NumberingService,
  ) {}

  private async getProjectOrThrow(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        owningDepartmentId: true,
        projectManagerId: true,
        sponsorId: true,
        startDate: true,
        targetDate: true,
        budget: true,
        spentBudget: true,
      },
    });
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    return project;
  }

  private async assertCanManage(projectId: string, actor: WorkUserContext) {
    const project = await this.getProjectOrThrow(projectId);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, owning Department Head, or Admin can manage project governance',
      );
    }
    return project;
  }

  // ─── Weighted Project Dashboard ────────────────────────────────────────────

  async getProjectDashboard(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const project = await this.getProjectOrThrow(projectId);

    const [milestones, tasks, openRisks, openIssues, pendingChanges] = await Promise.all([
      this.prisma.projectMilestone.findMany({
        where: { projectId },
        include: {
          tasks: {
            where: { isActive: true, status: { not: TaskStatus.CANCELLED } },
            select: { status: true, estimatedHours: true },
          },
        },
        orderBy: { orderIndex: 'asc' },
      }),
      this.prisma.projectTask.findMany({
        where: { projectId, isActive: true, status: { not: TaskStatus.CANCELLED } },
        select: { status: true, estimatedHours: true, actualHours: true },
      }),
      this.prisma.projectRisk.count({ where: { projectId, status: 'OPEN' } }),
      this.prisma.projectIssue.count({
        where: { projectId, status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
      this.prisma.projectChangeRequest.count({
        where: { projectId, status: 'PENDING' },
      }),
    ]);

    const milestoneBreakdown = milestones.map((m) => {
      let progress = m.status === MilestoneStatus.COMPLETED ? 100 : 0;
      if (m.tasks.length > 0) {
        const totalEst = m.tasks.reduce((s, t) => s + Number(t.estimatedHours ?? 0), 0);
        if (totalEst > 0) {
          const approvedEst = m.tasks
            .filter((t) => t.status === TaskStatus.APPROVED)
            .reduce((s, t) => s + Number(t.estimatedHours ?? 0), 0);
          progress = Math.round((approvedEst / totalEst) * 100);
        } else {
          const approvedCount = m.tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
          progress = Math.round((approvedCount / m.tasks.length) * 100);
        }
      }
      return { id: m.id, title: m.title, weight: m.weight, status: m.status, progress };
    });

    let weightedProgressPercent = 0;
    const totalWeight = milestoneBreakdown.reduce((s, m) => s + Math.max(m.weight, 1), 0);
    if (totalWeight > 0) {
      weightedProgressPercent = Math.round(
        milestoneBreakdown.reduce((s, m) => s + m.progress * Math.max(m.weight, 1), 0) /
          totalWeight,
      );
    } else if (tasks.length > 0) {
      const approved = tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
      weightedProgressPercent = Math.round((approved / tasks.length) * 100);
    }

    const totalEstimatedHours = tasks.reduce((s, t) => s + Number(t.estimatedHours ?? 0), 0);
    const totalActualHours = tasks.reduce((s, t) => s + Number(t.actualHours ?? 0), 0);

    const canViewFinancials =
      (await this.workAccess.canManageProject(actor, project)) ||
      project.sponsorId === actor.userId ||
      actor.role === 'FINANCE_MANAGER' ||
      actor.role === 'FINANCE_EXECUTIVE';

    return {
      projectId: project.id,
      weightedProgressPercent,
      milestones: milestoneBreakdown,
      tasksSummary: {
        totalActive: tasks.length,
        approved: tasks.filter((t) => t.status === TaskStatus.APPROVED).length,
        inReview: tasks.filter((t) => t.status === TaskStatus.IN_REVIEW).length,
        blocked: tasks.filter((t) => t.status === TaskStatus.BLOCKED).length,
        totalEstimatedHours,
        totalActualHours,
      },
      governance: {
        openRisks,
        openIssues,
        pendingChanges,
        budget: canViewFinancials && project.budget !== null ? Number(project.budget) : null,
        spentBudget: canViewFinancials ? Number(project.spentBudget) : 0,
      },
    };
  }

  // ─── Risks ─────────────────────────────────────────────────────────────────

  async listRisks(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectRisk.findMany({
      where: { projectId },
      include: { owner: { select: USER_MINI_SELECT } },
      orderBy: [{ riskScore: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createRisk(projectId: string, dto: CreateProjectRiskDto, actor: WorkUserContext) {
    await this.assertCanManage(projectId, actor);
    const riskCode = await this.numbering.next('PROJECT_RISK', undefined, {
      prefix: 'RSK-',
      padding: 4,
    });
    return this.prisma.projectRisk.create({
      data: {
        projectId,
        riskCode,
        title: dto.title,
        description: dto.description ?? null,
        probability: dto.probability,
        impact: dto.impact,
        riskScore: dto.probability * dto.impact,
        ownerId: dto.ownerId ?? null,
        mitigationPlan: dto.mitigationPlan ?? null,
        dueDate: toUtcDate(dto.dueDate),
      },
      include: { owner: { select: USER_MINI_SELECT } },
    });
  }

  async updateRisk(
    projectId: string,
    riskId: string,
    dto: UpdateProjectRiskDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    const existing = await this.prisma.projectRisk.findUnique({ where: { id: riskId } });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project risk not found');
    }
    const prob = dto.probability ?? existing.probability;
    const imp = dto.impact ?? existing.impact;
    return this.prisma.projectRisk.update({
      where: { id: riskId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.probability !== undefined ? { probability: dto.probability } : {}),
        ...(dto.impact !== undefined ? { impact: dto.impact } : {}),
        riskScore: prob * imp,
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        ...(dto.mitigationPlan !== undefined ? { mitigationPlan: dto.mitigationPlan } : {}),
        ...(dto.dueDate !== undefined ? { dueDate: toUtcDate(dto.dueDate) } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { owner: { select: USER_MINI_SELECT } },
    });
  }

  async deleteRisk(projectId: string, riskId: string, actor: WorkUserContext) {
    await this.assertCanManage(projectId, actor);
    const existing = await this.prisma.projectRisk.findUnique({ where: { id: riskId } });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project risk not found');
    }
    await this.prisma.projectRisk.delete({ where: { id: riskId } });
    return { deleted: true, id: riskId };
  }

  // ─── Issues ────────────────────────────────────────────────────────────────

  async listIssues(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectIssue.findMany({
      where: { projectId },
      include: {
        owner: { select: USER_MINI_SELECT },
        relatedTask: { select: { id: true, taskCode: true, name: true } },
      },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createIssue(projectId: string, dto: CreateProjectIssueDto, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const issueCode = await this.numbering.next('PROJECT_ISSUE', undefined, {
      prefix: 'ISS-',
      padding: 4,
    });
    return this.prisma.projectIssue.create({
      data: {
        projectId,
        issueCode,
        title: dto.title,
        description: dto.description ?? null,
        severity: dto.severity,
        ownerId: dto.ownerId ?? null,
        relatedTaskId: dto.relatedTaskId ?? null,
        resolutionPlan: dto.resolutionPlan ?? null,
      },
      include: { owner: { select: USER_MINI_SELECT } },
    });
  }

  async updateIssue(
    projectId: string,
    issueId: string,
    dto: UpdateProjectIssueDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    const existing = await this.prisma.projectIssue.findUnique({ where: { id: issueId } });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project issue not found');
    }
    return this.prisma.projectIssue.update({
      where: { id: issueId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.severity !== undefined ? { severity: dto.severity } : {}),
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        ...(dto.resolutionPlan !== undefined ? { resolutionPlan: dto.resolutionPlan } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { owner: { select: USER_MINI_SELECT } },
    });
  }

  async deleteIssue(projectId: string, issueId: string, actor: WorkUserContext) {
    await this.assertCanManage(projectId, actor);
    const existing = await this.prisma.projectIssue.findUnique({ where: { id: issueId } });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Project issue not found');
    }
    await this.prisma.projectIssue.delete({ where: { id: issueId } });
    return { deleted: true, id: issueId };
  }

  // ─── Baselines & Change Requests ───────────────────────────────────────────

  async listBaselines(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectBaseline.findMany({
      where: { projectId },
      include: { approvedBy: { select: USER_MINI_SELECT } },
      orderBy: { version: 'desc' },
    });
  }

  async createBaseline(
    projectId: string,
    dto: CreateProjectBaselineDto,
    actor: WorkUserContext,
  ) {
    const project = await this.assertCanManage(projectId, actor);
    const [milestones, latestCount] = await Promise.all([
      this.prisma.projectMilestone.findMany({
        where: { projectId },
        select: { id: true, title: true, dueDate: true, weight: true, status: true },
        orderBy: { orderIndex: 'asc' },
      }),
      this.prisma.projectBaseline.count({ where: { projectId } }),
    ]);

    return this.prisma.projectBaseline.create({
      data: {
        projectId,
        version: latestCount + 1,
        notes: dto.notes ?? null,
        approvedById: actor.userId,
        snapshotJson: {
          startDate: project.startDate,
          targetDate: project.targetDate,
          budget: project.budget !== null ? Number(project.budget) : null,
          milestones,
        },
      },
      include: { approvedBy: { select: USER_MINI_SELECT } },
    });
  }

  async listChangeRequests(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectChangeRequest.findMany({
      where: { projectId },
      include: {
        requestedBy: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createChangeRequest(
    projectId: string,
    dto: CreateChangeRequestDto,
    actor: WorkUserContext,
  ) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const changeCode = await this.numbering.next('PROJECT_CHANGE', undefined, {
      prefix: 'CR-',
      padding: 4,
    });
    return this.prisma.projectChangeRequest.create({
      data: {
        projectId,
        changeCode,
        type: dto.type,
        title: dto.title,
        description: dto.description,
        impactSummary: dto.impactSummary ?? null,
        requestedById: actor.userId,
      },
      include: { requestedBy: { select: USER_MINI_SELECT } },
    });
  }

  async decideChangeRequest(
    projectId: string,
    changeRequestId: string,
    dto: DecideChangeRequestDto,
    actor: WorkUserContext,
  ) {
    const project = await this.getProjectOrThrow(projectId);
    const canApprove = await this.workAccess.canApproveProject(actor, project);
    const canManage = await this.workAccess.canManageProject(actor, project);
    if (!canApprove && !canManage) {
      throw new ForbiddenError(
        'Only the Project Manager, Department Head, Sponsor, or Admin can decide change requests',
      );
    }

    const existing = await this.prisma.projectChangeRequest.findUnique({
      where: { id: changeRequestId },
    });
    if (!existing || existing.projectId !== projectId) {
      throw new NotFoundError('Change request not found');
    }
    if (existing.status !== 'PENDING') {
      throw new BadRequestError(`Change request is already ${existing.status.toLowerCase()}`);
    }

    const updated = await this.prisma.projectChangeRequest.update({
      where: { id: changeRequestId },
      data: {
        status: dto.decision,
        reviewerId: actor.userId,
        reviewComment: dto.reviewComment ?? null,
        reviewedAt: new Date(),
      },
      include: {
        requestedBy: { select: USER_MINI_SELECT },
        reviewer: { select: USER_MINI_SELECT },
      },
    });

    if (dto.decision === 'APPROVED') {
      await this.createBaseline(
        projectId,
        { notes: `Auto-snapshot from approved ${existing.changeCode}: ${existing.title}` },
        actor,
      );
    }

    return updated;
  }

  // ─── Project Closure Checklist ─────────────────────────────────────────────

  async getClosureRecord(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    await this.getProjectOrThrow(projectId);
    return this.prisma.projectClosureRecord.findUnique({
      where: { projectId },
      include: { confirmedBy: { select: USER_MINI_SELECT } },
    });
  }

  async upsertClosureRecord(
    projectId: string,
    dto: UpdateClosureChecklistDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    return this.prisma.projectClosureRecord.upsert({
      where: { projectId },
      update: {
        ...(dto.deliverablesConfirmed !== undefined
          ? { deliverablesConfirmed: dto.deliverablesConfirmed }
          : {}),
        ...(dto.criticalTasksApproved !== undefined
          ? { criticalTasksApproved: dto.criticalTasksApproved }
          : {}),
        ...(dto.issuesResolved !== undefined ? { issuesResolved: dto.issuesResolved } : {}),
        ...(dto.docsArchived !== undefined ? { docsArchived: dto.docsArchived } : {}),
        ...(dto.budgetReconciled !== undefined
          ? { budgetReconciled: dto.budgetReconciled }
          : {}),
        ...(dto.finalAcceptanceNote !== undefined
          ? { finalAcceptanceNote: dto.finalAcceptanceNote }
          : {}),
        ...(dto.lessonsLearned !== undefined ? { lessonsLearned: dto.lessonsLearned } : {}),
      },
      create: {
        projectId,
        deliverablesConfirmed: dto.deliverablesConfirmed ?? false,
        criticalTasksApproved: dto.criticalTasksApproved ?? false,
        issuesResolved: dto.issuesResolved ?? false,
        docsArchived: dto.docsArchived ?? false,
        budgetReconciled: dto.budgetReconciled ?? false,
        finalAcceptanceNote: dto.finalAcceptanceNote ?? null,
        lessonsLearned: dto.lessonsLearned ?? null,
      },
      include: { confirmedBy: { select: USER_MINI_SELECT } },
    });
  }

  async confirmProjectClosure(projectId: string, actor: WorkUserContext) {
    const project = await this.assertCanManage(projectId, actor);
    const record = await this.prisma.projectClosureRecord.findUnique({
      where: { projectId },
    });
    if (
      !record ||
      !record.deliverablesConfirmed ||
      !record.criticalTasksApproved ||
      !record.issuesResolved ||
      !record.docsArchived ||
      !record.budgetReconciled
    ) {
      throw new BadRequestError(
        'All 5 project closure checklist items must be confirmed before closing the project',
      );
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const closedRecord = await tx.projectClosureRecord.update({
        where: { projectId },
        data: { confirmedById: actor.userId, confirmedAt: now },
        include: { confirmedBy: { select: USER_MINI_SELECT } },
      });

      await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.COMPLETED,
          actualCompletionDate: now,
        },
      });

      await tx.projectAuditLog.create({
        data: {
          projectId,
          actorId: actor.userId,
          action: 'PROJECT_CLOSURE_CONFIRMED',
          fromStatus: project.status,
          toStatus: ProjectStatus.COMPLETED,
          reason: record.finalAcceptanceNote ?? 'Formal closure checklist confirmed',
        },
      });

      return closedRecord;
    });
  }

  // ─── Project Meetings & Action Items -> Tasks ──────────────────────────────

  async listMeetings(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.projectMeeting.findMany({
      where: { projectId },
      include: {
        actionItems: {
          include: {
            owner: { select: USER_MINI_SELECT },
            task: { select: { id: true, taskCode: true, name: true, status: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { scheduledAt: 'desc' },
    });
  }

  async createMeeting(
    projectId: string,
    dto: CreateProjectMeetingDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    return this.prisma.projectMeeting.create({
      data: {
        projectId,
        title: dto.title,
        scheduledAt: new Date(dto.scheduledAt),
        agenda: dto.agenda ?? null,
        minutes: dto.minutes ?? null,
        decisions: dto.decisions ?? null,
        actionItems: {
          create: dto.actionItems.map((ai) => ({
            title: ai.title,
            ownerId: ai.ownerId ?? null,
            dueDate: toUtcDate(ai.dueDate),
          })),
        },
      },
      include: {
        actionItems: {
          include: { owner: { select: USER_MINI_SELECT } },
        },
      },
    });
  }

  async convertActionItemToTask(
    projectId: string,
    meetingId: string,
    itemId: string,
    actor: WorkUserContext,
  ) {
    const project = await this.assertCanManage(projectId, actor);
    const item = await this.prisma.projectMeetingActionItem.findUnique({
      where: { id: itemId },
      include: { meeting: { select: { projectId: true } } },
    });
    if (!item || item.meetingId !== meetingId || item.meeting.projectId !== projectId) {
      throw new NotFoundError('Meeting action item not found');
    }
    if (item.taskId) {
      throw new BadRequestError('This action item has already been converted to a task');
    }

    return this.prisma.$transaction(async (tx) => {
      const taskCode = await this.numbering.next(`TASK_${project.code}`, tx, {
        prefix: `${project.code}-T`,
        padding: 4,
      });

      const task = await tx.projectTask.create({
        data: {
          projectId,
          taskCode,
          name: item.title,
          assigneeId: item.ownerId ?? null,
          reporterId: actor.userId,
          dueDate: item.dueDate,
          status: TaskStatus.READY,
        },
      });

      const updatedItem = await tx.projectMeetingActionItem.update({
        where: { id: itemId },
        data: { taskId: task.id, status: 'CONVERTED' },
        include: {
          owner: { select: USER_MINI_SELECT },
          task: { select: { id: true, taskCode: true, name: true, status: true } },
        },
      });

      return updatedItem;
    });
  }

  // ─── Phase 6: Sprints, Gantt / Timeline, & Delivery Reports ────────────────

  async listSprints(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    return this.prisma.sprint.findMany({
      where: { projectId },
      include: {
        team: { select: { id: true, code: true, name: true } },
        tasks: {
          where: { isActive: true },
          select: { id: true, taskCode: true, name: true, status: true, storyPoints: true, priority: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async createSprint(projectId: string, dto: CreateSprintDto, actor: WorkUserContext) {
    await this.assertCanManage(projectId, actor);
    return this.prisma.sprint.create({
      data: {
        projectId,
        teamId: dto.teamId ?? null,
        name: dto.name,
        goal: dto.goal ?? null,
        startDate: toUtcDate(dto.startDate),
        endDate: toUtcDate(dto.endDate),
      },
    });
  }

  async updateSprint(
    projectId: string,
    sprintId: string,
    dto: UpdateSprintDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    const sprint = await this.prisma.sprint.findUnique({ where: { id: sprintId } });
    if (!sprint || sprint.projectId !== projectId) {
      throw new NotFoundError('Sprint not found');
    }

    return this.prisma.$transaction(async (tx) => {
      let velocityPoints = sprint.velocityPoints;
      if (dto.status === 'COMPLETED') {
        const sprintTasks = await tx.projectTask.findMany({
          where: { sprintId, isActive: true },
          select: { id: true, status: true, storyPoints: true },
        });
        velocityPoints = sprintTasks
          .filter((t) => t.status === TaskStatus.APPROVED)
          .reduce((s, t) => s + (t.storyPoints ?? 0), 0);

        const incompleteIds = sprintTasks
          .filter((t) => t.status !== TaskStatus.APPROVED && t.status !== TaskStatus.CANCELLED)
          .map((t) => t.id);

        if (incompleteIds.length > 0) {
          await tx.projectTask.updateMany({
            where: { id: { in: incompleteIds } },
            data: { sprintId: dto.carryOverToSprintId ?? null },
          });
        }
      }

      return tx.sprint.update({
        where: { id: sprintId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.goal !== undefined ? { goal: dto.goal } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.startDate !== undefined ? { startDate: toUtcDate(dto.startDate) } : {}),
          ...(dto.endDate !== undefined ? { endDate: toUtcDate(dto.endDate) } : {}),
          ...(dto.retrospectiveNotes !== undefined
            ? { retrospectiveNotes: dto.retrospectiveNotes }
            : {}),
          ...(velocityPoints !== null ? { velocityPoints } : {}),
        },
      });
    });
  }

  async assignTasksToSprint(
    projectId: string,
    sprintId: string,
    dto: AssignSprintTasksDto,
    actor: WorkUserContext,
  ) {
    await this.assertCanManage(projectId, actor);
    const sprint = await this.prisma.sprint.findUnique({ where: { id: sprintId } });
    if (!sprint || sprint.projectId !== projectId) {
      throw new NotFoundError('Sprint not found');
    }

    const res = await this.prisma.projectTask.updateMany({
      where: { id: { in: dto.taskIds }, projectId, isActive: true },
      data: { sprintId },
    });
    return { assigned: res.count, sprintId };
  }

  async getProjectGantt(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const [milestones, tasks, dependencies] = await Promise.all([
      this.prisma.projectMilestone.findMany({
        where: { projectId },
        select: {
          id: true,
          title: true,
          plannedDate: true,
          dueDate: true,
          actualDate: true,
          status: true,
          weight: true,
        },
        orderBy: [{ orderIndex: 'asc' }, { dueDate: 'asc' }],
      }),
      this.prisma.projectTask.findMany({
        where: { projectId, isActive: true, parentTaskId: null },
        select: {
          id: true,
          taskCode: true,
          name: true,
          status: true,
          priority: true,
          startDate: true,
          dueDate: true,
          progressPercent: true,
          milestoneId: true,
          assignee: { select: { id: true, name: true } },
        },
        orderBy: [{ startDate: 'asc' }, { dueDate: 'asc' }],
      }),
      this.prisma.taskDependency.findMany({
        where: { task: { projectId } },
        select: { id: true, taskId: true, dependsOnTaskId: true, type: true },
      }),
    ]);

    return { milestones, tasks, dependencies };
  }

  async getDeliveryReport(projectId: string, actor: WorkUserContext) {
    await this.workScope.assertCanViewProject(projectId, actor);
    const today = new Date();

    const [tasks, milestones, reviews] = await Promise.all([
      this.prisma.projectTask.findMany({
        where: { projectId, isActive: true, status: { not: TaskStatus.CANCELLED } },
        select: {
          id: true,
          status: true,
          dueDate: true,
          estimatedHours: true,
          actualHours: true,
        },
      }),
      this.prisma.projectMilestone.findMany({
        where: { projectId },
        select: { status: true, dueDate: true, actualDate: true, completedAt: true },
      }),
      this.prisma.taskReview.findMany({
        where: { task: { projectId } },
        select: { decision: true, submittedAt: true, decidedAt: true },
      }),
    ]);

    const plannedHours = tasks.reduce((s, t) => s + Number(t.estimatedHours ?? 0), 0);
    const actualHours = tasks.reduce((s, t) => s + Number(t.actualHours ?? 0), 0);
    const approvedCount = tasks.filter((t) => t.status === TaskStatus.APPROVED).length;
    const completionRate = tasks.length > 0 ? Math.round((approvedCount / tasks.length) * 100) : 0;
    const overdueTasksCount = tasks.filter(
      (t) => t.dueDate && t.dueDate < today && t.status !== TaskStatus.APPROVED,
    ).length;

    const decidedReviews = reviews.filter((r) => r.decidedAt !== null);
    const reworkCount = decidedReviews.filter((r) => r.decision === 'CHANGES_REQUESTED').length;
    const reworkRate =
      decidedReviews.length > 0 ? Math.round((reworkCount / decidedReviews.length) * 100) : 0;

    const turnaroundHours = decidedReviews.map(
      (r) => (r.decidedAt!.getTime() - r.submittedAt.getTime()) / (1000 * 60 * 60),
    );
    const avgReviewTurnaroundHours =
      turnaroundHours.length > 0
        ? Math.round(
            (turnaroundHours.reduce((s, h) => s + h, 0) / turnaroundHours.length) * 10,
          ) / 10
        : 0;

    const completedMilestones = milestones.filter(
      (m) => m.status === MilestoneStatus.COMPLETED && m.dueDate,
    );
    const onTimeMilestones = completedMilestones.filter((m) => {
      const doneAt = m.actualDate ?? m.completedAt;
      return doneAt ? doneAt <= m.dueDate! : false;
    }).length;
    const milestoneOnTimeRate =
      completedMilestones.length > 0
        ? Math.round((onTimeMilestones / completedMilestones.length) * 100)
        : 100;

    return {
      plannedHours,
      actualHours,
      totalTasks: tasks.length,
      approvedTasks: approvedCount,
      completionRate,
      overdueTasksCount,
      totalReviewRounds: decidedReviews.length,
      reworkRate,
      avgReviewTurnaroundHours,
      milestoneOnTimeRate,
    };
  }
}
