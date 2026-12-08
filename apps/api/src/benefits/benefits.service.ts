import { Injectable } from '@nestjs/common';
import { BenefitCategory, UserRole } from '@prisma/client';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundError } from '../utils/errors';

@Injectable()
export class BenefitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly accessScope: AccessScopeService,
  ) {}

  async getOverview() {
    const [plans, activeEnrolments, openClaims] = await Promise.all([
      this.prisma.benefitPlan.count({ where: { isActive: true } }),
      this.prisma.benefitEnrolment.count({ where: { status: 'ACTIVE' } }),
      this.prisma.benefitClaim.count({ where: { status: 'SUBMITTED' } }),
    ]);
    return { plans, activeEnrolments, openClaims };
  }

  async listPlans() {
    return this.prisma.benefitPlan.findMany({
      where: { isActive: true },
      include: { provider: true },
      orderBy: { name: 'asc' },
    });
  }

  async createPlan(dto: {
    code: string;
    name: string;
    category: BenefitCategory;
    employerContribution?: number;
    employeeContribution?: number;
    coverageLimit?: number;
  }) {
    return this.prisma.benefitPlan.create({
      data: {
        code: dto.code.toUpperCase(),
        name: dto.name,
        category: dto.category,
        employerContribution: dto.employerContribution ?? 0,
        employeeContribution: dto.employeeContribution ?? 0,
        coverageLimit: dto.coverageLimit ?? null,
      },
    });
  }

  async enrolEmployee(employeeId: string, planId: string, effectiveFrom: string) {
    const plan = await this.prisma.benefitPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundError('Benefit plan not found');

    return this.prisma.benefitEnrolment.create({
      data: {
        planId,
        employeeId,
        status: 'ACTIVE',
        effectiveFrom: new Date(effectiveFrom),
      },
      include: { plan: true },
    });
  }

  async listEnrolments(employeeId?: string) {
    const rows = await this.prisma.benefitEnrolment.findMany({
      where: employeeId ? { employeeId } : {},
      include: { plan: true, dependants: true },
      orderBy: { createdAt: 'desc' },
    });
    const empIds = Array.from(new Set(rows.map((r) => r.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) => ({ ...r, employee: map.get(r.employeeId) ?? null }));
  }

  async addDependant(
    enrolmentId: string,
    dto: { fullName: string; relationship: string; dateOfBirth?: string },
  ) {
    return this.prisma.benefitDependant.create({
      data: {
        enrolmentId,
        fullName: dto.fullName,
        relationship: dto.relationship,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
      },
    });
  }

  async submitClaim(
    employeeId: string,
    dto: { enrolmentId: string; claimDate: string; amount: number; medicalDetails?: string },
  ) {
    const claimNumber = await this.numbering.next('BENEFIT_CLAIM', undefined, {
      prefix: 'CLM-',
      padding: 5,
    });
    return this.prisma.benefitClaim.create({
      data: {
        claimNumber,
        enrolmentId: dto.enrolmentId,
        employeeId,
        claimDate: new Date(dto.claimDate),
        amount: dto.amount,
        medicalDetails: dto.medicalDetails ?? null,
      },
    });
  }

  async listClaims(actor: { userId: string; role: string }, employeeId?: string) {
    const perms = await this.accessScope.getUserPermissions(actor.userId, actor.role);
    const canViewMedical =
      actor.role === UserRole.SUPER_ADMIN || Boolean(perms['benefits.medical.read']);

    const isStaff = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.FINANCE_MANAGER,
      ] as string[]
    ).includes(actor.role);

    const claims = await this.prisma.benefitClaim.findMany({
      where: isStaff ? (employeeId ? { employeeId } : {}) : { employeeId: actor.userId },
      include: { enrolment: { include: { plan: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return claims.map((c) => ({
      ...c,
      // Mask medicalDetails unless employee owns it or actor has benefits.medical.read
      medicalDetails:
        c.employeeId === actor.userId || canViewMedical
          ? c.medicalDetails
          : '[Restricted Medical Detail]',
    }));
  }
}
