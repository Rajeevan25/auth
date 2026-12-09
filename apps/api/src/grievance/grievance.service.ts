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

export interface GrievanceActor {
  userId: string;
  role: string;
}

@Injectable()
export class GrievanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
  ) {}

  private async assertAccess(caseId: string, actor: GrievanceActor) {
    const gc = await this.prisma.grievanceCase.findUnique({
      where: { id: caseId },
      include: { accessMembers: true },
    });
    if (!gc) throw new NotFoundException('Grievance case not found');

    if (gc.subjectEmployeeId === actor.userId) {
      throw new ForbiddenException(
        'Conflict of interest: subject of a grievance cannot access investigation records',
      );
    }

    if (gc.reporterId && gc.reporterId === actor.userId) {
      return { gc, isInvestigator: false };
    }

    const isLead = gc.leadInvestigatorId === actor.userId;
    const isMember = gc.accessMembers.some((m) => m.userId === actor.userId);
    const isTriageHrManager =
      !gc.leadInvestigatorId && actor.role === UserRole.HR_MANAGER;

    if (!isLead && !isMember && !isTriageHrManager) {
      throw new ForbiddenException(
        'Restricted ethical wall: access limited to assigned investigation team',
      );
    }

    return { gc, isInvestigator: true };
  }

  async submitGrievance(
    actor: GrievanceActor,
    dto: {
      isAnonymous?: boolean;
      subjectEmployeeId?: string;
      caseType?: string;
      severity?: string;
      title: string;
      description: string;
    },
  ) {
    if (!dto.title?.trim() || !dto.description?.trim()) {
      throw new BadRequestException('Title and description are required');
    }

    const caseNumber = await this.numbering.next('GRIEVANCE', undefined, {
      prefix: 'GRV-',
      padding: 5,
    });

    const created = await this.prisma.grievanceCase.create({
      data: {
        caseNumber,
        reporterId: dto.isAnonymous ? null : actor.userId,
        isAnonymous: Boolean(dto.isAnonymous),
        subjectEmployeeId: dto.subjectEmployeeId ?? null,
        caseType: dto.caseType ?? 'GRIEVANCE',
        severity: dto.severity ?? 'MEDIUM',
        title: dto.title.trim(),
        description: dto.description.trim(),
      },
    });

    const hrManagers = await this.prisma.user.findMany({
      where: {
        role: UserRole.HR_MANAGER,
        isActive: true,
        ...(dto.subjectEmployeeId ? { id: { not: dto.subjectEmployeeId } } : {}),
      },
      select: { id: true },
      take: 5,
    });

    await this.notifications.notify({
      userIds: hrManagers.map((u) => u.id),
      type: 'GRIEVANCE_SUBMITTED',
      title: `Restricted Case ${created.caseNumber} Logged`,
      body: 'A confidential grievance/ethics case requires triage.',
      linkUrl: '/hr/grievances',
      entityType: 'GRIEVANCE_CASE',
      entityId: created.id,
    });

    return {
      id: created.id,
      caseNumber: created.caseNumber,
      status: created.status,
      isAnonymous: created.isAnonymous,
    };
  }

  async listCases(actor: GrievanceActor, scope: 'mine' | 'restricted') {
    if (scope === 'mine') {
      return this.prisma.grievanceCase.findMany({
        where: { reporterId: actor.userId },
        select: {
          id: true,
          caseNumber: true,
          caseType: true,
          severity: true,
          title: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return this.prisma.grievanceCase.findMany({
      where: {
        AND: [
          {
            OR: [
              { subjectEmployeeId: null },
              { subjectEmployeeId: { not: actor.userId } },
            ],
          },
          {
            OR: [
              { leadInvestigatorId: actor.userId },
              { accessMembers: { some: { userId: actor.userId } } },
              ...(actor.role === UserRole.HR_MANAGER ? [{ leadInvestigatorId: null }] : []),
            ],
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCaseDetail(caseId: string, actor: GrievanceActor) {
    const { isInvestigator } = await this.assertAccess(caseId, actor);

    const gc = await this.prisma.grievanceCase.findUnique({
      where: { id: caseId },
      include: {
        investigations: isInvestigator ? { orderBy: { createdAt: 'asc' } } : false,
        disciplinaryActions: isInvestigator,
        appeals: true,
        accessMembers: isInvestigator,
      },
    });
    if (!gc) throw new NotFoundException('Grievance case not found');
    return gc;
  }

  async assignInvestigator(
    caseId: string,
    actor: GrievanceActor,
    dto: { investigatorId: string; roleInCase?: string },
  ) {
    const { gc } = await this.assertAccess(caseId, actor);
    if (gc.subjectEmployeeId === dto.investigatorId) {
      throw new BadRequestException('Subject cannot be assigned as investigator');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.grievanceCase.update({
        where: { id: caseId },
        data: {
          leadInvestigatorId: gc.leadInvestigatorId ?? dto.investigatorId,
          status: gc.status === 'INTAKE' ? 'INVESTIGATION' : gc.status,
        },
      });

      await tx.grievanceAccessMember.upsert({
        where: { caseId_userId: { caseId, userId: dto.investigatorId } },
        update: { roleInCase: dto.roleInCase ?? 'INVESTIGATOR' },
        create: {
          caseId,
          userId: dto.investigatorId,
          roleInCase: dto.roleInCase ?? 'INVESTIGATOR',
          grantedById: actor.userId,
        },
      });

      return updated;
    });
  }

  async addInvestigationNote(
    caseId: string,
    actor: GrievanceActor,
    dto: { noteType?: string; content: string },
  ) {
    const { isInvestigator } = await this.assertAccess(caseId, actor);
    if (!isInvestigator) {
      throw new ForbiddenException('Only assigned investigators can add investigation notes');
    }
    return this.prisma.grievanceInvestigationNote.create({
      data: {
        caseId,
        authorId: actor.userId,
        noteType: dto.noteType ?? 'FINDING',
        content: dto.content.trim(),
      },
    });
  }

  async updateStatus(
    caseId: string,
    actor: GrievanceActor,
    dto: { status: string; outcomeSummary?: string; legalHold?: boolean },
  ) {
    const { isInvestigator } = await this.assertAccess(caseId, actor);
    if (!isInvestigator) {
      throw new ForbiddenException('Only assigned investigators can update case status');
    }
    return this.prisma.grievanceCase.update({
      where: { id: caseId },
      data: {
        status: dto.status,
        outcomeSummary: dto.outcomeSummary ?? undefined,
        legalHold: dto.legalHold ?? undefined,
        closedAt: dto.status === 'CLOSED' ? new Date() : undefined,
      },
    });
  }

  async issueDisciplinaryAction(
    caseId: string,
    actor: GrievanceActor,
    dto: {
      employeeId: string;
      actionType: string;
      description: string;
      effectiveAt?: string;
      expiresAt?: string;
    },
  ) {
    const { isInvestigator } = await this.assertAccess(caseId, actor);
    if (!isInvestigator) {
      throw new ForbiddenException('Only assigned investigators can issue disciplinary actions');
    }
    return this.prisma.disciplinaryAction.create({
      data: {
        caseId,
        employeeId: dto.employeeId,
        actionType: dto.actionType,
        description: dto.description.trim(),
        issuedById: actor.userId,
        effectiveAt: dto.effectiveAt ? new Date(dto.effectiveAt) : new Date(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
  }

  async submitAppeal(
    caseId: string,
    actor: GrievanceActor,
    dto: { grounds: string },
  ) {
    await this.assertAccess(caseId, actor);
    return this.prisma.grievanceAppeal.create({
      data: {
        caseId,
        appellantId: actor.userId,
        grounds: dto.grounds.trim(),
      },
    });
  }
}
