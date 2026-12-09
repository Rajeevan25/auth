import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class EngagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listSurveys(activeOnly = false, employeeId?: string) {
    const surveys = await this.prisma.engagementSurvey.findMany({
      where: activeOnly ? { status: 'ACTIVE' } : undefined,
      include: {
        questions: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { participations: true, actionPlans: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!employeeId) return surveys;

    const myParticipations = await this.prisma.engagementSurveyParticipation.findMany({
      where: { employeeId },
      select: { surveyId: true },
    });
    const participatedSet = new Set(myParticipations.map((p) => p.surveyId));

    return surveys.map((s) => ({
      ...s,
      hasResponded: participatedSet.has(s.id),
    }));
  }

  async createSurvey(
    actorId: string,
    dto: {
      title: string;
      description?: string;
      surveyType?: string;
      isAnonymous?: boolean;
      minGroupSize?: number;
      publishNow?: boolean;
      questions?: Array<{
        questionText: string;
        questionType?: string;
        options?: string[];
        isRequired?: boolean;
      }>;
    },
  ) {
    if (!dto.title?.trim()) {
      throw new BadRequestException('Survey title is required');
    }

    const status = dto.publishNow ? 'ACTIVE' : 'DRAFT';
    const survey = await this.prisma.engagementSurvey.create({
      data: {
        title: dto.title.trim(),
        description: dto.description ?? null,
        surveyType: dto.surveyType ?? 'PULSE',
        isAnonymous: dto.isAnonymous ?? true,
        minGroupSize: dto.minGroupSize ?? 5,
        status,
        opensAt: dto.publishNow ? new Date() : null,
        createdById: actorId,
        questions: dto.questions?.length
          ? {
              create: dto.questions.map((q, idx) => ({
                sortOrder: idx + 1,
                questionText: q.questionText.trim(),
                questionType: q.questionType ?? 'LIKERT',
                options: q.options ?? undefined,
                isRequired: q.isRequired ?? true,
              })),
            }
          : undefined,
      },
      include: { questions: true },
    });

    if (status === 'ACTIVE') {
      const users = await this.prisma.user.findMany({
        where: { isActive: true },
        select: { id: true },
        take: 200,
      });
      await this.notifications.notify({
        userIds: users.map((u) => u.id),
        type: 'SURVEY_LAUNCHED',
        title: `New Survey: ${survey.title}`,
        body: survey.isAnonymous
          ? 'Your feedback is anonymous. Share your thoughts!'
          : 'Please complete this engagement survey.',
        linkUrl: '/me/engagement',
        entityType: 'ENGAGEMENT_SURVEY',
        entityId: survey.id,
      });
    }

    return survey;
  }

  async submitResponse(
    surveyId: string,
    employeeId: string,
    dto: { npsScore?: number; answers: Record<string, unknown>; departmentName?: string },
  ) {
    const survey = await this.prisma.engagementSurvey.findUnique({
      where: { id: surveyId },
    });
    if (!survey || survey.status !== 'ACTIVE') {
      throw new BadRequestException('Survey is not active');
    }

    const existing = await this.prisma.engagementSurveyParticipation.findUnique({
      where: { surveyId_employeeId: { surveyId, employeeId } },
    });
    if (existing) {
      throw new BadRequestException('You have already submitted this survey');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.engagementSurveyParticipation.create({
        data: { surveyId, employeeId },
      });

      await tx.engagementSurveyResponse.create({
        data: {
          surveyId,
          // Strictly omit employeeId when anonymous
          employeeId: survey.isAnonymous ? null : employeeId,
          departmentName: dto.departmentName ?? null,
          npsScore: dto.npsScore ?? null,
          answers: dto.answers as object,
        },
      });
    });

    return { submitted: true, isAnonymous: survey.isAnonymous };
  }

  async getAnalytics(surveyId: string) {
    const survey = await this.prisma.engagementSurvey.findUnique({
      where: { id: surveyId },
      include: { actionPlans: true },
    });
    if (!survey) throw new NotFoundException('Survey not found');

    const responses = await this.prisma.engagementSurveyResponse.findMany({
      where: { surveyId },
      select: { npsScore: true, departmentName: true },
    });

    const npsScores = responses
      .map((r) => r.npsScore)
      .filter((s): s is number => typeof s === 'number');

    let enps: number | null = null;
    if (npsScores.length > 0) {
      const promoters = npsScores.filter((s) => s >= 9).length;
      const detractors = npsScores.filter((s) => s <= 6).length;
      enps = Math.round(((promoters - detractors) / npsScores.length) * 100);
    }

    // Enforce minGroupSize privacy threshold on department breakdowns
    const deptCounts = new Map<string, number>();
    for (const r of responses) {
      if (r.departmentName) {
        deptCounts.set(r.departmentName, (deptCounts.get(r.departmentName) ?? 0) + 1);
      }
    }

    const visibleDepartments = Array.from(deptCounts.entries())
      .filter(([, count]) => !survey.isAnonymous || count >= survey.minGroupSize)
      .map(([departmentName, count]) => ({ departmentName, responseCount: count }));

    return {
      surveyId,
      title: survey.title,
      responseCount: responses.length,
      enps,
      minGroupSize: survey.minGroupSize,
      visibleDepartments,
      actionPlans: survey.actionPlans,
    };
  }

  async createActionPlan(
    surveyId: string,
    ownerId: string,
    dto: { issue: string; action: string; dueDate?: string; successMeasure?: string },
  ) {
    return this.prisma.engagementActionPlan.create({
      data: {
        surveyId,
        issue: dto.issue.trim(),
        action: dto.action.trim(),
        ownerId,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        successMeasure: dto.successMeasure ?? null,
      },
    });
  }
}
