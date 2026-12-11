import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  Prisma,
  SettlementComponentSource,
  SettlementComponentStatus,
  SettlementComponentType,
  SettlementDirection,
  SettlementStatus,
} from '@prisma/client';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';

export interface ProposedSettlementComponent {
  componentType: SettlementComponentType;
  direction: SettlementDirection;
  description: string;
  amount: number;
  providerKey: string;
  ruleVersionRef?: string;
  inputsJson?: Record<string, unknown>;
  breakdownJson?: Record<string, unknown>;
  legalBasis?: string;
}

export interface SettlementComponentProvider {
  readonly key: string;
  propose(exitCase: {
    id: string;
    employeeId: string;
    legalEntityId: string;
    approvedLwd: Date;
  }): Promise<ProposedSettlementComponent[]>;
}

@Injectable()
export class SettlementService implements OnModuleInit {
  private readonly providers: SettlementComponentProvider[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly templates: TemplatesService,
  ) {}

  registerProvider(provider: SettlementComponentProvider): void {
    this.providers.push(provider);
  }

  onModuleInit(): void {
    this.approvals.registerHandler('SETTLEMENT.APPROVE', {
      onApproved: async (instance) => {
        await this.prisma.finalSettlement.updateMany({
          where: { id: instance.subjectId },
          data: { status: SettlementStatus.APPROVED },
        });
      },
      onRejected: async (instance) => {
        await this.prisma.finalSettlement.updateMany({
          where: { id: instance.subjectId },
          data: { status: SettlementStatus.DRAFT },
        });
      },
    });
  }

  async createOrGetForExitCase(exitCaseId: string) {
    const existing = await this.prisma.finalSettlement.findUnique({
      where: { exitCaseId },
      include: { components: true, adjustments: true, payment: true },
    });
    if (existing) return existing;

    const ec = await this.prisma.exitCase.findUnique({ where: { id: exitCaseId } });
    if (!ec) throw new NotFoundError('Exit case not found');

    const entity = await this.prisma.legalEntity.findUnique({
      where: { id: ec.legalEntityId },
      select: { baseCurrency: true },
    });

    const settlementNumber = await this.numbering.next('SETTLEMENT');

    const created = await this.prisma.finalSettlement.create({
      data: {
        settlementNumber,
        exitCaseId,
        employeeId: ec.employeeId,
        legalEntityId: ec.legalEntityId,
        currency: entity?.baseCurrency ?? 'LKR',
        status: SettlementStatus.DRAFT,
      },
    });

    // Run any registered automated providers (empty in Phase 3; populated in Phases 7–8)
    for (const provider of this.providers) {
      const proposed = await provider.propose({
        id: ec.id,
        employeeId: ec.employeeId,
        legalEntityId: ec.legalEntityId,
        approvedLwd: ec.approvedLwd,
      });
      for (const comp of proposed) {
        await this.prisma.settlementComponent.create({
          data: {
            settlementId: created.id,
            componentType: comp.componentType,
            direction: comp.direction,
            description: comp.description,
            amount: comp.amount,
            source: SettlementComponentSource.PROVIDER,
            providerKey: comp.providerKey,
            ruleVersionRef: comp.ruleVersionRef ?? null,
            inputsJson: (comp.inputsJson ?? {}) as Prisma.InputJsonValue,
            breakdownJson: (comp.breakdownJson ?? {}) as Prisma.InputJsonValue,
            legalBasis: comp.legalBasis ?? null,
            effectiveDate: ec.approvedLwd,
            status: SettlementComponentStatus.PROPOSED,
          },
        });
      }
    }

    await this.recomputeTotals(created.id);
    return this.getById(created.id);
  }

  async getById(settlementId: string) {
    const s = await this.prisma.finalSettlement.findUnique({
      where: { id: settlementId },
      include: { components: true, adjustments: true, payment: true, exitCase: true },
    });
    if (!s) throw new NotFoundError('Final settlement not found');
    return s;
  }

  async recomputeTotals(settlementId: string) {
    const comps = await this.prisma.settlementComponent.findMany({
      where: {
        settlementId,
        status: { not: SettlementComponentStatus.REJECTED },
      },
    });

    let earnings = 0;
    let deductions = 0;
    for (const c of comps) {
      const amt = Number(c.amount);
      if (c.direction === SettlementDirection.EARNING) earnings += amt;
      else deductions += amt;
    }
    const net = Math.round((earnings - deductions) * 100) / 100;

    return this.prisma.finalSettlement.update({
      where: { id: settlementId },
      data: {
        totalEarnings: Math.round(earnings * 100) / 100,
        totalDeductions: Math.round(deductions * 100) / 100,
        netPayable: net,
      },
    });
  }

  async addManualComponent(
    settlementId: string,
    actorId: string,
    dto: {
      componentType: SettlementComponentType;
      direction: SettlementDirection;
      description: string;
      amount: number;
      effectiveDate: string;
      legalBasis?: string;
      justification: string;
      evidenceIds?: string[];
    },
  ) {
    const s = await this.prisma.finalSettlement.findUnique({ where: { id: settlementId } });
    if (!s) throw new NotFoundError('Settlement not found');
    if (
      s.status !== SettlementStatus.DRAFT &&
      s.status !== SettlementStatus.HR_REVIEW
    ) {
      throw new BadRequestError('Components can only be added in DRAFT or HR_REVIEW');
    }

    const comp = await this.prisma.settlementComponent.create({
      data: {
        settlementId,
        componentType: dto.componentType,
        direction: dto.direction,
        description: dto.description,
        amount: dto.amount,
        source: SettlementComponentSource.MANUAL,
        legalBasis: dto.legalBasis ?? null,
        effectiveDate: new Date(dto.effectiveDate),
        justification: dto.justification,
        evidenceIds: dto.evidenceIds ?? [],
        enteredById: actorId,
        status: SettlementComponentStatus.ACCEPTED,
      },
    });

    await this.recomputeTotals(settlementId);
    return comp;
  }

  async removeComponent(componentId: string) {
    const comp = await this.prisma.settlementComponent.findUnique({
      where: { id: componentId },
      include: { settlement: true },
    });
    if (!comp) throw new NotFoundError('Component not found');
    if (
      comp.settlement.status !== SettlementStatus.DRAFT &&
      comp.settlement.status !== SettlementStatus.HR_REVIEW
    ) {
      throw new BadRequestError('Locked settlement components cannot be removed');
    }
    await this.prisma.settlementComponent.delete({ where: { id: componentId } });
    await this.recomputeTotals(comp.settlementId);
    return { deleted: true };
  }

  async submitHrReview(settlementId: string, actorId: string) {
    const s = await this.getById(settlementId);
    if (s.status !== SettlementStatus.DRAFT && s.status !== SettlementStatus.HR_REVIEW) {
      throw new BadRequestError('Settlement is not in DRAFT');
    }
    return this.prisma.finalSettlement.update({
      where: { id: settlementId },
      data: {
        status: SettlementStatus.FINANCE_VERIFICATION,
        hrReviewedById: actorId,
        hrReviewedAt: new Date(),
      },
    });
  }

  private async assertClearanceComplete(exitCaseId: string): Promise<void> {
    const openCount = await this.prisma.clearanceItem.count({
      where: {
        exitCaseId,
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
    });
    if (openCount > 0) {
      throw new BadRequestError(
        `Cannot proceed with Final Settlement: ${openCount} clearance item(s) are still open`,
      );
    }
  }

  async verifyFinanceAndSubmitApproval(
    settlementId: string,
    actorId: string,
    ipAddress?: string,
  ) {
    const s = await this.getById(settlementId);
    if (s.status !== SettlementStatus.FINANCE_VERIFICATION) {
      throw new BadRequestError('Settlement must be in FINANCE_VERIFICATION');
    }

    await this.assertClearanceComplete(s.exitCaseId);

    await this.prisma.finalSettlement.update({
      where: { id: settlementId },
      data: {
        status: SettlementStatus.PENDING_APPROVAL,
        financeVerifiedById: actorId,
        financeVerifiedAt: new Date(),
      },
    });

    const instance = await this.approvals.start({
      processKey: 'SETTLEMENT.APPROVE',
      subjectType: 'FinalSettlement',
      subjectId: settlementId,
      legalEntityId: s.legalEntityId,
      requesterId: actorId,
      ipAddress,
      context: {
        employeeId: s.employeeId,
        amount: Number(s.netPayable),
        title: `Final Settlement ${s.settlementNumber} (${s.currency} ${s.netPayable})`,
        linkUrl: '/hr/lifecycle/offboarding',
      },
    });

    return this.prisma.finalSettlement.update({
      where: { id: settlementId },
      data: { approvalInstanceId: instance.id },
    });
  }

  async recordPayment(
    settlementId: string,
    actorId: string,
    dto: {
      paymentMethod?: string;
      bankAccountId?: string;
      paymentReference: string;
      paidAmount: number;
      paidAt: string;
      idempotencyKey?: string;
    },
  ) {
    if (dto.idempotencyKey) {
      const existingPayment = await this.prisma.settlementPayment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existingPayment) {
        if (existingPayment.settlementId !== settlementId) {
          throw new BadRequestError('Idempotency key already used for another settlement');
        }
        return this.getById(settlementId);
      }
    }

    const s = await this.getById(settlementId);
    if (s.status !== SettlementStatus.APPROVED && s.status !== SettlementStatus.PAYMENT_PROCESSING) {
      throw new BadRequestError('Settlement must be APPROVED before recording payment');
    }

    await this.assertClearanceComplete(s.exitCaseId);

    const expectedPayable = Math.max(0, Math.round(Number(s.netPayable) * 100) / 100);
    const paidAmount = Math.round(dto.paidAmount * 100) / 100;
    if (Math.abs(paidAmount - expectedPayable) > 0.01) {
      throw new BadRequestError(
        `Paid amount (${paidAmount.toFixed(2)}) must match settlement netPayable (${expectedPayable.toFixed(2)})`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.finalSettlement.updateMany({
        where: {
          id: settlementId,
          status: { in: [SettlementStatus.APPROVED, SettlementStatus.PAYMENT_PROCESSING] },
        },
        data: { status: SettlementStatus.PAID },
      });
      if (claimed.count === 0) {
        throw new BadRequestError('Settlement payment has already been recorded');
      }

      await tx.settlementPayment.create({
        data: {
          settlementId,
          paymentMethod: dto.paymentMethod ?? 'BANK_TRANSFER',
          bankAccountId: dto.bankAccountId ?? null,
          paymentReference: dto.paymentReference,
          idempotencyKey: dto.idempotencyKey ?? null,
          paidAmount,
          paidAt: new Date(dto.paidAt),
          recordedById: actorId,
        },
      });
    });

    return this.getById(settlementId);
  }

  async finalize(settlementId: string, actorId: string) {
    const s = await this.getById(settlementId);
    if (s.status !== SettlementStatus.PAID) {
      throw new BadRequestError('Settlement must be PAID before finalization');
    }

    let statementDocId: string | null = null;
    try {
      const emp = await this.prisma.user.findUnique({ where: { id: s.employeeId } });
      const doc = await this.templates.generateDocument({
        templateKey: 'FINAL_SETTLEMENT_STATEMENT',
        legalEntityId: s.legalEntityId,
        employeeId: s.employeeId,
        subjectType: 'FinalSettlement',
        subjectId: s.id,
        issuedById: actorId,
        data: {
          settlementNumber: s.settlementNumber,
          employeeName: emp?.name ?? s.employeeId,
          currency: s.currency,
          totalEarnings: String(s.totalEarnings),
          totalDeductions: String(s.totalDeductions),
          netPayable: String(s.netPayable),
          paymentReference: s.payment?.paymentReference ?? '',
        },
      });
      statementDocId = doc.id;
    } catch {
      // Template optional if not seeded
    }

    return this.prisma.finalSettlement.update({
      where: { id: settlementId },
      data: {
        status: SettlementStatus.FINALIZED,
        finalizedAt: new Date(),
        statementDocId,
      },
    });
  }

  async createPostFinalizationAdjustment(
    settlementId: string,
    actorId: string,
    dto: {
      componentType: SettlementComponentType;
      direction: SettlementDirection;
      amount: number;
      reason: string;
    },
  ) {
    const s = await this.getById(settlementId);
    if (s.status !== SettlementStatus.FINALIZED) {
      throw new BadRequestError('Post-finalization adjustments apply only to FINALIZED settlements');
    }
    return this.prisma.settlementAdjustment.create({
      data: {
        settlementId,
        componentType: dto.componentType,
        direction: dto.direction,
        amount: dto.amount,
        reason: dto.reason,
        createdById: actorId,
      },
    });
  }
}
