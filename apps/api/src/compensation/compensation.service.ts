import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class CompensationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listCycles() {
    return this.prisma.compensationCycle.findMany({
      include: {
        budgetPools: true,
        meritRules: true,
        _count: { select: { proposals: true } },
      },
      orderBy: [{ cycleYear: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createCycle(
    actorId: string,
    dto: {
      code: string;
      title: string;
      cycleYear: number;
      currency?: string;
      totalBudget: number;
      effectiveDate: string;
    },
  ) {
    if (!dto.code?.trim() || !dto.title?.trim()) {
      throw new BadRequestException('Cycle code and title are required');
    }

    return this.prisma.compensationCycle.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        cycleYear: dto.cycleYear,
        currency: dto.currency ?? 'LKR',
        totalBudget: dto.totalBudget,
        effectiveDate: new Date(dto.effectiveDate),
        createdById: actorId,
        meritRules: {
          create: [
            { performanceLabel: 'EXCEPTIONAL', minPercent: 8, maxPercent: 12 },
            { performanceLabel: 'EXCEEDS', minPercent: 6, maxPercent: 8 },
            { performanceLabel: 'MEETS', minPercent: 3, maxPercent: 5 },
            { performanceLabel: 'NEEDS_IMPROVEMENT', minPercent: 0, maxPercent: 2 },
          ],
        },
      },
      include: { meritRules: true, budgetPools: true },
    });
  }

  async upsertBudgetPool(
    cycleId: string,
    dto: { departmentName: string; allocatedBudget: number },
  ) {
    return this.prisma.compensationBudgetPool.upsert({
      where: {
        cycleId_departmentName: {
          cycleId,
          departmentName: dto.departmentName.trim(),
        },
      },
      update: { allocatedBudget: dto.allocatedBudget },
      create: {
        cycleId,
        departmentName: dto.departmentName.trim(),
        allocatedBudget: dto.allocatedBudget,
      },
    });
  }

  async getWorksheet(cycleId: string, managerId?: string) {
    const cycle = await this.prisma.compensationCycle.findUnique({
      where: { id: cycleId },
      include: { budgetPools: true, meritRules: true },
    });
    if (!cycle) throw new NotFoundException('Compensation cycle not found');

    const proposals = await this.prisma.compensationProposal.findMany({
      where: {
        cycleId,
        ...(managerId ? { managerId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const empIds = proposals.map((p) => p.employeeId);
    const users = empIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: empIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      cycle,
      proposals: proposals.map((p) => ({
        ...p,
        employee: userMap.get(p.employeeId) ?? null,
      })),
    };
  }

  async upsertProposal(
    cycleId: string,
    managerId: string,
    dto: {
      employeeId: string;
      departmentName?: string;
      currentSalary: number;
      performanceRating?: string;
      proposedIncreasePct: number;
      proposedBonus?: number;
      justification?: string;
      submit?: boolean;
    },
  ) {
    const proposedNewSalary = Number(
      (dto.currentSalary * (1 + dto.proposedIncreasePct / 100)).toFixed(2),
    );

    const proposal = await this.prisma.compensationProposal.upsert({
      where: {
        cycleId_employeeId: { cycleId, employeeId: dto.employeeId },
      },
      update: {
        managerId,
        departmentName: dto.departmentName ?? null,
        currentSalary: dto.currentSalary,
        performanceRating: dto.performanceRating ?? null,
        proposedIncreasePct: dto.proposedIncreasePct,
        proposedNewSalary,
        proposedBonus: dto.proposedBonus ?? 0,
        justification: dto.justification ?? null,
        status: dto.submit ? 'SUBMITTED' : 'DRAFT',
      },
      create: {
        cycleId,
        employeeId: dto.employeeId,
        managerId,
        departmentName: dto.departmentName ?? null,
        currentSalary: dto.currentSalary,
        performanceRating: dto.performanceRating ?? null,
        proposedIncreasePct: dto.proposedIncreasePct,
        proposedNewSalary,
        proposedBonus: dto.proposedBonus ?? 0,
        justification: dto.justification ?? null,
        status: dto.submit ? 'SUBMITTED' : 'DRAFT',
      },
    });

    if (dto.departmentName) {
      const deptProposals = await this.prisma.compensationProposal.findMany({
        where: { cycleId, departmentName: dto.departmentName },
      });
      const totalProposed = deptProposals.reduce(
        (sum, p) =>
          sum +
          (Number(p.proposedNewSalary) - Number(p.currentSalary)) +
          Number(p.proposedBonus),
        0,
      );
      await this.prisma.compensationBudgetPool.updateMany({
        where: { cycleId, departmentName: dto.departmentName },
        data: { proposedAmount: totalProposed },
      });
    }

    return proposal;
  }

  async reviewProposal(
    proposalId: string,
    actorId: string,
    dto: { status: 'APPROVED' | 'REJECTED' | 'HR_REVIEWED'; hrComment?: string },
  ) {
    const proposal = await this.prisma.compensationProposal.findUnique({
      where: { id: proposalId },
      include: { cycle: true },
    });
    if (!proposal) throw new NotFoundException('Proposal not found');

    const updated = await this.prisma.compensationProposal.update({
      where: { id: proposalId },
      data: {
        status: dto.status,
        hrComment: dto.hrComment ?? proposal.hrComment,
        approvedById: dto.status === 'APPROVED' ? actorId : proposal.approvedById,
        approvedAt: dto.status === 'APPROVED' ? new Date() : proposal.approvedAt,
      },
    });

    if (dto.status === 'APPROVED') {
      await this.notifications.notify({
        userIds: [proposal.employeeId],
        type: 'COMPENSATION_APPROVED',
        title: `Compensation Review Approved (${proposal.cycle.title})`,
        body: `Effective ${new Date(proposal.cycle.effectiveDate).toLocaleDateString()}.`,
        linkUrl: '/me/total-rewards',
        entityType: 'COMPENSATION_PROPOSAL',
        entityId: proposal.id,
      });
    }

    return updated;
  }

  async getMyTotalRewards(employeeId: string) {
    const snapshots = await this.prisma.totalRewardsSnapshot.findMany({
      where: { employeeId },
      orderBy: { year: 'desc' },
    });

    if (snapshots.length > 0) return snapshots;

    // Fallback: build live preview from latest approved compensation proposal or salary structure
    const latestApproved = await this.prisma.compensationProposal.findFirst({
      where: { employeeId, status: 'APPROVED' },
      orderBy: { approvedAt: 'desc' },
      include: { cycle: true },
    });

    if (latestApproved) {
      return [
        {
          id: 'preview',
          employeeId,
          year: latestApproved.cycle.cycleYear,
          currency: latestApproved.cycle.currency,
          baseSalaryAnnual: String(Number(latestApproved.proposedNewSalary) * 12),
          allowancesAnnual: '0',
          bonusActual: String(latestApproved.proposedBonus),
          employerBenefitsValue: '0',
          retirementContrib: '0',
          notes: `Estimated from approved ${latestApproved.cycle.title}`,
          generatedAt: new Date().toISOString(),
        },
      ];
    }

    return [];
  }

  async generateTotalRewardsSnapshot(dto: {
    employeeId: string;
    year: number;
    currency?: string;
    baseSalaryAnnual: number;
    allowancesAnnual?: number;
    bonusActual?: number;
    employerBenefitsValue?: number;
    retirementContrib?: number;
    notes?: string;
  }) {
    return this.prisma.totalRewardsSnapshot.upsert({
      where: {
        employeeId_year: { employeeId: dto.employeeId, year: dto.year },
      },
      update: {
        currency: dto.currency ?? 'LKR',
        baseSalaryAnnual: dto.baseSalaryAnnual,
        allowancesAnnual: dto.allowancesAnnual ?? 0,
        bonusActual: dto.bonusActual ?? 0,
        employerBenefitsValue: dto.employerBenefitsValue ?? 0,
        retirementContrib: dto.retirementContrib ?? 0,
        notes: dto.notes ?? null,
        generatedAt: new Date(),
      },
      create: {
        employeeId: dto.employeeId,
        year: dto.year,
        currency: dto.currency ?? 'LKR',
        baseSalaryAnnual: dto.baseSalaryAnnual,
        allowancesAnnual: dto.allowancesAnnual ?? 0,
        bonusActual: dto.bonusActual ?? 0,
        employerBenefitsValue: dto.employerBenefitsValue ?? 0,
        retirementContrib: dto.retirementContrib ?? 0,
        notes: dto.notes ?? null,
      },
    });
  }
}
