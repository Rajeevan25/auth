import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma, ScheduledActionStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SchedulerService } from './scheduler.service';

export type ScheduledActionHandler = (payload: Record<string, unknown>) => Promise<void>;

@Injectable()
export class ScheduledActionService implements OnModuleInit {
  private readonly logger = new Logger(ScheduledActionService.name);
  private readonly handlers = new Map<string, ScheduledActionHandler>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: SchedulerService,
  ) {}

  onModuleInit(): void {
    this.scheduler.registerJob({
      name: 'scheduled-actions.dispatch',
      intervalMs: 5 * 60 * 1000,
      handler: () => this.dispatchDueActions().then(() => undefined),
    });
  }

  registerHandler(actionType: string, handler: ScheduledActionHandler): void {
    this.handlers.set(actionType, handler);
  }

  async schedule(params: {
    actionType: string;
    runAt: Date;
    payload: Record<string, unknown>;
    subjectType?: string;
    subjectId?: string;
    idempotencyKey?: string;
    maxAttempts?: number;
  }) {
    if (params.idempotencyKey) {
      return this.prisma.scheduledAction.upsert({
        where: { idempotencyKey: params.idempotencyKey },
        create: {
          actionType: params.actionType,
          runAt: params.runAt,
          payloadJson: params.payload as Prisma.InputJsonValue,
          subjectType: params.subjectType ?? null,
          subjectId: params.subjectId ?? null,
          idempotencyKey: params.idempotencyKey,
          maxAttempts: params.maxAttempts ?? 3,
        },
        update: {
          runAt: params.runAt,
          payloadJson: params.payload as Prisma.InputJsonValue,
          status: ScheduledActionStatus.PENDING,
          lastError: null,
        },
      });
    }

    return this.prisma.scheduledAction.create({
      data: {
        actionType: params.actionType,
        runAt: params.runAt,
        payloadJson: params.payload as Prisma.InputJsonValue,
        subjectType: params.subjectType ?? null,
        subjectId: params.subjectId ?? null,
        maxAttempts: params.maxAttempts ?? 3,
      },
    });
  }

  async cancelBySubject(subjectType: string, subjectId: string): Promise<number> {
    const res = await this.prisma.scheduledAction.updateMany({
      where: {
        subjectType,
        subjectId,
        status: ScheduledActionStatus.PENDING,
      },
      data: { status: ScheduledActionStatus.CANCELLED },
    });
    return res.count;
  }

  async dispatchDueActions(now = new Date()): Promise<{ processed: number; failed: number }> {
    const due = await this.prisma.scheduledAction.findMany({
      where: {
        status: ScheduledActionStatus.PENDING,
        runAt: { lte: now },
      },
      orderBy: { runAt: 'asc' },
      take: 100,
    });

    let processed = 0;
    let failed = 0;

    for (const item of due) {
      const handler = this.handlers.get(item.actionType);
      if (!handler) {
        this.logger.warn(`No handler registered for scheduled action "${item.actionType}"`);
        continue;
      }

      // Claim atomically
      const claimed = await this.prisma.scheduledAction.updateMany({
        where: { id: item.id, status: ScheduledActionStatus.PENDING },
        data: { status: ScheduledActionStatus.RUNNING, attempts: { increment: 1 } },
      });
      if (claimed.count === 0) continue;

      try {
        await handler((item.payloadJson ?? {}) as Record<string, unknown>);
        await this.prisma.scheduledAction.update({
          where: { id: item.id },
          data: {
            status: ScheduledActionStatus.DONE,
            executedAt: new Date(),
            lastError: null,
          },
        });
        processed += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const attempts = item.attempts + 1;
        const exhausted = attempts >= item.maxAttempts;
        const backoffMinutes = Math.pow(5, attempts);
        await this.prisma.scheduledAction.update({
          where: { id: item.id },
          data: {
            status: exhausted ? ScheduledActionStatus.FAILED : ScheduledActionStatus.PENDING,
            runAt: exhausted ? item.runAt : new Date(Date.now() + backoffMinutes * 60 * 1000),
            lastError: message.slice(0, 2000),
          },
        });
        failed += 1;
      }
    }

    return { processed, failed };
  }
}
