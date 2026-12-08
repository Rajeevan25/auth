import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { env } from '../../config/env.config';
import { JobRunnerService } from './job-runner.service';

export interface RegisteredJob {
  name: string;
  intervalMs: number;
  handler: () => Promise<void>;
}

@Injectable()
export class SchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SchedulerService.name);
  private readonly jobs = new Map<string, RegisteredJob>();
  private readonly timers: NodeJS.Timeout[] = [];
  private started = false;

  constructor(private readonly jobRunner: JobRunnerService) {}

  registerJob(job: RegisteredJob): void {
    this.jobs.set(job.name, job);
    if (this.started && env.ENABLE_SCHEDULER) {
      this.startTimer(job);
    }
  }

  onModuleInit(): void {
    this.started = true;
    if (!env.ENABLE_SCHEDULER || env.NODE_ENV === 'test') {
      return;
    }
    for (const job of this.jobs.values()) {
      this.startTimer(job);
    }
    this.logger.log(`Scheduler started with ${this.jobs.size} registered job(s)`);
  }

  onModuleDestroy(): void {
    for (const t of this.timers) {
      clearInterval(t);
    }
    this.timers.length = 0;
  }

  private startTimer(job: RegisteredJob): void {
    const timer = setInterval(() => {
      this.jobRunner
        .runExclusive(job.name, job.handler)
        .catch((err) =>
          this.logger.error(
            `Scheduled job "${job.name}" error: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
    }, job.intervalMs);
    timer.unref?.();
    this.timers.push(timer);
  }

  async triggerNow(jobName: string): Promise<{ acquired: boolean }> {
    const job = this.jobs.get(jobName);
    if (!job) {
      throw new Error(`Unknown scheduled job "${jobName}"`);
    }
    const res = await this.jobRunner.runExclusive(job.name, job.handler, 'manual');
    return { acquired: res.acquired };
  }

  listJobs(): Array<{ name: string; intervalMs: number }> {
    return Array.from(this.jobs.values()).map((j) => ({
      name: j.name,
      intervalMs: j.intervalMs,
    }));
  }
}
