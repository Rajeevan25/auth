import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  ApplicationStatus,
  InterviewStatus,
  OfferStatus,
  Prisma,
  UserRole,
  VacancyStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateExpenseDto,
  ListExpensesQueryDto,
  UpdateRetentionConfigDto,
} from './dto/recruitment-phase5.dto';
import { RecruitmentActor } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

const ANALYTICS_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.FINANCE_MANAGER,
]);

const HR_ADMIN_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
]);

@Injectable()
export class RecruitmentPhase5Service {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: RecruitmentStorageService,
  ) {}

  private assertAnalyticsAccess(actor: RecruitmentActor): void {
    if (!ANALYTICS_ROLES.has(actor.role)) {
      throw new ForbiddenException('You are not authorized to view recruitment analytics');
    }
  }

  private assertHrAdmin(actor: RecruitmentActor): void {
    if (!HR_ADMIN_ROLES.has(actor.role)) {
      throw new ForbiddenException('Only HR administrators can perform this action');
    }
  }

  // ─── Executive Analytics ────────────────────────────────────────────────────

  async getAnalytics(actor: RecruitmentActor) {
    this.assertAnalyticsAccess(actor);

    const [
      positions,
      vacancies,
      applications,
      interviews,
      offers,
      expenses,
      departments,
      interviewers,
    ] = await Promise.all([
      this.prisma.position.findMany({
        select: {
          departmentId: true,
          approvedHeadcount: true,
          filledHeadcount: true,
          reservedHeadcount: true,
        },
      }),
      this.prisma.jobVacancy.findMany({
        select: {
          id: true,
          departmentId: true,
          status: true,
          publishedAt: true,
        },
      }),
      this.prisma.application.findMany({
        select: {
          id: true,
          source: true,
          status: true,
          appliedAt: true,
          vacancy: { select: { departmentId: true, publishedAt: true } },
        },
      }),
      this.prisma.interview.findMany({
        select: { status: true },
      }),
      this.prisma.offer.findMany({
        select: {
          status: true,
          acceptedAt: true,
          application: {
            select: {
              appliedAt: true,
              vacancy: { select: { publishedAt: true } },
            },
          },
        },
      }),
      this.prisma.recruitmentExpense.findMany({
        select: { amount: true, currency: true, category: true },
      }),
      this.prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      }),
      this.prisma.interviewerProfile.findMany({
        where: { isActive: true },
        include: {
          user: { select: { name: true } },
          assignments: {
            include: { evaluation: { select: { id: true } } },
          },
        },
      }),
    ]);

    const openVacancies = vacancies.filter(
      (v) => v.status === VacancyStatus.PUBLISHED,
    ).length;
    const approvedHeadcount = positions.reduce(
      (s, p) => s + p.approvedHeadcount,
      0,
    );
    const filledHeadcount = positions.reduce(
      (s, p) => s + p.filledHeadcount,
      0,
    );

    const applicationsReceived = applications.length;
    const shortlistedSet = new Set<ApplicationStatus>([
      'SHORTLISTED',
      'ASSESSMENT_PENDING',
      'ASSESSMENT_COMPLETED',
      'INTERVIEW_SCHEDULED',
      'INTERVIEW_IN_PROGRESS',
      'INTERVIEW_PASSED',
      'FINAL_REVIEW',
      'SELECTED',
      'OFFER_PREPARATION',
      'OFFER_SENT',
      'OFFER_ACCEPTED',
      'HIRED',
    ]);
    const shortlistedCount = applications.filter((a) =>
      shortlistedSet.has(a.status),
    ).length;

    const interviewsScheduled = interviews.filter(
      (i) => i.status !== InterviewStatus.CANCELLED,
    ).length;
    const interviewsCompleted = interviews.filter(
      (i) => i.status === InterviewStatus.COMPLETED,
    ).length;

    const offersIssued = offers.filter((o) =>
      ['SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'].includes(o.status),
    ).length;
    const acceptedOffers = offers.filter(
      (o) => o.status === OfferStatus.ACCEPTED,
    );
    const respondedOffers = offers.filter((o) =>
      ['ACCEPTED', 'DECLINED'].includes(o.status),
    ).length;

    const offersAccepted = acceptedOffers.length;
    const offerAcceptanceRate =
      respondedOffers > 0
        ? Number(((offersAccepted / respondedOffers) * 100).toFixed(1))
        : 0;

    const hiredCount = applications.filter(
      (a) => a.status === ApplicationStatus.HIRED,
    ).length;
    const hiringRate =
      applicationsReceived > 0
        ? Number(((hiredCount / applicationsReceived) * 100).toFixed(1))
        : 0;

    // Time to Hire: application.appliedAt -> offer.acceptedAt (days)
    const timeToHireDaysList = acceptedOffers
      .filter((o) => o.acceptedAt != null)
      .map(
        (o) =>
          (o.acceptedAt!.getTime() - o.application.appliedAt.getTime()) /
          86_400_000,
      )
      .filter((d) => d >= 0);

    const avgTimeToHireDays =
      timeToHireDaysList.length > 0
        ? Number(
            (
              timeToHireDaysList.reduce((a, b) => a + b, 0) /
              timeToHireDaysList.length
            ).toFixed(1),
          )
        : 0;

    // Time to Fill: vacancy.publishedAt -> offer.acceptedAt (days)
    const timeToFillDaysList = acceptedOffers
      .filter(
        (o) => o.acceptedAt != null && o.application.vacancy.publishedAt != null,
      )
      .map(
        (o) =>
          (o.acceptedAt!.getTime() -
            o.application.vacancy.publishedAt!.getTime()) /
          86_400_000,
      )
      .filter((d) => d >= 0);

    const avgTimeToFillDays =
      timeToFillDaysList.length > 0
        ? Number(
            (
              timeToFillDaysList.reduce((a, b) => a + b, 0) /
              timeToFillDaysList.length
            ).toFixed(1),
          )
        : 0;

    const totalRecruitmentCost = expenses.reduce(
      (sum, e) => sum + Number(e.amount),
      0,
    );
    const costPerHire =
      hiredCount > 0
        ? Number((totalRecruitmentCost / hiredCount).toFixed(2))
        : 0;

    // Funnel counts by status
    const funnelMap = new Map<string, number>();
    for (const app of applications) {
      funnelMap.set(app.status, (funnelMap.get(app.status) ?? 0) + 1);
    }
    const funnel = Array.from(funnelMap.entries()).map(([status, count]) => ({
      status,
      count,
    }));

    // Source effectiveness
    const sourceMap = new Map<
      string,
      { applications: number; shortlisted: number; hired: number }
    >();
    for (const app of applications) {
      const entry = sourceMap.get(app.source) ?? {
        applications: 0,
        shortlisted: 0,
        hired: 0,
      };
      entry.applications += 1;
      if (shortlistedSet.has(app.status)) entry.shortlisted += 1;
      if (app.status === ApplicationStatus.HIRED) entry.hired += 1;
      sourceMap.set(app.source, entry);
    }
    const sourceEffectiveness = Array.from(sourceMap.entries()).map(
      ([source, stats]) => ({
        source,
        ...stats,
        hireConversionPct:
          stats.applications > 0
            ? Number(((stats.hired / stats.applications) * 100).toFixed(1))
            : 0,
      }),
    );

    // Department hiring plan vs actual
    const departmentReport = departments.map((d) => {
      const deptPositions = positions.filter((p) => p.departmentId === d.id);
      const deptOpenVacancies = vacancies.filter(
        (v) => v.departmentId === d.id && v.status === VacancyStatus.PUBLISHED,
      ).length;
      const deptHires = applications.filter(
        (a) =>
          a.vacancy.departmentId === d.id &&
          a.status === ApplicationStatus.HIRED,
      ).length;
      return {
        departmentId: d.id,
        departmentName: d.name,
        approvedHeadcount: deptPositions.reduce(
          (s, p) => s + p.approvedHeadcount,
          0,
        ),
        filledHeadcount: deptPositions.reduce(
          (s, p) => s + p.filledHeadcount,
          0,
        ),
        openVacancies: deptOpenVacancies,
        hiresRecorded: deptHires,
      };
    });

    // Interviewer workload
    const interviewerWorkload = interviewers.map((iv) => ({
      interviewerId: iv.id,
      name: iv.user?.name ?? iv.externalName ?? 'Interviewer',
      weeklyCapacity: iv.weeklyCapacity,
      assignedInterviews: iv.assignments.length,
      completedEvaluations: iv.assignments.filter((a) => a.evaluation != null)
        .length,
    }));

    return {
      kpis: {
        openVacancies,
        approvedHeadcount,
        filledHeadcount,
        applicationsReceived,
        shortlistedCount,
        interviewsScheduled,
        interviewsCompleted,
        offersIssued,
        offersAccepted,
        offerAcceptanceRate,
        hiredCount,
        hiringRate,
        avgTimeToHireDays,
        avgTimeToFillDays,
        totalRecruitmentCost,
        costPerHire,
      },
      funnel,
      sourceEffectiveness,
      departmentReport,
      interviewerWorkload,
    };
  }

  // ─── Recruitment Expenses ───────────────────────────────────────────────────

  async listExpenses(actor: RecruitmentActor, query: ListExpensesQueryDto) {
    this.assertAnalyticsAccess(actor);
    return this.prisma.recruitmentExpense.findMany({
      where: {
        ...(query.category ? { category: query.category } : {}),
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      },
      include: {
        recordedBy: { select: { id: true, name: true } },
      },
      orderBy: { incurredAt: 'desc' },
    });
  }

  async createExpense(actor: RecruitmentActor, dto: CreateExpenseDto) {
    this.assertAnalyticsAccess(actor);
    const count = await this.prisma.recruitmentExpense.count();
    const expenseCode = `EXP-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    return this.prisma.recruitmentExpense.create({
      data: {
        expenseCode,
        vacancyId: dto.vacancyId ?? null,
        departmentId: dto.departmentId ?? null,
        applicationId: dto.applicationId ?? null,
        category: dto.category,
        description: dto.description,
        amount: dto.amount,
        currency: dto.currency.toUpperCase(),
        incurredAt: new Date(dto.incurredAt),
        recordedById: actor.userId,
      },
    });
  }

  // ─── Data Retention & Anonymization ─────────────────────────────────────────

  async getRetentionConfig() {
    const existing = await this.prisma.recruitmentRetentionConfig.findUnique({
      where: { name: 'DEFAULT' },
    });
    return (
      existing ?? {
        name: 'DEFAULT',
        rejectedRetentionDays: 365,
        withdrawnRetentionDays: 180,
        autoAnonymizeEnabled: false,
      }
    );
  }

  async updateRetentionConfig(
    actor: RecruitmentActor,
    dto: UpdateRetentionConfigDto,
  ) {
    this.assertHrAdmin(actor);
    return this.prisma.recruitmentRetentionConfig.upsert({
      where: { name: 'DEFAULT' },
      create: {
        name: 'DEFAULT',
        rejectedRetentionDays: dto.rejectedRetentionDays,
        withdrawnRetentionDays: dto.withdrawnRetentionDays,
        autoAnonymizeEnabled: dto.autoAnonymizeEnabled,
        updatedById: actor.userId,
      },
      update: {
        rejectedRetentionDays: dto.rejectedRetentionDays,
        withdrawnRetentionDays: dto.withdrawnRetentionDays,
        autoAnonymizeEnabled: dto.autoAnonymizeEnabled,
        updatedById: actor.userId,
      },
    });
  }

  async runRetentionAnonymization(actor: RecruitmentActor) {
    this.assertHrAdmin(actor);
    const config = await this.getRetentionConfig();

    const rejectedCutoff = new Date(
      Date.now() - config.rejectedRetentionDays * 86_400_000,
    );

    const candidates = await this.prisma.candidate.findMany({
      where: {
        anonymizedAt: null,
        applications: {
          every: {
            status: { in: [ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN] },
            updatedAt: { lt: rejectedCutoff },
          },
          some: {},
        },
      },
      include: { documents: true },
    });

    let anonymizedCount = 0;
    for (const c of candidates) {
      for (const doc of c.documents) {
        await this.storageService.deleteFile(doc.storageKey);
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.candidateDocument.deleteMany({ where: { candidateId: c.id } });
        await tx.candidateAccessToken.updateMany({
          where: { candidateId: c.id },
          data: { revokedAt: new Date() },
        });
        await tx.candidate.update({
          where: { id: c.id },
          data: {
            fullName: 'Anonymized Candidate',
            email: `anonymized-${c.id}@redacted.local`,
            normalizedEmail: `anonymized-${c.id}@redacted.local`,
            phone: null,
            location: null,
            currentSalary: null,
            expectedSalary: null,
            skills: [],
            tags: [],
            anonymizedAt: new Date(),
          },
        });
      });

      anonymizedCount += 1;
    }

    await this.prisma.recruitmentAuditLog.create({
      data: {
        entityType: 'RetentionPolicy',
        entityId: 'DEFAULT',
        action: 'ANONYMIZATION_RUN',
        actorId: actor.userId,
        actorRole: actor.role,
        metadata: { anonymizedCount } as unknown as Prisma.InputJsonValue,
      },
    });

    return { anonymizedCount };
  }
}
