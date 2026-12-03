import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  ApplicationStatus,
  CandidateDocumentType,
  VacancyStatus,
} from '@prisma/client';
import { env } from '../config/env.config';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ListPublicVacanciesQueryDto,
  PublicApplyDto,
  RequestMagicLinkDto,
  UpdateCandidatePortalProfileDto,
  WithdrawPortalApplicationDto,
} from './dto/recruitment-phase2.dto';
import { RecruitmentPhase2Service } from './recruitment-phase2.service';
import { RecruitmentStorageService } from './storage.service';

@Injectable()
export class CandidatePortalService {
  private readonly logger = new Logger(CandidatePortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: RecruitmentStorageService,
    private readonly mailService: MailService,
    private readonly phase2Service: RecruitmentPhase2Service,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private async verifyCaptchaIfConfigured(token?: string): Promise<void> {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) return; // CAPTCHA verification activates automatically when TURNSTILE_SECRET_KEY is set
    if (!token) {
      throw new BadRequestException('CAPTCHA verification is required');
    }
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: token }),
      },
    );
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      throw new BadRequestException('CAPTCHA verification failed');
    }
  }

  // ─── Public Career Portal ───────────────────────────────────────────────────

  async listPublicVacancies(query: ListPublicVacanciesQueryDto) {
    const vacancies = await this.prisma.jobVacancy.findMany({
      where: {
        status: VacancyStatus.PUBLISHED,
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
        ...(query.employmentType ? { employmentType: query.employmentType } : {}),
        ...(query.workArrangement ? { workArrangement: query.workArrangement } : {}),
        ...(query.location
          ? { location: { contains: query.location, mode: 'insensitive' } }
          : {}),
        ...(query.search
          ? {
              OR: [
                { title: { contains: query.search, mode: 'insensitive' } },
                { jdOverview: { contains: query.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        department: { select: { id: true, name: true } },
      },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return vacancies.map((v) => ({
      id: v.id,
      vacancyCode: v.vacancyCode,
      slug: v.slug,
      title: v.title,
      department: v.department,
      openings: v.openings,
      workArrangement: v.workArrangement,
      employmentType: v.employmentType,
      location: v.location,
      minExperienceYears: v.minExperienceYears,
      maxExperienceYears: v.maxExperienceYears,
      salaryMin: v.isSalaryConfidential ? null : v.salaryMin,
      salaryMax: v.isSalaryConfidential ? null : v.salaryMax,
      currency: v.isSalaryConfidential ? null : v.currency,
      isSalaryConfidential: v.isSalaryConfidential,
      applicationDeadline: v.applicationDeadline,
      publishedAt: v.publishedAt,
      jdOverview: v.jdOverview,
      jdTechnicalSkills: v.jdTechnicalSkills,
    }));
  }

  async getPublicVacancyBySlug(slug: string) {
    const v = await this.prisma.jobVacancy.findFirst({
      where: { slug, status: VacancyStatus.PUBLISHED },
      include: {
        department: { select: { id: true, name: true } },
      },
    });
    if (!v) throw new NotFoundException('Job vacancy not found or closed');

    return {
      id: v.id,
      vacancyCode: v.vacancyCode,
      slug: v.slug,
      title: v.title,
      department: v.department,
      openings: v.openings,
      workArrangement: v.workArrangement,
      employmentType: v.employmentType,
      location: v.location,
      minExperienceYears: v.minExperienceYears,
      maxExperienceYears: v.maxExperienceYears,
      salaryMin: v.isSalaryConfidential ? null : v.salaryMin,
      salaryMax: v.isSalaryConfidential ? null : v.salaryMax,
      currency: v.isSalaryConfidential ? null : v.currency,
      isSalaryConfidential: v.isSalaryConfidential,
      applicationDeadline: v.applicationDeadline,
      publishedAt: v.publishedAt,
      jdOverview: v.jdOverview,
      jdAboutCompany: v.jdAboutCompany,
      jdResponsibilities: v.jdResponsibilities,
      jdRequiredQualifications: v.jdRequiredQualifications,
      jdTechnicalSkills: v.jdTechnicalSkills,
      jdSoftSkills: v.jdSoftSkills,
      jdExperienceText: v.jdExperienceText,
      jdPreferredQualifications: v.jdPreferredQualifications,
      jdSalaryAndBenefits: v.jdSalaryAndBenefits,
      jdWorkLocation: v.jdWorkLocation,
      jdApplicationInstructions: v.jdApplicationInstructions,
    };
  }

  async applyToPublicVacancy(slug: string, dto: PublicApplyDto) {
    await this.verifyCaptchaIfConfigured(dto.captchaToken);

    const vacancy = await this.prisma.jobVacancy.findFirst({
      where: { slug, status: VacancyStatus.PUBLISHED },
    });
    if (!vacancy) throw new NotFoundException('Job vacancy is not open for applications');

    const cvBuffer = Buffer.from(dto.cvFile.base64Content, 'base64');
    const storedCv = await this.storageService.saveBuffer(
      'cvs',
      dto.cvFile.fileName,
      dto.cvFile.mimeType,
      cvBuffer,
    );

    const normalizedEmail = dto.email.trim().toLowerCase();
    let candidate = await this.prisma.candidate.findUnique({
      where: { normalizedEmail },
    });

    if (candidate) {
      const existingApp = await this.prisma.application.findUnique({
        where: {
          candidateId_vacancyId: {
            candidateId: candidate.id,
            vacancyId: vacancy.id,
          },
        },
      });
      if (existingApp) {
        await this.storageService.deleteFile(storedCv.storageKey);
        throw new ConflictException(
          'You have already applied for this position. Check your email for your tracking link.',
        );
      }
    } else {
      const candidateCount = await this.prisma.candidate.count();
      candidate = await this.prisma.candidate.create({
        data: {
          candidateCode: `CAN-${String(candidateCount + 1).padStart(5, '0')}`,
          fullName: dto.fullName.trim(),
          email: dto.email.trim(),
          normalizedEmail,
          phone: dto.phone ?? null,
          location: dto.location ?? null,
          currentTitle: dto.currentTitle ?? null,
          totalExperienceYears: dto.totalExperienceYears ?? null,
          expectedSalary: dto.expectedSalary ?? null,
          noticePeriodDays: dto.noticePeriodDays ?? null,
          skills: dto.skills ?? [],
          source: dto.source,
          consentGivenAt: new Date(),
        },
      });
    }

    const defaultPipeline = await this.phase2Service.ensureDefaultPipeline();
    const pipelineId = vacancy.pipelineTemplateId ?? defaultPipeline.id;
    const firstStage = await this.prisma.pipelineStage.findFirst({
      where: { templateId: pipelineId },
      orderBy: { stageOrder: 'asc' },
    });

    const appCount = await this.prisma.application.count();
    const applicationCode = `APP-${new Date().getFullYear()}-${String(appCount + 1).padStart(5, '0')}`;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30-day tracking link

    const application = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          applicationCode,
          candidateId: candidate!.id,
          vacancyId: vacancy.id,
          source: dto.source,
          currentStageId: firstStage?.id ?? null,
          status: firstStage?.mappedStatus ?? ApplicationStatus.NEW,
          consentGiven: true,
        },
      });

      await tx.candidateDocument.create({
        data: {
          candidateId: candidate!.id,
          applicationId: app.id,
          type: CandidateDocumentType.CV,
          fileName: storedCv.fileName,
          mimeType: storedCv.mimeType,
          sizeBytes: storedCv.sizeBytes,
          storageKey: storedCv.storageKey,
          sha256: storedCv.sha256,
        },
      });

      await tx.applicationStageHistory.create({
        data: {
          applicationId: app.id,
          toStageId: firstStage?.id ?? null,
          toStatus: app.status,
          note: 'Applied via public career portal',
        },
      });

      await tx.candidateAccessToken.create({
        data: {
          candidateId: candidate!.id,
          tokenHash,
          purpose: 'PORTAL_ACCESS',
          expiresAt,
        },
      });

      return app;
    });

    const portalUrl = `${env.FRONTEND_URL}/candidate/portal?token=${rawToken}`;
    await this.mailService.sendEmail({
      to: candidate.email,
      subject: `Application Received: ${vacancy.title} (${application.applicationCode})`,
      text: `Hi ${candidate.fullName},\n\nThank you for applying for ${vacancy.title}.\nTrack your application status anytime using your secure link:\n${portalUrl}\n\nRegards,\nTalent Acquisition Team`,
    });

    this.logger.log(`Guest application ${application.applicationCode} created for ${vacancy.slug}`);

    return {
      applicationCode: application.applicationCode,
      vacancyTitle: vacancy.title,
      portalToken: rawToken,
    };
  }

  // ─── Candidate Portal (Passwordless Magic Link) ─────────────────────────────

  async requestMagicLink(dto: RequestMagicLinkDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const candidate = await this.prisma.candidate.findUnique({
      where: { normalizedEmail },
    });

    if (!candidate || candidate.anonymizedAt) {
      return { sent: true };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-min login magic link

    await this.prisma.candidateAccessToken.create({
      data: {
        candidateId: candidate.id,
        tokenHash,
        purpose: 'LOGIN',
        expiresAt,
      },
    });

    const portalUrl = `${env.FRONTEND_URL}/candidate/portal?token=${rawToken}`;
    await this.mailService.sendEmail({
      to: candidate.email,
      subject: 'Your Candidate Portal Sign-In Link',
      text: `Hi ${candidate.fullName},\n\nUse this link (valid for 15 minutes) to view your applications:\n${portalUrl}`,
    });

    return { sent: true };
  }

  async resolveCandidateFromToken(rawToken: string) {
    if (!rawToken) {
      throw new UnauthorizedException('Candidate access token is required');
    }
    const tokenHash = this.hashToken(rawToken);
    const record = await this.prisma.candidateAccessToken.findUnique({
      where: { tokenHash },
      include: { candidate: true },
    });

    if (
      !record ||
      record.revokedAt ||
      record.expiresAt < new Date() ||
      record.candidate.anonymizedAt
    ) {
      throw new UnauthorizedException('Invalid or expired candidate access link');
    }

    await this.prisma.candidateAccessToken.update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    });

    return record.candidate;
  }

  async getPortalState(rawToken: string) {
    const candidate = await this.resolveCandidateFromToken(rawToken);

    const [applications, documents] = await Promise.all([
      this.prisma.application.findMany({
        where: { candidateId: candidate.id },
        include: {
          vacancy: {
            select: {
              id: true,
              vacancyCode: true,
              slug: true,
              title: true,
              location: true,
              workArrangement: true,
              department: { select: { name: true } },
            },
          },
          currentStage: { select: { name: true, color: true } },
        },
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.candidateDocument.findMany({
        where: { candidateId: candidate.id },
        select: { id: true, type: true, fileName: true, sizeBytes: true, uploadedAt: true },
        orderBy: { uploadedAt: 'desc' },
      }),
    ]);

    return {
      candidate: {
        id: candidate.id,
        candidateCode: candidate.candidateCode,
        fullName: candidate.fullName,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        currentTitle: candidate.currentTitle,
        currentCompany: candidate.currentCompany,
        totalExperienceYears: candidate.totalExperienceYears,
        expectedSalary: candidate.expectedSalary,
        noticePeriodDays: candidate.noticePeriodDays,
        preferredWorkArrangement: candidate.preferredWorkArrangement,
        skills: candidate.skills,
      },
      applications,
      documents,
    };
  }

  async updatePortalProfile(
    rawToken: string,
    dto: UpdateCandidatePortalProfileDto,
  ) {
    const candidate = await this.resolveCandidateFromToken(rawToken);
    return this.prisma.candidate.update({
      where: { id: candidate.id },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.currentTitle !== undefined ? { currentTitle: dto.currentTitle } : {}),
        ...(dto.currentCompany !== undefined ? { currentCompany: dto.currentCompany } : {}),
        ...(dto.totalExperienceYears !== undefined ? { totalExperienceYears: dto.totalExperienceYears } : {}),
        ...(dto.expectedSalary !== undefined ? { expectedSalary: dto.expectedSalary } : {}),
        ...(dto.noticePeriodDays !== undefined ? { noticePeriodDays: dto.noticePeriodDays } : {}),
        ...(dto.preferredWorkArrangement !== undefined ? { preferredWorkArrangement: dto.preferredWorkArrangement } : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills } : {}),
      },
      select: {
        id: true,
        candidateCode: true,
        fullName: true,
        email: true,
        phone: true,
        location: true,
        currentTitle: true,
        currentCompany: true,
        skills: true,
      },
    });
  }

  async withdrawApplication(
    rawToken: string,
    applicationId: string,
    dto: WithdrawPortalApplicationDto,
  ) {
    const candidate = await this.resolveCandidateFromToken(rawToken);
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
    });
    if (!app || app.candidateId !== candidate.id) {
      throw new NotFoundException('Application not found');
    }
    if (app.status === ApplicationStatus.HIRED || app.status === ApplicationStatus.WITHDRAWN) {
      throw new BadRequestException(`Cannot withdraw an application with status ${app.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: {
          status: ApplicationStatus.WITHDRAWN,
          withdrawalReason: dto.reason ?? 'Withdrawn by candidate',
        },
      });
      await tx.applicationStageHistory.create({
        data: {
          applicationId,
          fromStageId: app.currentStageId,
          fromStatus: app.status,
          toStatus: ApplicationStatus.WITHDRAWN,
          note: dto.reason ?? 'Withdrawn by candidate via portal',
        },
      });
      return updated;
    });
  }
}
