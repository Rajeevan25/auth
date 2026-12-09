import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class PoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listPolicies(filters?: { category?: string; status?: string; publishedOnly?: boolean }) {
    return this.prisma.companyPolicy.findMany({
      where: {
        ...(filters?.category ? { category: filters.category } : {}),
        ...(filters?.publishedOnly
          ? { status: 'PUBLISHED' }
          : filters?.status
            ? { status: filters.status }
            : {}),
      },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: { exceptions: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getPolicyDetail(id: string) {
    const policy = await this.prisma.companyPolicy.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          include: {
            _count: { select: { acks: true } },
            campaigns: true,
          },
        },
        exceptions: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!policy) throw new NotFoundException('Policy not found');
    return policy;
  }

  async createPolicy(
    actorId: string,
    dto: {
      code: string;
      title: string;
      category: string;
      description?: string;
      requiresAck?: boolean;
      reviewCycleDays?: number;
      versionNumber?: string;
      content: string;
      changeSummary?: string;
      effectiveDate?: string;
      publishNow?: boolean;
    },
  ) {
    if (!dto.code?.trim() || !dto.title?.trim() || !dto.content?.trim()) {
      throw new BadRequestException('Code, title, and content are required');
    }

    const effectiveDate = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const publishNow = Boolean(dto.publishNow);
    const reviewDays = dto.reviewCycleDays ?? 365;
    const expiryDate = new Date(effectiveDate.getTime() + reviewDays * 86_400_000);

    return this.prisma.$transaction(async (tx) => {
      const policy = await tx.companyPolicy.create({
        data: {
          code: dto.code.trim().toUpperCase(),
          title: dto.title.trim(),
          category: dto.category.trim(),
          description: dto.description?.trim() ?? null,
          ownerId: actorId,
          status: publishNow ? 'PUBLISHED' : 'DRAFT',
          requiresAck: dto.requiresAck ?? true,
          reviewCycleDays: reviewDays,
        },
      });

      const version = await tx.companyPolicyVersion.create({
        data: {
          policyId: policy.id,
          versionNumber: dto.versionNumber?.trim() || '1.0',
          content: dto.content,
          changeSummary: dto.changeSummary?.trim() ?? 'Initial version',
          effectiveDate,
          expiryDate,
          status: publishNow ? 'PUBLISHED' : 'DRAFT',
          authorId: actorId,
          approvedById: publishNow ? actorId : null,
          publishedAt: publishNow ? new Date() : null,
        },
      });

      return { ...policy, versions: [version] };
    });
  }

  async createVersion(
    policyId: string,
    actorId: string,
    dto: {
      versionNumber: string;
      content: string;
      changeSummary?: string;
      effectiveDate?: string;
    },
  ) {
    const policy = await this.prisma.companyPolicy.findUnique({ where: { id: policyId } });
    if (!policy) throw new NotFoundException('Policy not found');

    const effectiveDate = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const expiryDate = new Date(
      effectiveDate.getTime() + policy.reviewCycleDays * 86_400_000,
    );

    return this.prisma.companyPolicyVersion.create({
      data: {
        policyId,
        versionNumber: dto.versionNumber.trim(),
        content: dto.content,
        changeSummary: dto.changeSummary?.trim() ?? null,
        effectiveDate,
        expiryDate,
        status: 'DRAFT',
        authorId: actorId,
      },
    });
  }

  async publishVersion(
    versionId: string,
    actorId: string,
    dto?: { launchCampaign?: boolean; dueDate?: string; targetScope?: string },
  ) {
    const version = await this.prisma.companyPolicyVersion.findUnique({
      where: { id: versionId },
      include: { policy: true },
    });
    if (!version) throw new NotFoundException('Policy version not found');

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.companyPolicyVersion.updateMany({
        where: {
          policyId: version.policyId,
          status: 'PUBLISHED',
          id: { not: versionId },
        },
        data: { status: 'SUPERSEDED' },
      });

      const published = await tx.companyPolicyVersion.update({
        where: { id: versionId },
        data: {
          status: 'PUBLISHED',
          approvedById: actorId,
          publishedAt: now,
        },
      });

      await tx.companyPolicy.update({
        where: { id: version.policyId },
        data: { status: 'PUBLISHED' },
      });

      let campaign = null;
      if (dto?.launchCampaign ?? version.policy.requiresAck) {
        campaign = await tx.policyAckCampaign.create({
          data: {
            policyVersionId: versionId,
            title: `${version.policy.title} (v${version.versionNumber}) Acknowledgment`,
            targetScope: dto?.targetScope ?? 'ALL',
            dueDate: dto?.dueDate ? new Date(dto.dueDate) : null,
            status: 'ACTIVE',
            createdById: actorId,
          },
        });
      }

      return { published, campaign };
    });

    if (result.campaign) {
      const users = await this.prisma.user.findMany({
        where: { isActive: true },
        select: { id: true },
        take: 200,
      });
      await this.notifications.notify({
        userIds: users.map((u) => u.id),
        type: 'POLICY_PUBLISHED',
        title: `Policy Update: ${version.policy.title} v${version.versionNumber}`,
        body: 'Please review and acknowledge the updated company policy.',
        linkUrl: '/me/policies',
        entityType: 'POLICY_VERSION',
        entityId: versionId,
      });
    }

    return result;
  }

  async getMyPolicies(employeeId: string) {
    const [publishedPolicies, myAcks] = await Promise.all([
      this.prisma.companyPolicy.findMany({
        where: { status: 'PUBLISHED' },
        include: {
          versions: {
            where: { status: 'PUBLISHED' },
            orderBy: { publishedAt: 'desc' },
            take: 1,
            include: {
              campaigns: {
                where: { status: 'ACTIVE' },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          },
        },
        orderBy: { title: 'asc' },
      }),
      this.prisma.companyPolicyAck.findMany({
        where: { employeeId },
        orderBy: { acknowledgedAt: 'desc' },
      }),
    ]);

    const ackByVersionId = new Map(myAcks.map((a) => [a.policyVersionId, a]));

    return publishedPolicies
      .filter((p) => p.versions.length > 0)
      .map((p) => {
        const latestVersion = p.versions[0];
        const ack = ackByVersionId.get(latestVersion.id) ?? null;
        return {
          policyId: p.id,
          code: p.code,
          title: p.title,
          category: p.category,
          description: p.description,
          requiresAck: p.requiresAck,
          latestVersion,
          campaign: latestVersion.campaigns[0] ?? null,
          acknowledged: Boolean(ack),
          acknowledgment: ack,
        };
      });
  }

  async acknowledgeVersion(
    versionId: string,
    employeeId: string,
    dto: { campaignId?: string; ackStatement?: string },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const version = await this.prisma.companyPolicyVersion.findUnique({
      where: { id: versionId },
    });
    if (!version || version.status !== 'PUBLISHED') {
      throw new BadRequestException('Only published policy versions can be acknowledged');
    }

    return this.prisma.companyPolicyAck.upsert({
      where: {
        policyVersionId_employeeId: {
          policyVersionId: versionId,
          employeeId,
        },
      },
      update: {},
      create: {
        campaignId: dto.campaignId ?? null,
        policyVersionId: versionId,
        employeeId,
        ackStatement:
          dto.ackStatement ?? 'I confirm I have read and understood this policy.',
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });
  }

  async getComplianceOverview() {
    const [activeEmployees, publishedPolicies, exceptionsPending] = await Promise.all([
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.companyPolicy.findMany({
        where: { status: 'PUBLISHED' },
        include: {
          versions: {
            where: { status: 'PUBLISHED' },
            take: 1,
            include: { _count: { select: { acks: true } } },
          },
        },
      }),
      this.prisma.policyException.count({ where: { status: 'PENDING' } }),
    ]);

    const policyCompliance = publishedPolicies
      .filter((p) => p.versions.length > 0)
      .map((p) => {
        const v = p.versions[0];
        const ackCount = v._count.acks;
        const rate =
          activeEmployees > 0
            ? Math.min(100, Math.round((ackCount / activeEmployees) * 100))
            : 0;
        return {
          policyId: p.id,
          code: p.code,
          title: p.title,
          category: p.category,
          versionNumber: v.versionNumber,
          expiryDate: v.expiryDate,
          requiresAck: p.requiresAck,
          acknowledgedCount: ackCount,
          targetCount: activeEmployees,
          complianceRate: rate,
        };
      });

    return {
      activeEmployees,
      publishedCount: publishedPolicies.length,
      exceptionsPending,
      policyCompliance,
    };
  }

  async listExceptions(employeeId?: string) {
    return this.prisma.policyException.findMany({
      where: employeeId ? { employeeId } : undefined,
      include: { policy: { select: { id: true, code: true, title: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async requestException(
    employeeId: string,
    dto: { policyId: string; departmentId?: string; reason: string; validUntil?: string },
  ) {
    if (!dto.reason?.trim()) {
      throw new BadRequestException('Reason is required');
    }
    return this.prisma.policyException.create({
      data: {
        policyId: dto.policyId,
        employeeId,
        departmentId: dto.departmentId ?? null,
        reason: dto.reason.trim(),
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
      },
      include: { policy: { select: { id: true, code: true, title: true } } },
    });
  }

  async reviewException(
    id: string,
    reviewerId: string,
    dto: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string },
  ) {
    return this.prisma.policyException.update({
      where: { id },
      data: {
        status: dto.status,
        reviewedById: reviewerId,
        reviewNote: dto.reviewNote ?? null,
      },
    });
  }
}
