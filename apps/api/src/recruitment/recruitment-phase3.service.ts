import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  ApplicationStatus,
  InterviewPlatformType,
  InterviewStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { env } from '../config/env.config';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelInterviewDto,
  CreateEvaluationTemplateDto,
  CreateInterviewerDto,
  CreateQuestionDto,
  ListInterviewsQueryDto,
  ListQuestionsQueryDto,
  RescheduleInterviewDto,
  ScheduleInterviewDto,
  SubmitEvaluationDto,
  UpsertPlatformConfigDto,
} from './dto/recruitment-phase3.dto';
import { RecruitmentActor } from './recruitment.service';

const HR_OPS_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.RECRUITER,
]);

const HR_ADMIN_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
]);

@Injectable()
export class RecruitmentPhase3Service {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  private assertHrOps(actor: RecruitmentActor): void {
    if (!HR_OPS_ROLES.has(actor.role)) {
      throw new ForbiddenException('Only HR or Recruitment staff can perform this action');
    }
  }

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private async logAudit(
    entityType: string,
    entityId: string,
    action: string,
    actor: RecruitmentActor,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.recruitmentAuditLog.create({
      data: {
        entityType,
        entityId,
        action,
        actorId: actor.userId,
        actorRole: actor.role,
        metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  private formatIcsDateUtc(date: Date): string {
    return date
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  }

  private buildIcsContent(params: {
    uid: string;
    summary: string;
    description: string;
    location: string;
    startUtc: Date;
    endUtc: Date;
    method?: 'REQUEST' | 'CANCEL';
  }): string {
    const method = params.method ?? 'REQUEST';
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//HRM ATS//Recruitment Scheduler//EN',
      `METHOD:${method}`,
      'BEGIN:VEVENT',
      `UID:${params.uid}@hrm.local`,
      `DTSTAMP:${this.formatIcsDateUtc(new Date())}`,
      `DTSTART:${this.formatIcsDateUtc(params.startUtc)}`,
      `DTEND:${this.formatIcsDateUtc(params.endUtc)}`,
      `SUMMARY:${params.summary}`,
      `DESCRIPTION:${params.description.replace(/\n/g, '\\n')}`,
      `LOCATION:${params.location}`,
      `STATUS:${method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
  }

  // ─── Interviewers ───────────────────────────────────────────────────────────

  async listInterviewers() {
    return this.prisma.interviewerProfile.findMany({
      where: { isActive: true },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        _count: { select: { assignments: true } },
      },
      orderBy: [{ isExternal: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createInterviewer(actor: RecruitmentActor, dto: CreateInterviewerDto) {
    this.assertHrOps(actor);
    if (!dto.isExternal && !dto.userId) {
      throw new BadRequestException('Internal interviewers require a userId');
    }
    if (dto.isExternal && (!dto.externalName || !dto.externalEmail)) {
      throw new BadRequestException(
        'External interviewers require externalName and externalEmail',
      );
    }

    if (dto.userId) {
      const existing = await this.prisma.interviewerProfile.findUnique({
        where: { userId: dto.userId },
      });
      if (existing) {
        throw new ConflictException('This employee already has an interviewer profile');
      }
    }

    const created = await this.prisma.interviewerProfile.create({
      data: {
        userId: dto.userId ?? null,
        externalName: dto.externalName ?? null,
        externalEmail: dto.externalEmail ?? null,
        departmentName: dto.departmentName ?? null,
        designationTitle: dto.designationTitle ?? null,
        expertise: dto.expertise ?? [],
        skillCategories: dto.skillCategories ?? [],
        weeklyCapacity: dto.weeklyCapacity,
        isExternal: dto.isExternal,
      },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await this.logAudit('InterviewerProfile', created.id, 'CREATED', actor);
    return created;
  }

  // ─── Platforms ──────────────────────────────────────────────────────────────

  async listPlatforms() {
    const count = await this.prisma.interviewPlatformConfig.count();
    if (count === 0) {
      const defaults: Array<{
        platformType: InterviewPlatformType;
        displayName: string;
      }> = [
        { platformType: 'MS_TEAMS', displayName: 'Microsoft Teams' },
        { platformType: 'ZOOM', displayName: 'Zoom' },
        { platformType: 'GOOGLE_MEET', displayName: 'Google Meet' },
        { platformType: 'WEBEX', displayName: 'Cisco Webex' },
        { platformType: 'CUSTOM_URL', displayName: 'Custom Meeting URL' },
        { platformType: 'PHYSICAL_LOCATION', displayName: 'In-Person / Office' },
        { platformType: 'TELEPHONE', displayName: 'Telephone' },
      ];
      await this.prisma.interviewPlatformConfig.createMany({
        data: defaults.map((d) => ({
          platformType: d.platformType,
          displayName: d.displayName,
          isConnected: true,
        })),
        skipDuplicates: true,
      });
    }

    return this.prisma.interviewPlatformConfig.findMany({
      orderBy: { displayName: 'asc' },
    });
  }

  async upsertPlatform(actor: RecruitmentActor, dto: UpsertPlatformConfigDto) {
    this.assertHrOps(actor);
    return this.prisma.interviewPlatformConfig.upsert({
      where: { platformType: dto.platformType },
      create: {
        platformType: dto.platformType,
        displayName: dto.displayName,
        connectedAccount: dto.connectedAccount ?? null,
        isConnected: dto.isConnected,
        defaultDurationMinutes: dto.defaultDurationMinutes,
        autoCreateMeetings: dto.autoCreateMeetings,
        instructionsTemplate: dto.instructionsTemplate ?? null,
      },
      update: {
        displayName: dto.displayName,
        connectedAccount: dto.connectedAccount ?? null,
        isConnected: dto.isConnected,
        defaultDurationMinutes: dto.defaultDurationMinutes,
        autoCreateMeetings: dto.autoCreateMeetings,
        instructionsTemplate: dto.instructionsTemplate ?? null,
      },
    });
  }

  // ─── Evaluation Templates ───────────────────────────────────────────────────

  async listEvaluationTemplates() {
    const count = await this.prisma.evaluationTemplate.count();
    if (count === 0) {
      await this.prisma.evaluationTemplate.create({
        data: {
          name: 'Technical Interview Rubric',
          interviewType: 'Technical Interview',
          description: 'Standard weighted technical evaluation form',
          passingScore: 3.0,
          criteria: {
            create: [
              { area: 'Programming fundamentals', weightPercent: 20, sortOrder: 1 },
              { area: 'Problem-solving', weightPercent: 20, sortOrder: 2 },
              { area: 'Technical knowledge', weightPercent: 25, sortOrder: 3 },
              { area: 'System design', weightPercent: 15, sortOrder: 4 },
              { area: 'Communication', weightPercent: 10, sortOrder: 5 },
              { area: 'Learning ability', weightPercent: 10, sortOrder: 6 },
            ],
          },
        },
      });
    }

    return this.prisma.evaluationTemplate.findMany({
      where: { isActive: true },
      include: { criteria: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }

  async createEvaluationTemplate(
    actor: RecruitmentActor,
    dto: CreateEvaluationTemplateDto,
  ) {
    this.assertHrOps(actor);
    const totalWeight = dto.criteria.reduce((sum, c) => sum + c.weightPercent, 0);
    if (totalWeight !== 100) {
      throw new BadRequestException(
        `Evaluation criteria weights must sum to 100% (currently ${totalWeight}%)`,
      );
    }

    return this.prisma.evaluationTemplate.create({
      data: {
        name: dto.name,
        interviewType: dto.interviewType,
        description: dto.description ?? null,
        passingScore: dto.passingScore,
        criteria: {
          create: dto.criteria.map((c, idx) => ({
            area: c.area,
            weightPercent: c.weightPercent,
            description: c.description ?? null,
            sortOrder: idx + 1,
          })),
        },
      },
      include: { criteria: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  // ─── Interviews & Conflict Detection ────────────────────────────────────────

  private async checkInterviewerConflicts(
    interviewerIds: string[],
    startUtc: Date,
    endUtc: Date,
    excludeInterviewId?: string,
  ): Promise<void> {
    if (endUtc <= startUtc) {
      throw new BadRequestException('scheduledEndUtc must be after scheduledStartUtc');
    }

    const overlapping = await this.prisma.interviewAssignment.findMany({
      where: {
        interviewerId: { in: interviewerIds },
        interview: {
          ...(excludeInterviewId ? { id: { not: excludeInterviewId } } : {}),
          status: { in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED] },
          scheduledStartUtc: { lt: endUtc },
          scheduledEndUtc: { gt: startUtc },
        },
      },
      include: {
        interview: { select: { interviewCode: true, scheduledStartUtc: true } },
        interviewer: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    if (overlapping.length > 0) {
      const first = overlapping[0];
      const name =
        first.interviewer.user?.name ?? first.interviewer.externalName ?? 'Interviewer';
      throw new ConflictException(
        `Scheduling conflict: ${name} is already booked on ${first.interview.interviewCode}`,
      );
    }
  }

  async listInterviews(actor: RecruitmentActor, query: ListInterviewsQueryDto) {
    const isHrOps = HR_OPS_ROLES.has(actor.role);

    const where: Prisma.InterviewWhereInput = {
      ...(query.applicationId ? { applicationId: query.applicationId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(!isHrOps
        ? {
            OR: [
              { organizerId: actor.userId },
              { assignments: { some: { interviewer: { userId: actor.userId } } } },
              { application: { vacancy: { hiringManagerId: actor.userId } } },
            ],
          }
        : {}),
    };

    const interviews = await this.prisma.interview.findMany({
      where,
      include: {
        application: {
          include: {
            candidate: { select: { id: true, fullName: true, email: true } },
            vacancy: { select: { id: true, vacancyCode: true, title: true } },
          },
        },
        round: true,
        organizer: { select: { id: true, name: true, email: true } },
        assignments: {
          include: {
            interviewer: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
            evaluation: true,
          },
        },
      },
      orderBy: [{ scheduledStartUtc: 'asc' }],
    });

    // Enforce API-level blind-lock on peer evaluations
    return interviews.map((interview) => {
      const myAssignment = interview.assignments.find(
        (a) => a.interviewer.userId === actor.userId,
      );
      const canSeeAllEvaluations =
        HR_ADMIN_ROLES.has(actor.role) ||
        (myAssignment != null && myAssignment.evaluation != null);

      return {
        ...interview,
        assignments: interview.assignments.map((a) => ({
          ...a,
          externalTokenHash: undefined,
          evaluation:
            canSeeAllEvaluations || a.interviewer.userId === actor.userId
              ? a.evaluation
              : a.evaluation
                ? { id: a.evaluation.id, submittedAt: a.evaluation.submittedAt, redacted: true }
                : null,
        })),
      };
    });
  }

  async scheduleInterview(actor: RecruitmentActor, dto: ScheduleInterviewDto) {
    this.assertHrOps(actor);

    const startUtc = new Date(dto.scheduledStartUtc);
    const endUtc = new Date(dto.scheduledEndUtc);
    const interviewerIds = dto.assignments.map((a) => a.interviewerId);

    await this.checkInterviewerConflicts(interviewerIds, startUtc, endUtc);

    const application = await this.prisma.application.findUnique({
      where: { id: dto.applicationId },
      include: {
        candidate: true,
        vacancy: true,
      },
    });
    if (!application) throw new NotFoundException('Application not found');

    const interviewers = await this.prisma.interviewerProfile.findMany({
      where: { id: { in: interviewerIds }, isActive: true },
      include: { user: { select: { name: true, email: true } } },
    });
    if (interviewers.length !== interviewerIds.length) {
      throw new BadRequestException('One or more interviewer profiles are invalid or inactive');
    }

    const existingRounds = await this.prisma.interviewRound.count({
      where: { applicationId: dto.applicationId },
    });
    const roundNumber = dto.roundNumber ?? existingRounds + 1;

    const count = await this.prisma.interview.count();
    const interviewCode = `INT-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const externalTokens: Array<{ email: string; name: string; rawToken: string }> = [];

    const created = await this.prisma.$transaction(async (tx) => {
      const round = await tx.interviewRound.upsert({
        where: {
          applicationId_roundNumber: {
            applicationId: dto.applicationId,
            roundNumber,
          },
        },
        create: {
          applicationId: dto.applicationId,
          roundNumber,
          name: dto.roundName ?? `Round ${roundNumber}`,
          interviewType: dto.interviewType ?? 'Interview',
          format: dto.format,
          durationMinutes: Math.max(
            15,
            Math.round((endUtc.getTime() - startUtc.getTime()) / 60_000),
          ),
          status: 'SCHEDULED',
        },
        update: {
          status: 'SCHEDULED',
        },
      });

      const interview = await tx.interview.create({
        data: {
          interviewCode,
          applicationId: dto.applicationId,
          roundId: round.id,
          scheduledStartUtc: startUtc,
          scheduledEndUtc: endUtc,
          candidateTimeZone: dto.candidateTimeZone,
          format: dto.format,
          platformType: dto.platformType,
          meetingLink: dto.meetingLink ?? null,
          location: dto.location ?? null,
          organizerId: actor.userId,
          status: InterviewStatus.SCHEDULED,
          instructions: dto.instructions ?? null,
          feedbackDeadlineUtc: dto.feedbackDeadlineUtc
            ? new Date(dto.feedbackDeadlineUtc)
            : null,
        },
      });

      for (const a of dto.assignments) {
        const profile = interviewers.find((p) => p.id === a.interviewerId)!;
        let externalTokenHash: string | null = null;
        let tokenExpiresAt: Date | null = null;

        if (profile.isExternal && profile.externalEmail) {
          const raw = crypto.randomBytes(24).toString('hex');
          externalTokenHash = this.hashToken(raw);
          tokenExpiresAt = new Date(endUtc.getTime() + 7 * 24 * 60 * 60 * 1000);
          externalTokens.push({
            email: profile.externalEmail,
            name: profile.externalName ?? 'External Panelist',
            rawToken: raw,
          });
        }

        await tx.interviewAssignment.create({
          data: {
            interviewId: interview.id,
            interviewerId: a.interviewerId,
            role: a.role,
            externalTokenHash,
            tokenExpiresAt,
          },
        });
      }

      if (
        application.status === ApplicationStatus.NEW ||
        application.status === ApplicationStatus.SCREENING ||
        application.status === ApplicationStatus.SHORTLISTED
      ) {
        await tx.application.update({
          where: { id: application.id },
          data: { status: ApplicationStatus.INTERVIEW_SCHEDULED },
        });
      }

      return interview;
    });

    const ics = this.buildIcsContent({
      uid: created.interviewCode,
      summary: `Interview: ${application.candidate.fullName} — ${application.vacancy.title}`,
      description: `Platform: ${dto.platformType}\nLink: ${dto.meetingLink || dto.location || 'TBD'}\n${dto.instructions || ''}`,
      location: dto.meetingLink || dto.location || dto.platformType,
      startUtc,
      endUtc,
    });

    // Notify candidate
    await this.mailService.sendEmail({
      to: application.candidate.email,
      subject: `Interview Scheduled: ${application.vacancy.title} (${created.interviewCode})`,
      text: `Hi ${application.candidate.fullName},\n\nYour interview for ${application.vacancy.title} is scheduled for ${startUtc.toISOString()} (UTC).\nPlatform: ${dto.platformType}\nMeeting Link / Location: ${dto.meetingLink || dto.location || 'Will be shared'}\n\nCalendar Invite (ICS):\n${ics}`,
    });

    // Notify external panelists with magic evaluation links
    for (const ext of externalTokens) {
      const evalUrl = `${env.FRONTEND_URL}/external-interviewer?token=${ext.rawToken}`;
      await this.mailService.sendEmail({
        to: ext.email,
        subject: `Panelist Invitation: ${application.candidate.fullName} (${created.interviewCode})`,
        text: `Hi ${ext.name},\n\nYou are invited to interview ${application.candidate.fullName} for ${application.vacancy.title}.\nTime (UTC): ${startUtc.toISOString()}\nSubmit your evaluation here:\n${evalUrl}`,
      });
    }

    await this.logAudit('Interview', created.id, 'SCHEDULED', actor, {
      interviewCode: created.interviewCode,
      interviewerCount: dto.assignments.length,
    });

    return created;
  }

  async rescheduleInterview(
    actor: RecruitmentActor,
    interviewId: string,
    dto: RescheduleInterviewDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { assignments: true },
    });
    if (!existing) throw new NotFoundException('Interview not found');

    const startUtc = new Date(dto.scheduledStartUtc);
    const endUtc = new Date(dto.scheduledEndUtc);
    await this.checkInterviewerConflicts(
      existing.assignments.map((a) => a.interviewerId),
      startUtc,
      endUtc,
      interviewId,
    );

    const updated = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        scheduledStartUtc: startUtc,
        scheduledEndUtc: endUtc,
        status: InterviewStatus.RESCHEDULED,
        ...(dto.meetingLink !== undefined ? { meetingLink: dto.meetingLink } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),
      },
    });

    await this.logAudit('Interview', interviewId, 'RESCHEDULED', actor, {
      scheduledStartUtc: dto.scheduledStartUtc,
    });

    return updated;
  }

  async cancelInterview(
    actor: RecruitmentActor,
    interviewId: string,
    dto: CancelInterviewDto,
  ) {
    this.assertHrOps(actor);
    const existing = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!existing) throw new NotFoundException('Interview not found');

    const updated = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        status: InterviewStatus.CANCELLED,
        cancellationReason: dto.reason,
      },
    });

    await this.logAudit('Interview', interviewId, 'CANCELLED', actor, {
      reason: dto.reason,
    });
    return updated;
  }

  // ─── Evaluations ────────────────────────────────────────────────────────────

  private computeWeightedScore(
    ratings: Array<{ weightPercent: number; score: number }>,
  ): number {
    const totalWeight = ratings.reduce((sum, r) => sum + r.weightPercent, 0);
    if (totalWeight <= 0) return 0;
    const weightedSum = ratings.reduce(
      (sum, r) => sum + r.score * r.weightPercent,
      0,
    );
    return Number((weightedSum / totalWeight).toFixed(2));
  }

  async submitEvaluation(
    actor: RecruitmentActor,
    interviewId: string,
    dto: SubmitEvaluationDto,
  ) {
    const assignment = await this.prisma.interviewAssignment.findFirst({
      where: {
        interviewId,
        interviewer: { userId: actor.userId },
      },
      include: { evaluation: true },
    });

    if (!assignment) {
      throw new ForbiddenException('You are not assigned to this interview');
    }
    if (assignment.role === 'OBSERVER') {
      throw new ForbiddenException('Observers cannot submit formal evaluations');
    }
    if (assignment.evaluation) {
      throw new ConflictException('You have already submitted your evaluation');
    }

    const weightedScore = this.computeWeightedScore(dto.ratings);

    const created = await this.prisma.$transaction(async (tx) => {
      const evaluation = await tx.interviewEvaluation.create({
        data: {
          interviewId,
          assignmentId: assignment.id,
          ratings: dto.ratings as unknown as Prisma.InputJsonValue,
          weightedScore,
          strengths: dto.strengths ?? null,
          improvements: dto.improvements ?? null,
          evidence: dto.evidence ?? null,
          recommendation: dto.recommendation,
          comments: dto.comments ?? null,
        },
      });

      await tx.interviewAssignment.update({
        where: { id: assignment.id },
        data: { attended: true },
      });

      return evaluation;
    });

    await this.logAudit('InterviewEvaluation', created.id, 'SUBMITTED', actor, {
      interviewId,
      weightedScore,
      recommendation: dto.recommendation,
    });

    return created;
  }

  // ─── External Interviewer Magic Link ────────────────────────────────────────

  async getExternalInterviewByToken(rawToken: string) {
    const tokenHash = this.hashToken(rawToken);
    const assignment = await this.prisma.interviewAssignment.findUnique({
      where: { externalTokenHash: tokenHash },
      include: {
        evaluation: true,
        interviewer: true,
        interview: {
          include: {
            application: {
              include: {
                candidate: {
                  select: { fullName: true, currentTitle: true, skills: true },
                },
                vacancy: { select: { title: true, vacancyCode: true } },
              },
            },
          },
        },
      },
    });

    if (
      !assignment ||
      !assignment.tokenExpiresAt ||
      assignment.tokenExpiresAt < new Date()
    ) {
      throw new UnauthorizedException('Invalid or expired external interviewer link');
    }

    return assignment;
  }

  async submitExternalEvaluation(rawToken: string, dto: SubmitEvaluationDto) {
    const assignment = await this.getExternalInterviewByToken(rawToken);
    if (assignment.evaluation) {
      throw new ConflictException('Evaluation already submitted');
    }
    const weightedScore = this.computeWeightedScore(dto.ratings);

    return this.prisma.interviewEvaluation.create({
      data: {
        interviewId: assignment.interviewId,
        assignmentId: assignment.id,
        ratings: dto.ratings as unknown as Prisma.InputJsonValue,
        weightedScore,
        strengths: dto.strengths ?? null,
        improvements: dto.improvements ?? null,
        evidence: dto.evidence ?? null,
        recommendation: dto.recommendation,
        comments: dto.comments ?? null,
      },
    });
  }

  // ─── Question Bank ──────────────────────────────────────────────────────────

  async listQuestions(actor: RecruitmentActor, query: ListQuestionsQueryDto) {
    const canSeeExpectedAnswer =
      HR_OPS_ROLES.has(actor.role) ||
      actor.role === UserRole.MANAGER ||
      actor.role === UserRole.TEAM_LEAD;

    const where: Prisma.QuestionBankItemWhereInput = {
      isActive: true,
      ...(query.category
        ? { category: { contains: query.category, mode: 'insensitive' } }
        : {}),
      ...(query.skill
        ? { skill: { contains: query.skill, mode: 'insensitive' } }
        : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.search
        ? {
            OR: [
              { question: { contains: query.search, mode: 'insensitive' } },
              { questionCode: { contains: query.search, mode: 'insensitive' } },
              { skill: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.questionBankItem.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
    });

    return rows.map((q) => ({
      ...q,
      expectedAnswer: canSeeExpectedAnswer ? q.expectedAnswer : null,
    }));
  }

  async createQuestion(actor: RecruitmentActor, dto: CreateQuestionDto) {
    this.assertHrOps(actor);
    const count = await this.prisma.questionBankItem.count();
    const questionCode = `Q-${1001 + count}`;

    const created = await this.prisma.questionBankItem.create({
      data: {
        questionCode,
        question: dto.question,
        category: dto.category,
        skill: dto.skill,
        difficulty: dto.difficulty,
        expectedAnswer: dto.expectedAnswer ?? null,
        evaluationCriteria: dto.evaluationCriteria ?? null,
        suggestedMinutes: dto.suggestedMinutes,
        departmentId: dto.departmentId ?? null,
        designationId: dto.designationId ?? null,
        createdById: actor.userId,
      },
    });

    await this.logAudit('QuestionBankItem', created.id, 'CREATED', actor, {
      questionCode: created.questionCode,
    });
    return created;
  }
}
