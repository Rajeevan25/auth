import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

function computeBoxLabel(perf: string, pot: string): string {
  if (perf === 'HIGH' && pot === 'HIGH') return 'Exceptional Talent';
  if (perf === 'MODERATE' && pot === 'HIGH') return 'High Potential';
  if (perf === 'HIGH' && pot === 'MODERATE') return 'High Performer';
  if (perf === 'LOW' && pot === 'HIGH') return 'Emerging Talent';
  if (perf === 'MODERATE' && pot === 'MODERATE') return 'Core Contributor';
  if (perf === 'HIGH' && pot === 'LOW') return 'Effective Contributor';
  if (perf === 'LOW' && pot === 'MODERATE') return 'Developing';
  return 'Needs Support';
}

@Injectable()
export class SuccessionService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [positions, placements, highRisk] = await Promise.all([
      this.prisma.criticalPosition.findMany({
        include: { successors: true },
      }),
      this.prisma.talentNineBoxPlacement.count(),
      this.prisma.talentNineBoxPlacement.count({
        where: { flightRiskLevel: 'HIGH' },
      }),
    ]);

    const uncoveredPositions = positions.filter(
      (p) => !p.successors.some((s) => s.readinessLevel === 'READY_NOW'),
    ).length;

    return {
      criticalPositions: positions.length,
      uncoveredPositions,
      nineBoxPlacements: placements,
      highFlightRiskCount: highRisk,
    };
  }

  async listCycles() {
    return this.prisma.talentReviewCycle.findMany({
      include: { _count: { select: { placements: true } } },
      orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createCycle(dto: { code: string; title: string; year: number }) {
    return this.prisma.talentReviewCycle.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        year: dto.year,
      },
    });
  }

  async listPlacements(cycleId: string) {
    const placements = await this.prisma.talentNineBoxPlacement.findMany({
      where: { cycleId },
      orderBy: { updatedAt: 'desc' },
    });

    const empIds = placements.map((p) => p.employeeId);
    const users = empIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: empIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return placements.map((p) => ({
      ...p,
      employee: userMap.get(p.employeeId) ?? null,
    }));
  }

  async upsertPlacement(
    cycleId: string,
    assessorId: string,
    dto: {
      employeeId: string;
      performance: 'LOW' | 'MODERATE' | 'HIGH';
      potential: 'LOW' | 'MODERATE' | 'HIGH';
      flightRiskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
      flightRiskBasis?: string;
    },
  ) {
    const boxLabel = computeBoxLabel(dto.performance, dto.potential);
    return this.prisma.talentNineBoxPlacement.upsert({
      where: { cycleId_employeeId: { cycleId, employeeId: dto.employeeId } },
      update: {
        assessorId,
        originalPerformance: dto.performance,
        originalPotential: dto.potential,
        boxLabel,
        flightRiskLevel: dto.flightRiskLevel ?? 'LOW',
        flightRiskBasis: dto.flightRiskBasis ?? null,
      },
      create: {
        cycleId,
        employeeId: dto.employeeId,
        assessorId,
        originalPerformance: dto.performance,
        originalPotential: dto.potential,
        boxLabel,
        flightRiskLevel: dto.flightRiskLevel ?? 'LOW',
        flightRiskBasis: dto.flightRiskBasis ?? null,
      },
    });
  }

  async calibratePlacement(
    placementId: string,
    calibratedById: string,
    dto: {
      calibratedPerf: 'LOW' | 'MODERATE' | 'HIGH';
      calibratedPotential: 'LOW' | 'MODERATE' | 'HIGH';
      calibrationNote: string;
    },
  ) {
    const existing = await this.prisma.talentNineBoxPlacement.findUnique({
      where: { id: placementId },
    });
    if (!existing) throw new NotFoundException('Placement not found');

    return this.prisma.talentNineBoxPlacement.update({
      where: { id: placementId },
      data: {
        calibratedPerf: dto.calibratedPerf,
        calibratedPotential: dto.calibratedPotential,
        boxLabel: computeBoxLabel(dto.calibratedPerf, dto.calibratedPotential),
        calibrationNote: dto.calibrationNote,
        calibratedById,
      },
    });
  }

  async listCriticalPositions() {
    const positions = await this.prisma.criticalPosition.findMany({
      include: { successors: true },
      orderBy: { createdAt: 'desc' },
    });

    const empIds = Array.from(
      new Set([
        ...positions.map((p) => p.currentHolderId).filter((x): x is string => Boolean(x)),
        ...positions.flatMap((p) => p.successors.map((s) => s.candidateEmployeeId)),
      ]),
    );
    const users = empIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: empIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return positions.map((p) => ({
      ...p,
      currentHolder: p.currentHolderId ? userMap.get(p.currentHolderId) ?? null : null,
      successors: p.successors.map((s) => ({
        ...s,
        candidate: userMap.get(s.candidateEmployeeId) ?? null,
      })),
    }));
  }

  async createCriticalPosition(dto: {
    title: string;
    departmentName: string;
    currentHolderId?: string;
    criticalityLevel?: string;
    vacancyImpact?: string;
    vacancyRisk?: string;
    replacementTimeline?: string;
  }) {
    return this.prisma.criticalPosition.create({
      data: {
        title: dto.title.trim(),
        departmentName: dto.departmentName.trim(),
        currentHolderId: dto.currentHolderId ?? null,
        criticalityLevel: dto.criticalityLevel ?? 'HIGH',
        vacancyImpact: dto.vacancyImpact ?? null,
        vacancyRisk: dto.vacancyRisk ?? 'MEDIUM',
        replacementTimeline: dto.replacementTimeline ?? null,
      },
    });
  }

  async addSuccessor(
    criticalPositionId: string,
    assessedById: string,
    dto: {
      candidateEmployeeId: string;
      readinessLevel: string;
      competencyGaps?: string;
      developmentNotes?: string;
    },
  ) {
    return this.prisma.successionCandidate.upsert({
      where: {
        criticalPositionId_candidateEmployeeId: {
          criticalPositionId,
          candidateEmployeeId: dto.candidateEmployeeId,
        },
      },
      update: {
        readinessLevel: dto.readinessLevel,
        competencyGaps: dto.competencyGaps ?? null,
        developmentNotes: dto.developmentNotes ?? null,
        assessedById,
        lastReviewDate: new Date(),
      },
      create: {
        criticalPositionId,
        candidateEmployeeId: dto.candidateEmployeeId,
        readinessLevel: dto.readinessLevel,
        competencyGaps: dto.competencyGaps ?? null,
        developmentNotes: dto.developmentNotes ?? null,
        assessedById,
      },
    });
  }
}
