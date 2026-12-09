import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class ReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
  ) {}

  async listCampaigns(activeOnly = true) {
    return this.prisma.referralCampaign.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { startsAt: 'desc' },
    });
  }

  async createCampaign(dto: {
    code: string;
    title: string;
    description?: string;
    bonusAmount: number;
    currency?: string;
    retentionDays?: number;
    startsAt?: string;
    endsAt?: string;
  }) {
    return this.prisma.referralCampaign.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        description: dto.description ?? null,
        bonusAmount: dto.bonusAmount,
        currency: dto.currency ?? 'LKR',
        retentionDays: dto.retentionDays ?? 180,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : new Date(),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
      },
    });
  }

  async submitReferral(
    referrerId: string,
    dto: {
      campaignId?: string;
      vacancyId?: string;
      positionTitle: string;
      candidateName: string;
      candidateEmail: string;
      candidatePhone?: string;
      relationship?: string;
      consentConfirmed: boolean;
      notes?: string;
    },
  ) {
    if (!dto.consentConfirmed) {
      throw new BadRequestException('Candidate consent confirmation is required');
    }
    const email = dto.candidateEmail.trim().toLowerCase();

    const duplicate = await this.prisma.employeeReferral.findFirst({
      where: {
        candidateEmail: email,
        status: { notIn: ['REJECTED'] },
      },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Candidate ${email} already has an active referral (${duplicate.referralCode})`,
      );
    }

    const campaign = dto.campaignId
      ? await this.prisma.referralCampaign.findUnique({ where: { id: dto.campaignId } })
      : null;

    const referralCode = await this.numbering.next('REFERRAL', undefined, {
      prefix: 'REF-',
      padding: 5,
    });

    return this.prisma.employeeReferral.create({
      data: {
        referralCode,
        referrerId,
        campaignId: campaign?.id ?? null,
        vacancyId: dto.vacancyId ?? null,
        positionTitle: dto.positionTitle.trim(),
        candidateName: dto.candidateName.trim(),
        candidateEmail: email,
        candidatePhone: dto.candidatePhone ?? null,
        relationship: dto.relationship ?? null,
        consentConfirmed: true,
        notes: dto.notes ?? null,
        bonusAmount: campaign ? campaign.bonusAmount : null,
      },
      include: { campaign: true },
    });
  }

  async listReferrals(referrerId?: string) {
    return this.prisma.employeeReferral.findMany({
      where: referrerId ? { referrerId } : undefined,
      include: { campaign: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(
    id: string,
    reviewerId: string,
    dto: { status: string; bonusAmount?: number },
  ) {
    const ref = await this.prisma.employeeReferral.findUnique({
      where: { id },
      include: { campaign: true },
    });
    if (!ref) throw new NotFoundException('Referral not found');

    const now = new Date();
    const isHired = dto.status === 'HIRED';
    const retentionDays = ref.campaign?.retentionDays ?? 180;
    const eligibleBonusDate = isHired
      ? new Date(now.getTime() + retentionDays * 86_400_000)
      : ref.eligibleBonusDate;

    const bonusStatus =
      dto.status === 'BONUS_APPROVED'
        ? 'APPROVED'
        : dto.status === 'PAID'
          ? 'PAID'
          : dto.status === 'REJECTED'
            ? 'INELIGIBLE'
            : ref.bonusStatus;

    const updated = await this.prisma.employeeReferral.update({
      where: { id },
      data: {
        status: dto.status,
        reviewedById: reviewerId,
        hiredAt: isHired ? now : ref.hiredAt,
        eligibleBonusDate,
        bonusAmount: dto.bonusAmount ?? ref.bonusAmount,
        bonusStatus,
      },
    });

    await this.notifications.notify({
      userIds: [ref.referrerId],
      type: 'REFERRAL_STATUS',
      title: `Referral ${ref.referralCode} Updated`,
      body: `${ref.candidateName} (${ref.positionTitle}) is now ${dto.status}.`,
      linkUrl: '/me/referrals',
      entityType: 'EMPLOYEE_REFERRAL',
      entityId: ref.id,
    });

    return updated;
  }

  async getLeaderboard() {
    const all = await this.prisma.employeeReferral.findMany({
      select: {
        referrerId: true,
        status: true,
        bonusStatus: true,
        bonusAmount: true,
      },
    });

    const stats = new Map<
      string,
      { referrerId: string; total: number; hires: number; paidBonuses: number }
    >();

    for (const r of all) {
      const entry = stats.get(r.referrerId) ?? {
        referrerId: r.referrerId,
        total: 0,
        hires: 0,
        paidBonuses: 0,
      };
      entry.total += 1;
      if (['HIRED', 'RETENTION_MET', 'BONUS_APPROVED', 'PAID'].includes(r.status)) {
        entry.hires += 1;
      }
      if (r.bonusStatus === 'PAID') {
        entry.paidBonuses += 1;
      }
      stats.set(r.referrerId, entry);
    }

    const userIds = Array.from(stats.keys());
    const users = userIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u.name]));

    return Array.from(stats.values())
      .map((s) => ({
        ...s,
        employeeName: userMap.get(s.referrerId) ?? 'Employee',
      }))
      .sort((a, b) => b.hires - a.hires || b.total - a.total);
  }
}
