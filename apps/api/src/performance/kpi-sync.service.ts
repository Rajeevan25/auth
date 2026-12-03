import { Injectable } from '@nestjs/common';
import { KpiDataSource, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  computeKpiAchievement,
  deriveKpiStatus,
} from './performance.service';

@Injectable()
export class KpiSyncService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Computes a live actualValue from operational HRM/Work Management tables
   * for a given KPI based on its dataSource and parent goal's scope.
   */
  async computeLiveValue(kpi: {
    id: string;
    name: string;
    dataSource: KpiDataSource;
    measurementType: string;
    goal: {
      level: string;
      employeeId: string | null;
      teamId: string | null;
      projectId: string | null;
      departmentId: string | null;
    };
  }): Promise<number | null> {
    const { goal } = kpi;
    const lowerName = kpi.name.toLowerCase();

    if (kpi.dataSource === 'TASK_MANAGEMENT') {
      const taskWhere: Prisma.ProjectTaskWhereInput = {
        isActive: true,
        status: { not: 'CANCELLED' },
        ...(goal.level === 'EMPLOYEE' && goal.employeeId
          ? { assigneeId: goal.employeeId }
          : {}),
        ...(goal.level === 'TEAM' && goal.teamId
          ? { teamId: goal.teamId }
          : {}),
        ...(goal.level === 'PROJECT' && goal.projectId
          ? { projectId: goal.projectId }
          : {}),
        ...(goal.level === 'DEPARTMENT' && goal.departmentId
          ? { project: { owningDepartmentId: goal.departmentId } }
          : {}),
      };

      const tasks = await this.prisma.projectTask.findMany({
        where: taskWhere,
        select: { status: true, dueDate: true, completedAt: true },
      });

      if (tasks.length === 0) return 0;
      const completed = tasks.filter((t) => t.status === 'COMPLETED');

      if (kpi.measurementType === 'NUMBER') {
        return completed.length;
      }

      if (lowerName.includes('on-time') || lowerName.includes('on time')) {
        const withDue = completed.filter((t) => t.dueDate && t.completedAt);
        if (withDue.length === 0) {
          return Math.round((completed.length / tasks.length) * 100);
        }
        const onTime = withDue.filter(
          (t) => t.completedAt!.getTime() <= t.dueDate!.getTime() + 86400000,
        ).length;
        return Math.round((onTime / withDue.length) * 100);
      }

      return Math.round((completed.length / tasks.length) * 100);
    }

    if (kpi.dataSource === 'PROJECT_MILESTONES') {
      const milestoneWhere: Prisma.ProjectMilestoneWhereInput = {
        ...(goal.projectId ? { projectId: goal.projectId } : {}),
        ...(goal.departmentId
          ? { project: { owningDepartmentId: goal.departmentId } }
          : {}),
      };

      const milestones = await this.prisma.projectMilestone.findMany({
        where: milestoneWhere,
        select: { status: true },
      });
      if (milestones.length === 0) return 0;
      const achieved = milestones.filter((m) => m.status === 'COMPLETED').length;
      if (kpi.measurementType === 'NUMBER' || kpi.measurementType === 'MILESTONE') {
        return achieved;
      }
      return Math.round((achieved / milestones.length) * 100);
    }

    if (kpi.dataSource === 'PROJECT_BUDGET') {
      const projectWhere: Prisma.ProjectWhereInput = {
        isActive: true,
        budget: { not: null },
        ...(goal.projectId ? { id: goal.projectId } : {}),
        ...(goal.departmentId ? { owningDepartmentId: goal.departmentId } : {}),
      };
      const projects = await this.prisma.project.findMany({
        where: projectWhere,
        select: { budget: true, spentBudget: true },
      });
      const totalBudget = projects.reduce(
        (s, p) => s + Number(p.budget ?? 0),
        0,
      );
      const totalSpent = projects.reduce(
        (s, p) => s + Number(p.spentBudget ?? 0),
        0,
      );
      if (totalBudget <= 0) return 0;
      return Math.round((totalSpent / totalBudget) * 100);
    }

    if (kpi.dataSource === 'TIMESHEET') {
      const entryWhere: Prisma.TimeEntryWhereInput = {
        ...(goal.employeeId ? { userId: goal.employeeId } : {}),
        ...(goal.projectId ? { projectId: goal.projectId } : {}),
      };
      const agg = await this.prisma.timeEntry.aggregate({
        where: entryWhere,
        _sum: { totalMinutes: true },
      });
      return Math.round((Number(agg._sum?.totalMinutes ?? 0) / 60) * 100) / 100;
    }

    if (kpi.dataSource === 'ATTENDANCE') {
      const attWhere: Prisma.AttendanceRecordWhereInput = {
        ...(goal.employeeId ? { userId: goal.employeeId } : {}),
        ...(goal.departmentId
          ? { user: { departmentId: goal.departmentId } }
          : {}),
      };
      const records = await this.prisma.attendanceRecord.findMany({
        where: attWhere,
        select: { status: true },
        take: 100,
        orderBy: { workDate: 'desc' },
      });
      if (records.length === 0) return 0;
      const present = records.filter(
        (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY',
      ).length;
      return Math.round((present / records.length) * 100);
    }

    if (kpi.dataSource === 'FEEDBACK_360' && goal.employeeId) {
      const responses = await this.prisma.feedbackResponse.findMany({
        where: { request: { subjectUserId: goal.employeeId } },
        select: { overallRating: true },
      });
      if (responses.length === 0) return null;
      const avg =
        responses.reduce(
          (s: number, r: { overallRating: unknown }) =>
            s + Number(r.overallRating),
          0,
        ) / responses.length;
      return Math.round(avg * 100) / 100;
    }

    return null;
  }

  /**
   * Syncs all non-MANUAL KPIs (or a single KPI) and records KpiEntry snapshots.
   */
  async syncKpis(actorUserId: string, kpiId?: string) {
    const kpis = await this.prisma.kpiDefinition.findMany({
      where: {
        isActive: true,
        dataSource: { not: 'MANUAL' },
        ...(kpiId ? { id: kpiId } : {}),
      },
      include: {
        goal: {
          select: {
            id: true,
            level: true,
            employeeId: true,
            teamId: true,
            projectId: true,
            departmentId: true,
          },
        },
      },
    });

    let syncedCount = 0;
    const touchedGoalIds = new Set<string>();

    for (const kpi of kpis) {
      const liveValue = await this.computeLiveValue(kpi);
      if (liveValue === null) continue;

      const achievement = computeKpiAchievement(
        Number(kpi.targetValue),
        liveValue,
        kpi.direction,
        kpi.measurementType,
      );
      const status = deriveKpiStatus(achievement);

      await this.prisma.$transaction([
        this.prisma.kpiDefinition.update({
          where: { id: kpi.id },
          data: { actualValue: liveValue, status },
        }),
        this.prisma.kpiEntry.create({
          data: {
            kpiId: kpi.id,
            value: liveValue,
            note: `Auto-synced from ${kpi.dataSource}`,
            recordedById: actorUserId,
            isAutoSynced: true,
          },
        }),
      ]);

      touchedGoalIds.add(kpi.goalId);
      syncedCount++;
    }

    return { syncedCount, touchedGoalIds: Array.from(touchedGoalIds) };
  }
}
