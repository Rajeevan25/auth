import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { AttendanceService } from './attendance.service';

const SWEEP_INTERVAL_MS = 15 * 60_000; // 15 minutes

@Injectable()
export class AttendanceAutoCloseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttendanceAutoCloseService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: TimesheetCalculatorService,
    private readonly attendanceService: AttendanceService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    this.timer = setInterval(() => {
      void this.sweepExpiredOpenShifts();
    }, SWEEP_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Finds all open AttendanceRecords whose max open window has expired and
   * auto-closes them at their scheduled shift end, flagging them as
   * MISSED_CLOCK_OUT with pendingHrApproval = true (excluded from payroll).
   */
  async sweepExpiredOpenShifts(now = new Date()): Promise<{ closedCount: number }> {
    if (this.running) {
      return { closedCount: 0 };
    }
    this.running = true;
    let closedCount = 0;

    try {
      const defaultShift = await this.prisma.shiftConfig.findFirst({
        where: { isDefault: true },
      });

      const openRecords = await this.prisma.attendanceRecord.findMany({
        where: {
          clockInAt: { not: null },
          clockOutAt: null,
        },
        include: {
          breaks: { orderBy: { startAt: 'asc' } },
          sessions: { orderBy: { clockInAt: 'asc' } },
          user: {
            select: {
              id: true,
              email: true,
              shiftConfig: true,
              branch: { select: { timezone: true } },
            },
          },
        },
        take: 200,
      });

      for (const record of openRecords) {
        const shift = record.user.shiftConfig ?? defaultShift;
        if (!shift || !record.clockInAt) continue;

        const timezone = record.user.branch?.timezone ?? shift.timezone;
        const maxOpenHours = this.calculator.getMaxOpenShiftHours(shift);
        const maxOpenEndUtc = new Date(record.clockInAt.getTime() + maxOpenHours * 3_600_000);

        if (now.getTime() <= maxOpenEndUtc.getTime()) {
          continue;
        }

        await this.prisma.$transaction(async (tx) => {
          // Re-check inside transaction for idempotency across concurrent instances
          const fresh = await tx.attendanceRecord.findUnique({
            where: { id: record.id },
            include: {
              breaks: { orderBy: { startAt: 'asc' } },
              sessions: { orderBy: { clockInAt: 'asc' } },
            },
          });
          if (!fresh || fresh.clockOutAt) return;

          await this.attendanceService.autoCloseStaleRecord(
            tx,
            fresh,
            shift,
            timezone,
            'SCHEDULED_SWEEP',
            undefined,
            now,
          );
          closedCount += 1;
        });
      }

      if (closedCount > 0) {
        this.logger.log(`Auto-closed ${closedCount} expired open attendance shift(s).`);
      }
    } catch (err) {
      this.logger.error(`Failed during attendance auto-close sweep: ${(err as Error).message}`);
    } finally {
      this.running = false;
    }

    return { closedCount };
  }
}
