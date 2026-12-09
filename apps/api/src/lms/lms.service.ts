import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class LmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
  ) {}

  async getOverview() {
    const [courses, paths, enrollments, completed, certificates, sessions] =
      await Promise.all([
        this.prisma.learningCourse.count({ where: { status: 'PUBLISHED' } }),
        this.prisma.learningPath.count({ where: { status: 'PUBLISHED' } }),
        this.prisma.learningEnrollment.count(),
        this.prisma.learningEnrollment.count({ where: { status: 'COMPLETED' } }),
        this.prisma.learningCertificate.count({ where: { status: 'ACTIVE' } }),
        this.prisma.learningSession.count({ where: { status: 'SCHEDULED' } }),
      ]);

    return {
      publishedCourses: courses,
      learningPaths: paths,
      totalEnrollments: enrollments,
      completedEnrollments: completed,
      completionRate: enrollments > 0 ? Math.round((completed / enrollments) * 100) : 0,
      activeCertificates: certificates,
      upcomingSessions: sessions,
    };
  }

  async listCourses(filters?: { category?: string; level?: string; includeDrafts?: boolean }) {
    return this.prisma.learningCourse.findMany({
      where: {
        ...(filters?.includeDrafts ? {} : { status: 'PUBLISHED' }),
        ...(filters?.category ? { category: filters.category } : {}),
        ...(filters?.level ? { level: filters.level } : {}),
      },
      include: {
        modules: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { enrollments: true, questions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCourse(
    actorId: string,
    dto: {
      code: string;
      title: string;
      description?: string;
      category: string;
      level?: string;
      durationMinutes?: number;
      format?: string;
      provider?: string;
      isMandatory?: boolean;
      validityDays?: number;
      skillIds?: string[];
      modules?: Array<{
        title: string;
        contentType?: string;
        contentUrl?: string;
        durationMinutes?: number;
      }>;
    },
  ) {
    if (!dto.code?.trim() || !dto.title?.trim()) {
      throw new BadRequestException('Course code and title are required');
    }

    return this.prisma.learningCourse.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        category: dto.category.trim(),
        level: dto.level ?? 'BEGINNER',
        durationMinutes: dto.durationMinutes ?? 60,
        format: dto.format ?? 'VIDEO',
        provider: dto.provider ?? 'Internal',
        isMandatory: dto.isMandatory ?? false,
        validityDays: dto.validityDays ?? null,
        skillIds: dto.skillIds ?? [],
        createdById: actorId,
        modules: dto.modules?.length
          ? {
              create: dto.modules.map((m, idx) => ({
                title: m.title.trim(),
                sortOrder: idx + 1,
                contentType: m.contentType ?? 'VIDEO',
                contentUrl: m.contentUrl ?? null,
                durationMinutes: m.durationMinutes ?? 15,
              })),
            }
          : undefined,
      },
      include: { modules: true },
    });
  }

  async listPaths() {
    return this.prisma.learningPath.findMany({
      where: { status: 'PUBLISHED' },
      include: {
        courses: {
          orderBy: { sortOrder: 'asc' },
          include: { course: true },
        },
      },
      orderBy: { title: 'asc' },
    });
  }

  async createPath(dto: {
    code: string;
    title: string;
    description?: string;
    targetRole?: string;
    isSequential?: boolean;
    courseIds?: string[];
  }) {
    return this.prisma.learningPath.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        description: dto.description ?? null,
        targetRole: dto.targetRole ?? null,
        isSequential: dto.isSequential ?? true,
        courses: dto.courseIds?.length
          ? {
              create: dto.courseIds.map((courseId, idx) => ({
                courseId,
                sortOrder: idx + 1,
              })),
            }
          : undefined,
      },
      include: { courses: { include: { course: true } } },
    });
  }

  async enroll(
    courseId: string,
    employeeId: string,
    options?: {
      assignedById?: string;
      assignmentType?: string;
      developmentActionId?: string;
      dueDate?: string;
    },
  ) {
    const course = await this.prisma.learningCourse.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    return this.prisma.learningEnrollment.upsert({
      where: { courseId_employeeId: { courseId, employeeId } },
      update: {},
      create: {
        courseId,
        employeeId,
        assignedById: options?.assignedById ?? null,
        assignmentType: options?.assignmentType ?? 'VOLUNTARY',
        developmentActionId: options?.developmentActionId ?? null,
        dueDate: options?.dueDate ? new Date(options.dueDate) : null,
      },
      include: { course: true },
    });
  }

  async assignMandatory(
    courseId: string,
    actorId: string,
    dto: { employeeIds?: string[]; dueDate?: string },
  ) {
    const course = await this.prisma.learningCourse.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const targets = dto.employeeIds?.length
      ? dto.employeeIds
      : (
          await this.prisma.user.findMany({
            where: { isActive: true },
            select: { id: true },
            take: 500,
          })
        ).map((u) => u.id);

    const due = dto.dueDate ? new Date(dto.dueDate) : null;
    await this.prisma.learningEnrollment.createMany({
      data: targets.map((employeeId) => ({
        courseId,
        employeeId,
        assignedById: actorId,
        assignmentType: 'MANDATORY',
        dueDate: due,
      })),
      skipDuplicates: true,
    });

    await this.notifications.notify({
      userIds: targets,
      type: 'TRAINING_ASSIGNED',
      title: `Mandatory Training Assigned: ${course.title}`,
      body: due
        ? `Please complete by ${due.toLocaleDateString()}.`
        : 'Please complete this assigned course.',
      linkUrl: '/me/learning',
      entityType: 'LEARNING_COURSE',
      entityId: course.id,
    });

    return { assignedCount: targets.length };
  }

  async myEnrollments(employeeId: string) {
    return this.prisma.learningEnrollment.findMany({
      where: { employeeId },
      include: {
        course: { include: { modules: { orderBy: { sortOrder: 'asc' } } } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async myCertificates(employeeId: string) {
    return this.prisma.learningCertificate.findMany({
      where: { employeeId },
      include: { course: { select: { id: true, code: true, title: true } } },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async updateProgress(
    enrollmentId: string,
    employeeId: string,
    dto: { progressPercent: number; score?: number },
  ) {
    const enrollment = await this.prisma.learningEnrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: true },
    });
    if (!enrollment || enrollment.employeeId !== employeeId) {
      throw new NotFoundException('Enrollment not found');
    }

    const pct = Math.max(0, Math.min(100, Math.round(dto.progressPercent)));
    const isCompleted = pct === 100;
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.learningEnrollment.update({
        where: { id: enrollmentId },
        data: {
          progressPercent: pct,
          status: isCompleted ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'ENROLLED',
          startedAt: enrollment.startedAt ?? (pct > 0 ? now : null),
          completedAt: isCompleted ? now : enrollment.completedAt,
          score: dto.score ?? enrollment.score,
        },
        include: { course: true },
      });

      if (isCompleted) {
        // 1. Issue certificate if not already issued
        const existingCert = await tx.learningCertificate.findFirst({
          where: { employeeId, courseId: enrollment.courseId, status: 'ACTIVE' },
        });
        if (!existingCert) {
          const certNo = await this.numbering.next('CERTIFICATE', tx, {
            prefix: 'CERT-',
            padding: 5,
          });
          const expiresAt = enrollment.course.validityDays
            ? new Date(now.getTime() + enrollment.course.validityDays * 86_400_000)
            : null;
          await tx.learningCertificate.create({
            data: {
              certificateNumber: certNo,
              employeeId,
              courseId: enrollment.courseId,
              expiresAt,
              verificationCode: `${certNo}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
            },
          });
        }

        // 2. Close loop with DevelopmentAction (IDP) if linked
        if (enrollment.developmentActionId) {
          await tx.developmentAction.updateMany({
            where: { id: enrollment.developmentActionId },
            data: { status: 'COMPLETED' },
          });
        }

        // 3. Close loop with EmployeeSkill profile for course's skillIds
        for (const skillId of enrollment.course.skillIds) {
          const existingSkill = await tx.employeeSkill.findUnique({
            where: { employeeId_skillId: { employeeId, skillId } },
          });
          if (existingSkill) {
            await tx.employeeSkill.update({
              where: { id: existingSkill.id },
              data: {
                verifiedLevel: Math.max(existingSkill.verifiedLevel ?? 0, 3),
                verificationSource: 'COURSE',
                lastAssessedAt: now,
              },
            });
          } else {
            await tx.employeeSkill.create({
              data: {
                employeeId,
                skillId,
                selfLevel: 3,
                verifiedLevel: 3,
                verificationSource: 'COURSE',
              },
            });
          }
        }
      }

      return res;
    });

    return updated;
  }

  async listSessions() {
    return this.prisma.learningSession.findMany({
      where: { status: 'SCHEDULED' },
      include: {
        course: { select: { id: true, title: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async createSession(dto: {
    courseId: string;
    title: string;
    trainerName: string;
    isExternalTrainer?: boolean;
    locationOrUrl?: string;
    startsAt: string;
    endsAt: string;
    maxParticipants?: number;
  }) {
    return this.prisma.learningSession.create({
      data: {
        courseId: dto.courseId,
        title: dto.title.trim(),
        trainerName: dto.trainerName.trim(),
        isExternalTrainer: dto.isExternalTrainer ?? false,
        locationOrUrl: dto.locationOrUrl ?? null,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        maxParticipants: dto.maxParticipants ?? 30,
      },
    });
  }

  async registerForSession(sessionId: string, employeeId: string) {
    return this.prisma.learningSessionParticipant.upsert({
      where: { sessionId_employeeId: { sessionId, employeeId } },
      update: {},
      create: { sessionId, employeeId },
    });
  }
}
