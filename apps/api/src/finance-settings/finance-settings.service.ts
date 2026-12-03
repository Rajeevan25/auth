import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { StatutoryRoundingMode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface UpdateStatutoryRuleInput {
  ratePercent?: number | null;
  calculationBase?: string;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  roundingMode?: StatutoryRoundingMode;
  debitAccountId?: string | null;
  creditAccountId?: string | null;
  reason?: string;
}

@Injectable()
export class FinanceSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatutoryConfiguration() {
    const [setting, accounts, rules] = await Promise.all([
      this.prisma.financeSetting.findUnique({ where: { code: 'DEFAULT' } }),
      this.prisma.glAccount.findMany({
        where: { isActive: true },
        orderBy: [{ code: 'asc' }],
      }),
      this.prisma.statutoryRule.findMany({
        where: { isActive: true },
        include: {
          debitAccount: { select: { id: true, code: true, name: true, accountType: true } },
          creditAccount: { select: { id: true, code: true, name: true, accountType: true } },
          taxSlabSet: {
            select: {
              id: true,
              name: true,
              effectiveFrom: true,
              effectiveTo: true,
              slabs: { orderBy: { sortOrder: 'asc' } },
            },
          },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        },
        orderBy: [{ isPayrollMapped: 'desc' }, { ruleCode: 'asc' }],
      }),
    ]);

    return {
      setting,
      accounts,
      rules,
    };
  }

  async updateStatutoryRule(id: string, input: UpdateStatutoryRuleInput, actorId: string) {
    const existing = await this.prisma.statutoryRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Statutory rule not found');
    }

    if (existing.isLocked) {
      throw new BadRequestException(
        'This statutory rule mapping is locked because payroll journals have already been posted. Create a new effective-dated rule for future periods.',
      );
    }

    const previousValuesJson = {
      ratePercent: existing.ratePercent ? Number(existing.ratePercent) : null,
      calculationBase: existing.calculationBase,
      effectiveFrom: existing.effectiveFrom,
      effectiveTo: existing.effectiveTo,
      roundingMode: existing.roundingMode,
      debitAccountId: existing.debitAccountId,
      creditAccountId: existing.creditAccountId,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      const rule = await tx.statutoryRule.update({
        where: { id },
        data: {
          ...(input.ratePercent !== undefined ? { ratePercent: input.ratePercent } : {}),
          ...(input.calculationBase !== undefined ? { calculationBase: input.calculationBase } : {}),
          ...(input.effectiveFrom !== undefined ? { effectiveFrom: new Date(input.effectiveFrom) } : {}),
          ...(input.effectiveTo !== undefined
            ? { effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null }
            : {}),
          ...(input.roundingMode !== undefined ? { roundingMode: input.roundingMode } : {}),
          ...(input.debitAccountId !== undefined ? { debitAccountId: input.debitAccountId } : {}),
          ...(input.creditAccountId !== undefined ? { creditAccountId: input.creditAccountId } : {}),
          isCustomized: true,
        },
      });

      await tx.statutoryRuleAuditLog.create({
        data: {
          ruleId: id,
          changedById: actorId,
          action: 'RULE_CUSTOMIZED',
          previousValuesJson,
          newValuesJson: JSON.parse(JSON.stringify(input)),
          reason: input.reason ?? 'Updated in Finance Settings',
        },
      });

      return rule;
    });

    return updated;
  }

  async resetStatutoryRuleToDefault(id: string, actorId: string) {
    const existing = await this.prisma.statutoryRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Statutory rule not found');
    }

    if (existing.isLocked) {
      throw new BadRequestException('Locked statutory rules cannot be reset.');
    }

    const snapshot = (existing.defaultSnapshotJson ?? {}) as {
      ratePercent?: number | null;
      calculationBase?: string;
    };

    return this.prisma.$transaction(async (tx) => {
      const rule = await tx.statutoryRule.update({
        where: { id },
        data: {
          ratePercent: snapshot.ratePercent ?? existing.ratePercent,
          calculationBase: snapshot.calculationBase ?? existing.calculationBase,
          isCustomized: false,
        },
      });

      await tx.statutoryRuleAuditLog.create({
        data: {
          ruleId: id,
          changedById: actorId,
          action: 'RESET_TO_DEFAULT',
          previousValuesJson: {
            ratePercent: existing.ratePercent ? Number(existing.ratePercent) : null,
            calculationBase: existing.calculationBase,
          },
          newValuesJson: snapshot,
          reason: 'Reset to country pack default',
        },
      });

      return rule;
    });
  }
}
