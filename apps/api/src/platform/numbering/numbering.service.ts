import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const DEFAULT_PREFIXES: Record<string, { prefix: string; padding: number }> = {
  EMPLOYEE: { prefix: 'EMP-', padding: 4 },
  LIFECYCLE_EVENT: { prefix: 'EVT-', padding: 5 },
  EXIT_CASE: { prefix: 'EXIT-', padding: 5 },
  SETTLEMENT: { prefix: 'FNF-', padding: 5 },
  ASSET: { prefix: 'AST-', padding: 5 },
  LOAN: { prefix: 'LN-', padding: 5 },
  LETTER: { prefix: 'DOC-', padding: 5 },
};

@Injectable()
export class NumberingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically generates the next sequence number for `entityType` using a row lock.
   * Safe to call inside an existing Prisma transaction (`tx`) or standalone.
   */
  async next(
    entityType: string,
    tx?: Prisma.TransactionClient,
    fallback?: { prefix?: string; padding?: number },
  ): Promise<string> {
    const run = async (client: Prisma.TransactionClient): Promise<string> => {
      const defaults = DEFAULT_PREFIXES[entityType] ?? {
        prefix: fallback?.prefix ?? `${entityType.slice(0, 4).toUpperCase()}-`,
        padding: fallback?.padding ?? 4,
      };

      // Ensure sequence row exists before locking
      await client.$executeRawUnsafe(
        `INSERT INTO numbering_sequences (id, "entityType", prefix, "nextNumber", padding, "isActive", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, 1, $3, true, NOW())
         ON CONFLICT ("entityType") DO NOTHING`,
        entityType,
        defaults.prefix,
        defaults.padding,
      );

      const rows = await client.$queryRawUnsafe<
        Array<{
          id: string;
          prefix: string;
          suffix: string | null;
          nextNumber: number;
          padding: number;
        }>
      >(
        `SELECT id, prefix, suffix, "nextNumber", padding
         FROM numbering_sequences
         WHERE "entityType" = $1
         FOR UPDATE`,
        entityType,
      );

      const seq = rows[0];
      const current = seq.nextNumber;

      await client.$executeRawUnsafe(
        `UPDATE numbering_sequences
         SET "nextNumber" = $1, "updatedAt" = NOW()
         WHERE id = $2`,
        current + 1,
        seq.id,
      );

      const padded = String(current).padStart(seq.padding, '0');
      return `${seq.prefix}${padded}${seq.suffix ?? ''}`;
    };

    if (tx) {
      return run(tx);
    }
    return this.prisma.$transaction((innerTx) => run(innerTx));
  }
}
