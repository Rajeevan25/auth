import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AccrualType, EmploymentStatus, ExitCaseStatus, UserRole } from '@prisma/client';
import { NotificationsService } from '../platform/notifications/notifications.service';
import { SchedulerService } from '../platform/scheduler/scheduler.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LifecycleAutomationService implements OnModuleInit {
  private readonly logger = new Logger(LifecycleAutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: SchedulerService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'hr.lwd-auto-deactivation',
      intervalMs: 60 * 60 * 1000, // Hourly
      handler: () => this.runLwdAutoDeactivation().then(() => undefined),
    });

    this.scheduler.registerJob({
      name: 'hr.probation-alerts',
      intervalMs: 6 * 60 * 60 * 1000, // Every 6 hours
      handler: () => this.runProbationDueAlerts().then(() => undefined),
    });

    this.scheduler.registerJob({
      name: 'hr.leave-monthly-accrual',
      intervalMs: 24 * 60 * 60 * 1000, // Daily
      handler: () => this.runMonthlyLeaveAccrual().then(() => undefined),
    });
  }

  /**
   * Automatically deactivates user accounts and revokes refresh tokens once their
   * approved Last Working Day (or profile exitDate) has passed.
   */
  async runLwdAutoDeactivation(now = new Date()): Promise<{ deactivated: number }> {
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const [exitCases, exitedProfiles] = await Promise.all([
      this.prisma.exitCase.findMany({
        where: {
          approvedLwd: { lt: todayUtc },
          status: {
            in: [
              ExitCaseStatus.CLEARANCE,
              ExitCaseStatus.SETTLEMENT,
              ExitCaseStatus.READY_TO_CLOSE,
              ExitCaseStatus.CLOSED,
            ],
          },
        },
        select: { employeeId: true, caseNumber: true, approvedLwd: true },
      }),
      this.prisma.userProfile.findMany({
        where: {
          exitDate: { lt: todayUtc },
          user: { isActive: true },
        },
        select: { userId: true, exitDate: true },
      }),
    ]);

    const userIds = Array.from(
      new Set([
        ...exitCases.map((e) => e.employeeId),
        ...exitedProfiles.map((p) => p.userId),
      ]),
    );

    if (userIds.length === 0) return { deactivated: 0 };

    await this.prisma.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: { id: { in: userIds }, isActive: true },
        data: { isActive: false },
      });

      await tx.refreshToken.updateMany({
        where: { userId: { in: userIds }, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.auditLog.createMany({
        data: userIds.map((uid) => ({
          action: 'AUTO_LWD_DEACTIVATION',
          entityType: 'User',
          entityId: uid,
          metadataJson: { triggeredAt: now.toISOString() },
        })),
      });
    });

    this.logger.log(`Auto-deactivated ${userIds.length} user(s) past Last Working Day`);
    return { deactivated: userIds.length };
  }

  /**
   * Alerts managers and HR when an active employee's probation end date is within 7 days.
   */
  async runProbationDueAlerts(now = new Date()): Promise<{ alerted: number }> {
    const sevenDaysAhead = new Date(now.getTime() + 7 * 86_400_000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);

    const dueProfiles = await this.prisma.userProfile.findMany({
      where: {
        employmentStatus: EmploymentStatus.PROBATION,
        probationEndDate: { lte: sevenDaysAhead },
        user: { isActive: true },
      },
      include: {
        user: { select: { id: true, name: true, managerId: true } },
      },
    });

    if (dueProfiles.length === 0) return { alerted: 0 };

    const hrManagers = await this.prisma.user.findMany({
      where: { role: UserRole.HR_MANAGER, isActive: true },
      select: { id: true },
    });
    const hrIds = hrManagers.map((h) => h.id);

    let alerted = 0;
    for (const profile of dueProfiles) {
      const existingAlert = await this.prisma.notification.findFirst({
        where: {
          type: 'PROBATION_DUE_ALERT',
          entityId: profile.userId,
          createdAt: { gte: sevenDaysAgo },
        },
      });
      if (existingAlert) continue;

      const recipients = [
        ...(profile.user.managerId ? [profile.user.managerId] : []),
        ...hrIds,
      ];
      if (recipients.length === 0) continue;

      const endStr = profile.probationEndDate
        ? profile.probationEndDate.toISOString().slice(0, 10)
        : 'soon';

      await this.notifications.notify({
        userIds: recipients,
        type: 'PROBATION_DUE_ALERT',
        title: `Probation Review Due: ${profile.user.name}`,
        body: `${profile.user.name}'s probation period ends on ${endStr}. Please submit confirmation or extension.`,
        linkUrl: '/hr/lifecycle/probation',
        entityType: 'User',
        entityId: profile.userId,
      });
      alerted += 1;
    }

    return { alerted };
  }

  /**
   * Credits monthly leave accruals idempotently per (employeeId, leaveTypeId, year)
   * using LeaveBalance.lastAccrualKey = "YYYY-MM".
   */
  async runMonthlyLeaveAccrual(now = new Date()): Promise<{ credited: number }> {
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const dayOfMonth = now.getUTCDate();
    const accrualKey = `${year}-${String(month).padStart(2, '0')}`;

    const policies = await this.prisma.leavePolicy.findMany({
      where: {
        isActive: true,
        accrualType: AccrualType.MONTHLY,
        accrualDayOfMonth: { lte: dayOfMonth },
      },
    });

    if (policies.length === 0) return { credited: 0 };

    const activeUsers = await this.prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        designationId: true,
        profile: { select: { employmentType: true } },
      },
    });

    let credited = 0;
    for (const policy of policies) {
      const monthlyIncrement = Math.round((Number(policy.annualQuota) / 12) * 100) / 100;
      if (monthlyIncrement <= 0) continue;

      for (const user of activeUsers) {
        if (policy.designationId && user.designationId !== policy.designationId) continue;
        if (
          policy.employmentType &&
          user.profile?.employmentType !== policy.employmentType
        ) {
          continue;
        }

        const existing = await this.prisma.leaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: user.id,
              leaveTypeId: policy.leaveTypeId,
              year,
            },
          },
        });

        if (existing?.lastAccrualKey === accrualKey) continue;

        if (existing) {
          await this.prisma.leaveBalance.update({
            where: { id: existing.id },
            data: {
              accrued: { increment: monthlyIncrement },
              lastAccrualKey: accrualKey,
            },
          });
        } else {
          await this.prisma.leaveBalance.create({
            data: {
              employeeId: user.id,
              leaveTypeId: policy.leaveTypeId,
              year,
              accrued: monthlyIncrement,
              lastAccrualKey: accrualKey,
            },
          });
        }
        credited += 1;
      }
    }

    return { credited };
  }
}
