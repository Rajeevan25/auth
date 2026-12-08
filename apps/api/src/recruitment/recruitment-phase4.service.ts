import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  ApplicationStatus,
  AssignmentType,
  EmploymentStatus,
  HandoverStatus,
  LifecycleEventStatus,
  LifecycleEventType,
  OfferStatus,
  PreEmploymentCheckStatus,
  PreEmploymentCheckType,
  Prisma,
  SalaryRevisionReason,
  SalaryStructureStatus,
  SelectionDecisionType,
  UserRole,
} from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import { hashPassword } from '../utils/password.utils';
import { CandidatePortalService } from './candidate-portal.service';
import {
  AdvanceOfferStatusDto,
  CandidateRespondOfferDto,
  ConfirmJoinedDto,
  CreateOfferDto,
  RecordSelectionDecisionDto,
  ReviseOfferDto,
  UpdateCheckStatusDto,
} from './dto/recruitment-phase4.dto';
import { RecruitmentActor } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

const HR_OPS_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.RECRUITER,
]);

const HR_APPROVER_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
]);

const SELECTION_DECIDER_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.MANAGER,
]);

const ALL_CHECK_TYPES: PreEmploymentCheckType[] = [
  'BACKGROUND',
  'REFERENCE',
  'EDUCATION',
  'ID_RIGHT_TO_WORK',
  'MEDICAL',
];

@Injectable()
export class RecruitmentPhase4Service {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly storageService: RecruitmentStorageService,
    private readonly portalService: CandidatePortalService,
    @Optional() private readonly numbering?: NumberingService,
  ) {}

  private assertHrOps(actor: RecruitmentActor): void {
    if (!HR_OPS_ROLES.has(actor.role)) {
      throw new ForbiddenException('Only HR or Recruitment staff can perform this action');
    }
  }

  private async logAudit(
    entityType: string,
    entityId: string,
    action: string,
    actor: RecruitmentActor | null,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.recruitmentAuditLog.create({
      data: {
        entityType,
        entityId,
        action,
        actorId: actor?.userId ?? null,
        actorRole: actor?.role ?? 'CANDIDATE',
        metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  // ─── Selection Decisions ────────────────────────────────────────────────────

  async listSelectionDecisions() {
    return this.prisma.selectionDecision.findMany({
      include: {
        decidedBy: { select: { id: true, name: true, email: true } },
        application: {
          include: {
            candidate: { select: { id: true, fullName: true, email: true } },
            vacancy: { select: { id: true, vacancyCode: true, title: true } },
          },
        },
      },
      orderBy: { decidedAt: 'desc' },
    });
  }

  async recordSelectionDecision(
    actor: RecruitmentActor,
    dto: RecordSelectionDecisionDto,
  ) {
    if (!SELECTION_DECIDER_ROLES.has(actor.role)) {
      throw new ForbiddenException('You are not authorized to record selection decisions');
    }

    const app = await this.prisma.application.findUnique({
      where: { id: dto.applicationId },
    });
    if (!app) throw new NotFoundException('Application not found');

    const nextAppStatus: Record<SelectionDecisionType, ApplicationStatus> = {
      SELECTED: ApplicationStatus.SELECTED,
      REJECTED: ApplicationStatus.REJECTED,
      HOLD: ApplicationStatus.ON_HOLD,
      ADDITIONAL_INTERVIEW: ApplicationStatus.INTERVIEW_SCHEDULED,
      ALTERNATIVE_POSITION: ApplicationStatus.ON_HOLD,
    };

    const decision = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.selectionDecision.upsert({
        where: { applicationId: dto.applicationId },
        create: {
          applicationId: dto.applicationId,
          decision: dto.decision,
          decidedById: actor.userId,
          justification: dto.justification,
          alternativePositionId: dto.alternativePositionId ?? null,
        },
        update: {
          decision: dto.decision,
          decidedById: actor.userId,
          justification: dto.justification,
          alternativePositionId: dto.alternativePositionId ?? null,
          decidedAt: new Date(),
        },
      });

      await tx.application.update({
        where: { id: dto.applicationId },
        data: {
          status: nextAppStatus[dto.decision],
          ...(dto.decision === 'REJECTED'
            ? { rejectionReason: dto.justification }
            : {}),
        },
      });

      return saved;
    });

    await this.logAudit('SelectionDecision', decision.id, dto.decision, actor, {
      applicationId: dto.applicationId,
    });

    return decision;
  }

  // ─── Offers & Negotiation ───────────────────────────────────────────────────

  private renderOfferLetterHtml(params: {
    offerNumber: string;
    candidateName: string;
    positionTitle: string;
    departmentName: string;
    workLocation: string;
    joiningDate: string;
    basicSalary: number;
    grossSalary: number;
    currency: string;
    probationMonths: number;
    leaveQuota: number;
  }): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; padding: 32px; color: #1e293b; border: 1px solid #cbd5e1; border-radius: 8px;">
        <h1 style="margin: 0 0 4px; color: #0f172a;">Offer of Employment</h1>
        <p style="margin: 0 0 24px; color: #64748b; font-size: 13px;">Reference: ${params.offerNumber}</p>
        <p>Dear <strong>${params.candidateName}</strong>,</p>
        <p>We are pleased to offer you the position of <strong>${params.positionTitle}</strong> in the <strong>${params.departmentName}</strong> department.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Work Location</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.workLocation}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Proposed Joining Date</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.joiningDate}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Basic Salary</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.currency} ${params.basicSalary.toLocaleString()} / month</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Total Gross Compensation</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.currency} ${params.grossSalary.toLocaleString()} / month</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Probation Period</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.probationMonths} month(s)</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Annual Leave Entitlement</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${params.leaveQuota} days</td></tr>
        </table>
        <p>Please review and accept or decline this offer via your Candidate Portal.</p>
      </div>
    `.trim();
  }

  async listOffers() {
    return this.prisma.offer.findMany({
      include: {
        application: {
          include: {
            candidate: { select: { id: true, fullName: true, email: true } },
            vacancy: { select: { id: true, vacancyCode: true, title: true } },
          },
        },
        negotiationLogs: { orderBy: { createdAt: 'desc' } },
        handover: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOffer(actor: RecruitmentActor, dto: CreateOfferDto) {
    this.assertHrOps(actor);

    const app = await this.prisma.application.findUnique({
      where: { id: dto.applicationId },
      include: {
        candidate: true,
        vacancy: {
          include: {
            position: true,
            department: true,
          },
        },
      },
    });
    if (!app) throw new NotFoundException('Application not found');

    const allowanceTotal = dto.allowances.reduce((s, a) => s + a.amount, 0);
    const grossSalary = dto.basicSalary + allowanceTotal;

    const count = await this.prisma.offer.count();
    const offerNumber = `OFF-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const letterHtml = this.renderOfferLetterHtml({
      offerNumber,
      candidateName: app.candidate.fullName,
      positionTitle: app.vacancy.position.title,
      departmentName: app.vacancy.department.name,
      workLocation: dto.workLocation ?? app.vacancy.location ?? 'Head Office',
      joiningDate: dto.proposedJoiningDate,
      basicSalary: dto.basicSalary,
      grossSalary,
      currency: dto.currency.toUpperCase(),
      probationMonths: dto.probationMonths,
      leaveQuota: dto.leaveQuota,
    });
    const letterSha256 = crypto
      .createHash('sha256')
      .update(letterHtml)
      .digest('hex');

    const created = await this.prisma.$transaction(async (tx) => {
      const offer = await tx.offer.create({
        data: {
          offerNumber,
          applicationId: app.id,
          positionId: app.vacancy.positionId,
          designationId: app.vacancy.position.designationId,
          departmentId: app.vacancy.departmentId,
          reportingManagerId: app.vacancy.position.reportingManagerId,
          employmentType: dto.employmentType,
          workLocation: dto.workLocation ?? app.vacancy.location ?? null,
          proposedJoiningDate: new Date(dto.proposedJoiningDate),
          basicSalary: dto.basicSalary,
          allowances: dto.allowances as unknown as Prisma.InputJsonValue,
          grossSalary,
          currency: dto.currency.toUpperCase(),
          probationMonths: dto.probationMonths,
          workingHours: dto.workingHours ?? null,
          leaveQuota: dto.leaveQuota,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          status: OfferStatus.DRAFT,
          letterHtml,
          letterSha256,
          createdById: actor.userId,
        },
      });

      await tx.application.update({
        where: { id: app.id },
        data: { status: ApplicationStatus.OFFER_PREPARATION },
      });

      return offer;
    });

    await this.logAudit('Offer', created.id, 'CREATED', actor, {
      offerNumber: created.offerNumber,
    });

    return created;
  }

  async advanceOfferStatus(
    actor: RecruitmentActor,
    offerId: string,
    dto: AdvanceOfferStatusDto,
  ) {
    this.assertHrOps(actor);
    const offer = await this.prisma.offer.findUnique({ where: { id: offerId } });
    if (!offer) throw new NotFoundException('Offer not found');

    if (
      (dto.targetStatus === 'SALARY_APPROVAL' ||
        dto.targetStatus === 'MGMT_APPROVAL') &&
      !HR_APPROVER_ROLES.has(actor.role) &&
      actor.role !== UserRole.FINANCE_MANAGER
    ) {
      throw new ForbiddenException('Insufficient permissions for offer approval step');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (
        dto.targetStatus === 'WITHDRAWN' &&
        offer.status === OfferStatus.SENT
      ) {
        await tx.position.update({
          where: { id: offer.positionId },
          data: { reservedHeadcount: { decrement: 1 } },
        });
      }

      const saved = await tx.offer.update({
        where: { id: offerId },
        data: { status: dto.targetStatus as OfferStatus },
      });

      if (dto.notes) {
        await tx.offerNegotiationLog.create({
          data: {
            offerId,
            actorType: 'HR',
            actorId: actor.userId,
            notes: `[${dto.targetStatus}] ${dto.notes}`,
          },
        });
      }

      return saved;
    });

    await this.logAudit('Offer', offerId, `STATUS_${dto.targetStatus}`, actor);
    return updated;
  }

  async reviseOffer(actor: RecruitmentActor, offerId: string, dto: ReviseOfferDto) {
    this.assertHrOps(actor);
    const offer = await this.prisma.offer.findUnique({ where: { id: offerId } });
    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.status === OfferStatus.ACCEPTED) {
      throw new BadRequestException('Cannot revise an already accepted offer');
    }

    const nextBasic = dto.basicSalary ?? Number(offer.basicSalary);
    const allowances = Array.isArray(offer.allowances)
      ? (offer.allowances as Array<{ amount: number }>)
      : [];
    const allowanceTotal = allowances.reduce((s, a) => s + Number(a.amount || 0), 0);
    const nextGross = nextBasic + allowanceTotal;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.offerNegotiationLog.create({
        data: {
          offerId,
          actorType: 'HR',
          actorId: actor.userId,
          proposedBasicSalary: dto.basicSalary ?? null,
          proposedJoiningDate: dto.proposedJoiningDate
            ? new Date(dto.proposedJoiningDate)
            : null,
          notes: dto.notes,
        },
      });

      return tx.offer.update({
        where: { id: offerId },
        data: {
          basicSalary: nextBasic,
          grossSalary: nextGross,
          ...(dto.proposedJoiningDate
            ? { proposedJoiningDate: new Date(dto.proposedJoiningDate) }
            : {}),
          revisionNumber: offer.revisionNumber + 1,
        },
      });
    });

    await this.logAudit('Offer', offerId, 'REVISED', actor, {
      revisionNumber: updated.revisionNumber,
    });
    return updated;
  }

  async sendOffer(actor: RecruitmentActor, offerId: string) {
    this.assertHrOps(actor);
    const offer = await this.prisma.offer.findUnique({
      where: { id: offerId },
      include: {
        application: {
          include: {
            candidate: true,
            vacancy: true,
          },
        },
      },
    });
    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.status === OfferStatus.SENT || offer.status === OfferStatus.ACCEPTED) {
      throw new BadRequestException(`Offer is already ${offer.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const position = await tx.position.findUnique({
        where: { id: offer.positionId },
      });
      if (!position) throw new NotFoundException('Position not found');

      const available =
        position.approvedHeadcount -
        position.filledHeadcount -
        position.reservedHeadcount;
      if (available < 1) {
        throw new ConflictException(
          `No available headcount remaining on position "${position.title}" (approved=${position.approvedHeadcount}, filled=${position.filledHeadcount}, reserved=${position.reservedHeadcount})`,
        );
      }

      await tx.position.update({
        where: { id: position.id },
        data: { reservedHeadcount: { increment: 1 } },
      });

      await tx.application.update({
        where: { id: offer.applicationId },
        data: { status: ApplicationStatus.OFFER_SENT },
      });

      return tx.offer.update({
        where: { id: offerId },
        data: {
          status: OfferStatus.SENT,
          sentAt: new Date(),
        },
      });
    });

    await this.mailService.sendEmail({
      to: offer.application.candidate.email,
      subject: `Employment Offer: ${offer.application.vacancy.title} (${offer.offerNumber})`,
      text: `Hi ${offer.application.candidate.fullName},\n\nWe are excited to send you an official offer for ${offer.application.vacancy.title}.\nPlease open your Candidate Portal to review and respond to your offer.`,
      html: offer.letterHtml ?? undefined,
    });

    await this.logAudit('Offer', offerId, 'SENT', actor, {
      offerNumber: offer.offerNumber,
    });

    return updated;
  }

  // ─── Candidate Portal Offer Response ────────────────────────────────────────

  async getCandidateOffers(rawToken: string) {
    const candidate = await this.portalService.resolveCandidateFromToken(rawToken);
    return this.prisma.offer.findMany({
      where: {
        application: { candidateId: candidate.id },
        status: {
          in: [OfferStatus.SENT, OfferStatus.ACCEPTED, OfferStatus.DECLINED],
        },
      },
      include: {
        application: {
          include: {
            vacancy: { select: { title: true, vacancyCode: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async respondToOfferFromPortal(
    rawToken: string,
    offerId: string,
    dto: CandidateRespondOfferDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const candidate = await this.portalService.resolveCandidateFromToken(rawToken);
    const offer = await this.prisma.offer.findUnique({
      where: { id: offerId },
      include: { application: true },
    });
    if (!offer || offer.application.candidateId !== candidate.id) {
      throw new NotFoundException('Offer not found');
    }
    if (offer.status !== OfferStatus.SENT) {
      throw new BadRequestException(`Offer cannot be responded to in status ${offer.status}`);
    }
    if (offer.expiresAt && offer.expiresAt < new Date()) {
      throw new BadRequestException('This offer has expired');
    }

    let signedPdfKey: string | null = null;
    if (dto.signedPdf) {
      const buf = Buffer.from(dto.signedPdf.base64Content, 'base64');
      const stored = await this.storageService.saveBuffer(
        'signed-offers',
        dto.signedPdf.fileName,
        dto.signedPdf.mimeType,
        buf,
      );
      signedPdfKey = stored.storageKey;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.response === 'ACCEPTED') {
        const saved = await tx.offer.update({
          where: { id: offerId },
          data: {
            status: OfferStatus.ACCEPTED,
            acceptedAt: new Date(),
            acceptedIp: ipAddress ?? null,
            acceptedUserAgent: userAgent ?? null,
            ...(signedPdfKey ? { signedPdfStorageKey: signedPdfKey } : {}),
          },
        });

        await tx.application.update({
          where: { id: offer.applicationId },
          data: { status: ApplicationStatus.OFFER_ACCEPTED },
        });

        // Seed Pre-boarding Queue & Pre-employment Checklists
        await tx.onboardingHandover.upsert({
          where: { offerId },
          create: {
            applicationId: offer.applicationId,
            offerId,
            status: HandoverStatus.PREBOARDING,
            workEmail: candidate.email,
          },
          update: {},
        });

        for (const checkType of ALL_CHECK_TYPES) {
          await tx.preEmploymentCheck.upsert({
            where: {
              applicationId_checkType: {
                applicationId: offer.applicationId,
                checkType,
              },
            },
            create: {
              applicationId: offer.applicationId,
              checkType,
              status: PreEmploymentCheckStatus.PENDING,
            },
            update: {},
          });
        }

        return saved;
      }

      // DECLINED: release reserved headcount
      await tx.position.update({
        where: { id: offer.positionId },
        data: { reservedHeadcount: { decrement: 1 } },
      });

      await tx.application.update({
        where: { id: offer.applicationId },
        data: { status: ApplicationStatus.OFFER_DECLINED },
      });

      return tx.offer.update({
        where: { id: offerId },
        data: {
          status: OfferStatus.DECLINED,
          declinedAt: new Date(),
          declineReason: dto.declineReason ?? 'Declined by candidate',
        },
      });
    });

    await this.logAudit('Offer', offerId, `CANDIDATE_${dto.response}`, null, {
      candidateId: candidate.id,
      ipAddress,
    });

    return updated;
  }

  // ─── Pre-boarding & Day-1 Onboarding Handover ───────────────────────────────

  async listHandovers() {
    return this.prisma.onboardingHandover.findMany({
      include: {
        offer: true,
        application: {
          include: {
            candidate: {
              select: {
                id: true,
                candidateCode: true,
                fullName: true,
                email: true,
                phone: true,
                location: true,
              },
            },
            vacancy: {
              select: { id: true, vacancyCode: true, title: true },
            },
            preEmploymentChecks: { orderBy: { checkType: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updatePreEmploymentCheck(
    actor: RecruitmentActor,
    applicationId: string,
    dto: UpdateCheckStatusDto,
  ) {
    this.assertHrOps(actor);
    const updated = await this.prisma.preEmploymentCheck.upsert({
      where: {
        applicationId_checkType: {
          applicationId,
          checkType: dto.checkType,
        },
      },
      create: {
        applicationId,
        checkType: dto.checkType,
        status: dto.status,
        notes: dto.notes ?? null,
        verifiedById: actor.userId,
        verifiedAt: new Date(),
      },
      update: {
        status: dto.status,
        notes: dto.notes ?? null,
        verifiedById: actor.userId,
        verifiedAt: new Date(),
      },
    });

    // If all checks are CLEARED or WAIVED, mark handover READY_TO_JOIN
    const allChecks = await this.prisma.preEmploymentCheck.findMany({
      where: { applicationId },
    });
    const allCleared =
      allChecks.length > 0 &&
      allChecks.every(
        (c) =>
          c.status === PreEmploymentCheckStatus.CLEARED ||
          c.status === PreEmploymentCheckStatus.WAIVED,
      );

    if (allCleared) {
      await this.prisma.onboardingHandover.updateMany({
        where: { applicationId, status: HandoverStatus.PREBOARDING },
        data: { status: HandoverStatus.READY_TO_JOIN },
      });
    }

    return updated;
  }

  async confirmJoinedHandover(
    actor: RecruitmentActor,
    handoverId: string,
    dto: ConfirmJoinedDto,
  ) {
    this.assertHrOps(actor);

    const handover = await this.prisma.onboardingHandover.findUnique({
      where: { id: handoverId },
      include: {
        offer: true,
        application: {
          include: {
            candidate: true,
            preEmploymentChecks: true,
          },
        },
      },
    });
    if (!handover) throw new NotFoundException('Onboarding handover not found');
    if (handover.status === HandoverStatus.JOINED) {
      throw new BadRequestException('Candidate has already been converted to an employee');
    }

    const uncleared = handover.application.preEmploymentChecks.filter(
      (c) =>
        c.status !== PreEmploymentCheckStatus.CLEARED &&
        c.status !== PreEmploymentCheckStatus.WAIVED,
    );
    if (uncleared.length > 0) {
      throw new BadRequestException(
        `All pre-employment checks must be CLEARED or WAIVED before Day-1 handover (${uncleared.map((c) => c.checkType).join(', ')} pending)`,
      );
    }

    const workEmail = dto.workEmail.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email: workEmail },
    });
    if (existingUser) {
      throw new ConflictException(`Employee account with email "${workEmail}" already exists`);
    }

    const tempPassword = crypto.randomBytes(6).toString('base64url') + 'A1!';
    const passwordHash = await hashPassword(tempPassword);
    const joiningDate = dto.confirmedJoiningDate
      ? new Date(dto.confirmedJoiningDate)
      : handover.offer.proposedJoiningDate;
    const probationEndDate = new Date(joiningDate);
    probationEndDate.setMonth(
      probationEndDate.getMonth() + handover.offer.probationMonths,
    );

    const result = await this.prisma.$transaction(async (tx) => {
      const defaultEntity = await tx.legalEntity.findFirst({
        where: { isDefault: true, isActive: true },
        select: { id: true },
      });
      const employeeCode = this.numbering
        ? await this.numbering.next('EMPLOYEE', tx)
        : `EMP-${String((await tx.userProfile.count()) + 1).padStart(4, '0')}`;

      const user = await tx.user.create({
        data: {
          email: workEmail,
          passwordHash,
          name: handover.application.candidate.fullName,
          role: UserRole.EMPLOYEE,
          legalEntityId: defaultEntity?.id ?? null,
          departmentId: handover.offer.departmentId,
          designationId: handover.offer.designationId,
          managerId: handover.offer.reportingManagerId,
          mustChangePassword: true,
          isActive: true,
        },
      });

      const initialStatus =
        handover.offer.probationMonths > 0
          ? EmploymentStatus.PROBATION
          : EmploymentStatus.ACTIVE;

      await tx.userProfile.create({
        data: {
          userId: user.id,
          employeeCode,
          phone: handover.application.candidate.phone,
          personalEmail: handover.application.candidate.email,
          joiningDate,
          employmentType: handover.offer.employmentType,
          employmentStatus: initialStatus,
          probationEndDate:
            handover.offer.probationMonths > 0 ? probationEndDate : null,
          workLocation: handover.offer.workLocation,
        },
      });

      if (defaultEntity) {
        const hireEventNumber = this.numbering
          ? await this.numbering.next('LIFECYCLE_EVENT', tx)
          : `EVT-${Date.now()}`;
        const hireEvent = await tx.lifecycleEvent.create({
          data: {
            eventNumber: hireEventNumber,
            employeeId: user.id,
            legalEntityId: defaultEntity.id,
            eventType: LifecycleEventType.HIRE,
            effectiveDate: joiningDate,
            status: LifecycleEventStatus.APPLIED,
            proposedJson: {
              legalEntityId: defaultEntity.id,
              departmentId: handover.offer.departmentId,
              designationId: handover.offer.designationId,
              managerId: handover.offer.reportingManagerId,
              employmentType: handover.offer.employmentType,
              employmentStatus: initialStatus,
            },
            reason: `Hired via Offer ${handover.offer.offerNumber}`,
            appliedAt: new Date(),
            appliedById: actor.userId,
            source: 'RECRUITMENT_HANDOVER',
            createdById: actor.userId,
          },
        });
        await tx.employmentRecord.create({
          data: {
            employeeId: user.id,
            legalEntityId: defaultEntity.id,
            departmentId: handover.offer.departmentId,
            designationId: handover.offer.designationId,
            managerId: handover.offer.reportingManagerId,
            employmentType: handover.offer.employmentType,
            employmentStatus: initialStatus,
            assignmentType: AssignmentType.PRIMARY,
            validFrom: joiningDate,
            sourceEventId: hireEvent.id,
          },
        });
      }

      await tx.employeePayrollProfile.create({
        data: {
          userId: user.id,
          isProbationary: handover.offer.probationMonths > 0,
          probationEndDate:
            handover.offer.probationMonths > 0 ? probationEndDate : null,
        },
      });

      await tx.employeeSalaryStructure.create({
        data: {
          userId: user.id,
          effectiveFrom: joiningDate,
          status: SalaryStructureStatus.DRAFT,
          basicSalary: handover.offer.basicSalary,
          grossSalary: handover.offer.grossSalary,
          currency: handover.offer.currency,
          revisionReason: SalaryRevisionReason.NEW_HIRE,
          notes: `Auto-created from Offer ${handover.offer.offerNumber}`,
          createdById: actor.userId,
        },
      });

      const leaveTypes = await tx.leaveType.findMany({
        where: { isActive: true },
        include: { policies: { where: { isActive: true } } },
      });
      const joiningYear = joiningDate.getFullYear();
      const remainingMonths = 12 - joiningDate.getMonth();
      for (const lt of leaveTypes) {
        const policy =
          lt.policies.find(
            (p) =>
              p.employmentType === handover.offer.employmentType &&
              p.designationId === handover.offer.designationId,
          ) ??
          lt.policies.find(
            (p) => p.employmentType === handover.offer.employmentType && !p.designationId,
          ) ??
          lt.policies.find((p) => !p.employmentType && !p.designationId);

        let entitled = policy ? Number(policy.annualQuota) : handover.offer.leaveQuota;
        if (policy?.prorateOnJoin && remainingMonths < 12) {
          entitled = Math.round(((entitled * remainingMonths) / 12) * 2) / 2;
        }

        await tx.leaveBalance.upsert({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: user.id,
              leaveTypeId: lt.id,
              year: joiningYear,
            },
          },
          create: {
            employeeId: user.id,
            leaveTypeId: lt.id,
            year: joiningYear,
            entitled,
          },
          update: {},
        });
      }

      await tx.position.update({
        where: { id: handover.offer.positionId },
        data: {
          filledHeadcount: { increment: 1 },
          reservedHeadcount: { decrement: 1 },
        },
      });

      await tx.application.update({
        where: { id: handover.applicationId },
        data: { status: ApplicationStatus.HIRED },
      });

      const completed = await tx.onboardingHandover.update({
        where: { id: handoverId },
        data: {
          status: HandoverStatus.JOINED,
          confirmedJoiningDate: joiningDate,
          workEmail,
          createdUserId: user.id,
          completedById: actor.userId,
          completedAt: new Date(),
          notes: dto.notes ?? null,
        },
      });

      return { completed, user };
    });

    // Send Day-1 employee welcome & login invite
    await this.mailService.sendEmployeeInvite({
      to: handover.application.candidate.email,
      name: handover.application.candidate.fullName,
      workEmail,
      tempPassword,
    });

    await this.logAudit('OnboardingHandover', handoverId, 'DAY1_JOINED', actor, {
      createdUserId: result.user.id,
      workEmail,
    });

    return result.completed;
  }
}
