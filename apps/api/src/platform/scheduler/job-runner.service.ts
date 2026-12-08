import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JobRunnerService {
  private readonly logger = new Logger(JobRunnerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Acquires a PostgreSQL transaction/session advisory lock keyed by `jobName`,
   * executes `fn`, and records the run in `background_jobs`.
   * If another instance holds the lock, returns `{ acquired: false }` immediately.
   */
  async runExclusive<T>(
    jobName: string,
    fn: () => Promise<T>,
    queueName = 'scheduler',
  ): Promise<{ acquired: boolean; result?: T }> {
    const acquiredRows = await this.prisma.$queryRawUnsafe<Array<{ acquired: boolean }>>(
      `SELECT pg_try_advisory_lock(hashtext($1)) AS acquired`,
      jobName,
    );
    const acquired = Boolean(acquiredRows?.[0]?.acquired);
    if (!acquired) {
      return { acquired: false };
    }

    const job = await this.prisma.backgroundJob.create({
      data: {
        jobName,
        queueName,
        status: 'RUNNING',
        runAt: new Date(),
      },
    });

    try {
      const result = await fn();
      await this.prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: 'COMPLETED',
          finishedAt: new Date(),
        },
      });
      return { acquired: true, result };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Job "${jobName}" failed: ${message}`);
      await this.prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          lastError: message.slice(0, 2000),
          finishedAt: new Date(),
        },
      });
      throw err;
    } finally {
      await this.prisma
        .$queryRawUnsafe(`SELECT pg_advisory_unlock(hashtext($1))`, jobName)
        .catch(() => undefined);
    }
  }
}
