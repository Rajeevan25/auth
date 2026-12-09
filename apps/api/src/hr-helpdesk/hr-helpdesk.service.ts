import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

const HR_ROLES: string[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

const DEFAULT_SLA_POLICIES = [
  { priority: 'CRITICAL', firstResponseMinutes: 60, resolutionMinutes: 240 },
  { priority: 'HIGH', firstResponseMinutes: 240, resolutionMinutes: 480 },
  { priority: 'NORMAL', firstResponseMinutes: 480, resolutionMinutes: 1440 },
  { priority: 'LOW', firstResponseMinutes: 960, resolutionMinutes: 2400 },
];

const DEFAULT_CATEGORIES = [
  {
    code: 'PAYROLL',
    name: 'Payroll & Payslips',
    description: 'Salary, deductions, tax, and payslip inquiries',
    defaultPriority: 'HIGH',
    isConfidential: false,
    subcategories: ['Incorrect salary', 'Payslip request', 'Tax / EPF deduction', 'Bank detail change'],
  },
  {
    code: 'LEAVE',
    name: 'Leave & Attendance',
    description: 'Leave balances, attendance corrections, and shift queries',
    defaultPriority: 'NORMAL',
    isConfidential: false,
    subcategories: ['Leave balance issue', 'Missing attendance', 'Shift adjustment'],
  },
  {
    code: 'DOCUMENTS',
    name: 'HR Letters & Documents',
    description: 'Employment verification, visa, and salary letters',
    defaultPriority: 'NORMAL',
    isConfidential: false,
    subcategories: ['Employment verification letter', 'Salary certificate', 'Visa support letter'],
  },
  {
    code: 'BENEFITS',
    name: 'Benefits & Insurance',
    description: 'Medical insurance, welfare claims, and dependants',
    defaultPriority: 'NORMAL',
    isConfidential: false,
    subcategories: ['Medical insurance card', 'Claim status', 'Add dependant'],
  },
  {
    code: 'CONFIDENTIAL',
    name: 'Confidential HR & Workplace',
    description: 'Restricted cases: harassment, discrimination, medical accommodations',
    defaultPriority: 'HIGH',
    isConfidential: true,
    subcategories: ['Harassment concern', 'Discrimination complaint', 'Medical accommodation', 'Salary dispute'],
  },
  {
    code: 'GENERAL',
    name: 'General HR Inquiry',
    description: 'Policy questions and general workplace support',
    defaultPriority: 'LOW',
    isConfidential: false,
    subcategories: ['Policy clarification', 'Onboarding support', 'Other'],
  },
];

export interface HelpdeskActor {
  userId: string;
  role: string;
}

@Injectable()
export class HrHelpdeskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
  ) {}

  private isHr(role: string): boolean {
    return HR_ROLES.includes(role);
  }

  private async ensureDefaults(): Promise<void> {
    const [catCount, slaCount] = await Promise.all([
      this.prisma.hrCaseCategory.count(),
      this.prisma.hrCaseSlaPolicy.count(),
    ]);

    if (slaCount === 0) {
      await this.prisma.hrCaseSlaPolicy.createMany({
        data: DEFAULT_SLA_POLICIES,
        skipDuplicates: true,
      });
    }

    if (catCount === 0) {
      await this.prisma.hrCaseCategory.createMany({
        data: DEFAULT_CATEGORIES,
        skipDuplicates: true,
      });
    }
  }

  private async assertCaseAccess(caseId: string, actor: HelpdeskActor) {
    const hrCase = await this.prisma.hrCase.findUnique({
      where: { id: caseId },
      include: {
        category: true,
        accessMembers: true,
      },
    });
    if (!hrCase) throw new NotFoundException('HR case not found');

    if (hrCase.employeeId === actor.userId) {
      return { hrCase, isCaseHandler: false };
    }

    if (!this.isHr(actor.role)) {
      throw new ForbiddenException('You do not have access to this HR case');
    }

    if (hrCase.isConfidential) {
      const isAssigned = hrCase.assignedToId === actor.userId;
      const isExplicitMember = hrCase.accessMembers.some((m) => m.userId === actor.userId);
      const isUnassignedHrManager =
        !hrCase.assignedToId && actor.role === UserRole.HR_MANAGER;
      if (!isAssigned && !isExplicitMember && !isUnassignedHrManager) {
        throw new ForbiddenException(
          'Confidential case access restricted to assigned case team',
        );
      }
    }

    return { hrCase, isCaseHandler: true };
  }

  async getOverview(actor: HelpdeskActor) {
    if (!this.isHr(actor.role)) {
      throw new ForbiddenException('HR access required');
    }
    await this.ensureDefaults();

    const visibleWhere = {
      OR: [
        { isConfidential: false },
        { assignedToId: actor.userId },
        { accessMembers: { some: { userId: actor.userId } } },
        ...(actor.role === UserRole.HR_MANAGER ? [{ assignedToId: null }] : []),
      ],
    };

    const [total, openCount, inProgressCount, resolvedCount, breachedCount, rated] =
      await Promise.all([
        this.prisma.hrCase.count({ where: visibleWhere }),
        this.prisma.hrCase.count({
          where: { AND: [visibleWhere, { status: { in: ['OPEN', 'TRIAGED', 'REOPENED'] } }] },
        }),
        this.prisma.hrCase.count({
          where: {
            AND: [
              visibleWhere,
              { status: { in: ['ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_EMPLOYEE', 'WAITING_FOR_DEPARTMENT', 'ESCALATED'] } },
            ],
          },
        }),
        this.prisma.hrCase.count({
          where: { AND: [visibleWhere, { status: { in: ['RESOLVED', 'CLOSED'] } }] },
        }),
        this.prisma.hrCase.count({
          where: { AND: [visibleWhere, { slaBreached: true }] },
        }),
        this.prisma.hrCase.aggregate({
          where: { AND: [visibleWhere, { rating: { not: null } }] },
          _avg: { rating: true },
        }),
      ]);

    return {
      total,
      open: openCount,
      inProgress: inProgressCount,
      resolved: resolvedCount,
      slaBreached: breachedCount,
      avgRating: rated._avg.rating ? Number(rated._avg.rating.toFixed(2)) : null,
    };
  }

  async listCategories() {
    await this.ensureDefaults();
    return this.prisma.hrCaseCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(data: {
    code: string;
    name: string;
    description?: string;
    defaultPriority?: string;
    isConfidential?: boolean;
    subcategories?: string[];
  }) {
    return this.prisma.hrCaseCategory.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        description: data.description,
        defaultPriority: data.defaultPriority ?? 'NORMAL',
        isConfidential: data.isConfidential ?? false,
        subcategories: data.subcategories ?? [],
      },
    });
  }

  async listSlaPolicies() {
    await this.ensureDefaults();
    return this.prisma.hrCaseSlaPolicy.findMany({
      orderBy: { firstResponseMinutes: 'asc' },
    });
  }

  async upsertSlaPolicy(data: {
    priority: string;
    firstResponseMinutes: number;
    resolutionMinutes: number;
  }) {
    return this.prisma.hrCaseSlaPolicy.upsert({
      where: { priority: data.priority },
      update: {
        firstResponseMinutes: data.firstResponseMinutes,
        resolutionMinutes: data.resolutionMinutes,
      },
      create: data,
    });
  }

  async createCase(
    actor: HelpdeskActor,
    dto: {
      categoryId?: string;
      subcategoryName?: string;
      subject: string;
      description: string;
      priority?: string;
      isConfidential?: boolean;
    },
  ) {
    await this.ensureDefaults();
    if (!dto.subject?.trim() || !dto.description?.trim()) {
      throw new BadRequestException('Subject and description are required');
    }

    const category = dto.categoryId
      ? await this.prisma.hrCaseCategory.findUnique({ where: { id: dto.categoryId } })
      : null;

    const priority = dto.priority ?? category?.defaultPriority ?? 'NORMAL';
    const isConfidential = dto.isConfidential ?? category?.isConfidential ?? false;

    const sla = await this.prisma.hrCaseSlaPolicy.findUnique({
      where: { priority },
    });

    const now = new Date();
    const slaResponseDueAt = sla
      ? new Date(now.getTime() + sla.firstResponseMinutes * 60_000)
      : null;
    const slaResolveDueAt = sla
      ? new Date(now.getTime() + sla.resolutionMinutes * 60_000)
      : null;

    const created = await this.prisma.$transaction(async (tx) => {
      const caseNumber = await this.numbering.next('HR_CASE', tx, {
        prefix: 'HRC-',
        padding: 5,
      });

      const hrCase = await tx.hrCase.create({
        data: {
          caseNumber,
          employeeId: actor.userId,
          categoryId: category?.id ?? null,
          subcategoryName: dto.subcategoryName ?? null,
          subject: dto.subject.trim(),
          description: dto.description.trim(),
          priority,
          status: 'OPEN',
          isConfidential,
          slaResponseDueAt,
          slaResolveDueAt,
        },
        include: { category: true },
      });

      await tx.hrCaseStatusHistory.create({
        data: {
          caseId: hrCase.id,
          fromStatus: null,
          toStatus: 'OPEN',
          changedById: actor.userId,
          reason: 'Case submitted',
        },
      });

      return hrCase;
    });

    const hrManagers = await this.prisma.user.findMany({
      where: {
        role: isConfidential ? UserRole.HR_MANAGER : { in: [UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE] },
        isActive: true,
      },
      select: { id: true },
      take: 10,
    });

    await this.notifications.notify({
      userIds: hrManagers.map((u) => u.id),
      type: 'HR_CASE_CREATED',
      title: `New HR Case ${created.caseNumber}`,
      body: isConfidential
        ? 'A confidential HR case has been submitted.'
        : `${created.subject} (${created.priority})`,
      linkUrl: '/hr/helpdesk',
      entityType: 'HR_CASE',
      entityId: created.id,
    });

    return created;
  }

  async listCases(
    actor: HelpdeskActor,
    filters?: { scope?: 'mine' | 'all' | 'unassigned' | 'assigned_to_me'; status?: string; priority?: string },
  ) {
    const scope = filters?.scope ?? (this.isHr(actor.role) ? 'all' : 'mine');

    if (scope === 'mine' || !this.isHr(actor.role)) {
      return this.prisma.hrCase.findMany({
        where: {
          employeeId: actor.userId,
          ...(filters?.status ? { status: filters.status } : {}),
          ...(filters?.priority ? { priority: filters.priority } : {}),
        },
        include: { category: true },
        orderBy: { createdAt: 'desc' },
      });
    }

    const confidentialFilter = {
      OR: [
        { isConfidential: false },
        { assignedToId: actor.userId },
        { accessMembers: { some: { userId: actor.userId } } },
        ...(actor.role === UserRole.HR_MANAGER ? [{ assignedToId: null }] : []),
      ],
    };

    return this.prisma.hrCase.findMany({
      where: {
        AND: [
          confidentialFilter,
          ...(scope === 'unassigned' ? [{ assignedToId: null }] : []),
          ...(scope === 'assigned_to_me' ? [{ assignedToId: actor.userId }] : []),
          ...(filters?.status ? [{ status: filters.status }] : []),
          ...(filters?.priority ? [{ priority: filters.priority }] : []),
        ],
      },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCaseDetail(caseId: string, actor: HelpdeskActor) {
    const { isCaseHandler } = await this.assertCaseAccess(caseId, actor);

    const hrCase = await this.prisma.hrCase.findUnique({
      where: { id: caseId },
      include: {
        category: true,
        messages: {
          where: isCaseHandler ? undefined : { isInternalNote: false },
          orderBy: { createdAt: 'asc' },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        accessMembers: isCaseHandler,
      },
    });

    if (!hrCase) throw new NotFoundException('HR case not found');
    return hrCase;
  }

  async addMessage(
    caseId: string,
    actor: HelpdeskActor,
    dto: { body: string; isInternalNote?: boolean },
  ) {
    if (!dto.body?.trim()) {
      throw new BadRequestException('Message body is required');
    }
    const { hrCase, isCaseHandler } = await this.assertCaseAccess(caseId, actor);
    const isInternalNote = Boolean(dto.isInternalNote);
    if (isInternalNote && !isCaseHandler) {
      throw new ForbiddenException('Only HR handlers can add internal notes');
    }

    const message = await this.prisma.hrCaseMessage.create({
      data: {
        caseId,
        senderId: actor.userId,
        isInternalNote,
        body: dto.body.trim(),
      },
    });

    if (isCaseHandler && !isInternalNote && !hrCase.firstRespondedAt) {
      const now = new Date();
      const breached = hrCase.slaResponseDueAt ? now > hrCase.slaResponseDueAt : false;
      await this.prisma.hrCase.update({
        where: { id: caseId },
        data: {
          firstRespondedAt: now,
          slaBreached: hrCase.slaBreached || breached,
        },
      });
    }

    if (!isInternalNote) {
      const recipientId = isCaseHandler ? hrCase.employeeId : hrCase.assignedToId;
      if (recipientId && recipientId !== actor.userId) {
        await this.notifications.notify({
          userIds: [recipientId],
          type: 'HR_CASE_REPLY',
          title: `Update on ${hrCase.caseNumber}`,
          body: `${hrCase.subject} has a new reply.`,
          linkUrl: isCaseHandler ? '/me/helpdesk' : '/hr/helpdesk',
          entityType: 'HR_CASE',
          entityId: hrCase.id,
        });
      }
    }

    return message;
  }

  async assignCase(
    caseId: string,
    actor: HelpdeskActor,
    dto: { assignedToId: string; assignedTeam?: string },
  ) {
    if (!this.isHr(actor.role)) {
      throw new ForbiddenException('HR access required');
    }
    const { hrCase } = await this.assertCaseAccess(caseId, actor);

    const nextStatus =
      hrCase.status === 'OPEN' || hrCase.status === 'TRIAGED' ? 'ASSIGNED' : hrCase.status;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.hrCase.update({
        where: { id: caseId },
        data: {
          assignedToId: dto.assignedToId,
          assignedTeam: dto.assignedTeam ?? hrCase.assignedTeam,
          status: nextStatus,
        },
      });

      if (hrCase.isConfidential) {
        await tx.hrCaseAccessMember.upsert({
          where: { caseId_userId: { caseId, userId: dto.assignedToId } },
          update: {},
          create: {
            caseId,
            userId: dto.assignedToId,
            grantedById: actor.userId,
          },
        });
      }

      if (nextStatus !== hrCase.status) {
        await tx.hrCaseStatusHistory.create({
          data: {
            caseId,
            fromStatus: hrCase.status,
            toStatus: nextStatus,
            changedById: actor.userId,
            reason: `Assigned to handler`,
          },
        });
      }

      return res;
    });

    await this.notifications.notify({
      userIds: [dto.assignedToId],
      type: 'HR_CASE_ASSIGNED',
      title: `Assigned HR Case ${hrCase.caseNumber}`,
      body: hrCase.subject,
      linkUrl: '/hr/helpdesk',
      entityType: 'HR_CASE',
      entityId: hrCase.id,
    });

    return updated;
  }

  async updateStatus(
    caseId: string,
    actor: HelpdeskActor,
    dto: { status: string; reason?: string },
  ) {
    const { hrCase, isCaseHandler } = await this.assertCaseAccess(caseId, actor);

    if (!isCaseHandler) {
      const allowedEmployeeActions = ['REOPENED', 'CANCELLED', 'CLOSED'];
      if (!allowedEmployeeActions.includes(dto.status)) {
        throw new ForbiddenException('Employees can only reopen, close, or cancel cases');
      }
    }

    const now = new Date();
    const isResolved = dto.status === 'RESOLVED';
    const isClosed = dto.status === 'CLOSED';
    const breached =
      (isResolved || isClosed) && hrCase.slaResolveDueAt
        ? now > hrCase.slaResolveDueAt
        : hrCase.slaBreached;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.hrCase.update({
        where: { id: caseId },
        data: {
          status: dto.status,
          resolvedAt: isResolved ? now : hrCase.resolvedAt,
          closedAt: isClosed ? now : hrCase.closedAt,
          slaBreached: breached,
        },
      });

      await tx.hrCaseStatusHistory.create({
        data: {
          caseId,
          fromStatus: hrCase.status,
          toStatus: dto.status,
          changedById: actor.userId,
          reason: dto.reason ?? null,
        },
      });

      return res;
    });

    if (isCaseHandler) {
      await this.notifications.notify({
        userIds: [hrCase.employeeId],
        type: 'HR_CASE_STATUS',
        title: `Case ${hrCase.caseNumber} is now ${dto.status}`,
        body: hrCase.subject,
        linkUrl: '/me/helpdesk',
        entityType: 'HR_CASE',
        entityId: hrCase.id,
      });
    }

    return updated;
  }

  async grantConfidentialAccess(
    caseId: string,
    actor: HelpdeskActor,
    targetUserId: string,
  ) {
    if (!this.isHr(actor.role)) {
      throw new ForbiddenException('HR access required');
    }
    await this.assertCaseAccess(caseId, actor);
    return this.prisma.hrCaseAccessMember.upsert({
      where: { caseId_userId: { caseId, userId: targetUserId } },
      update: {},
      create: {
        caseId,
        userId: targetUserId,
        grantedById: actor.userId,
      },
    });
  }

  async submitFeedback(
    caseId: string,
    actor: HelpdeskActor,
    dto: { rating: number; comment?: string },
  ) {
    const hrCase = await this.prisma.hrCase.findUnique({ where: { id: caseId } });
    if (!hrCase) throw new NotFoundException('HR case not found');
    if (hrCase.employeeId !== actor.userId) {
      throw new ForbiddenException('Only the case requester can rate resolution');
    }
    if (dto.rating < 1 || dto.rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }

    return this.prisma.hrCase.update({
      where: { id: caseId },
      data: {
        rating: dto.rating,
        feedbackComment: dto.comment ?? null,
      },
    });
  }

  // ── Knowledge Base & Auto-Deflection ──────────────────────────────────────

  async listArticles(filters?: { search?: string; category?: string; includeDrafts?: boolean }) {
    const q = filters?.search?.trim();
    return this.prisma.hrKnowledgeArticle.findMany({
      where: {
        ...(filters?.includeDrafts ? {} : { status: 'PUBLISHED' }),
        ...(filters?.category ? { category: filters.category } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { summary: { contains: q, mode: 'insensitive' } },
                { content: { contains: q, mode: 'insensitive' } },
                { tags: { has: q.toLowerCase() } },
              ],
            }
          : {}),
      },
      orderBy: [{ helpfulCount: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createArticle(
    actor: HelpdeskActor,
    dto: {
      title: string;
      category: string;
      summary?: string;
      content: string;
      tags?: string[];
      status?: string;
    },
  ) {
    if (!this.isHr(actor.role)) {
      throw new ForbiddenException('HR access required');
    }
    const baseSlug = dto.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${baseSlug}-${Date.now().toString(36)}`;
    const status = dto.status ?? 'PUBLISHED';

    return this.prisma.hrKnowledgeArticle.create({
      data: {
        slug,
        title: dto.title.trim(),
        category: dto.category.trim(),
        summary: dto.summary?.trim() ?? null,
        content: dto.content,
        tags: (dto.tags ?? []).map((t) => t.toLowerCase()),
        status,
        authorId: actor.userId,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
      },
    });
  }

  async voteArticle(id: string, helpful: boolean) {
    return this.prisma.hrKnowledgeArticle.update({
      where: { id },
      data: helpful
        ? { helpfulCount: { increment: 1 } }
        : { notHelpfulCount: { increment: 1 } },
    });
  }
}
