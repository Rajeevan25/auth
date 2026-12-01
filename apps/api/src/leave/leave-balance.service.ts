import { Injectable } from '@nestjs/common';
import {
  AccrualType,
  EmploymentType,
  LeaveBalance,
  LeaveLedgerChangeType,
  LeavePolicy,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { AdjustBalanceDto, RunAccrualDto, RunCarryForwardDto } from './dto/leave.dto';

type TxClient = Prisma.TransactionClient;

@Injectable()
export class LeaveBalanceService {
  constructor(private readonly prisma: PrismaService) {}

  computeAvailable(b: {
    entitled: Prisma.Decimal | number;
    carriedForward: Prisma.Decimal | number;
    accrued: Prisma.Decimal | number;
    adjusted: Prisma.Decimal | number;
    used: Prisma.Decimal | number;
    pending: Prisma.Decimal | number;
  }): number {
    const total =
      Number(b.entitled) +
      Number(b.carriedForward) +
      Number(b.accrued) +
      Number(b.adjusted);
    return Number((total - Number(b.used) - Number(b.pending)).toFixed(2));
  }

  /**
   * Resolve the most specific active policy for an employee & leave type.
   */
  async resolvePolicyForEmployee(
    leaveTypeId: string,
    designationId: string | null,
    employmentType: EmploymentType | null,
    client: PrismaService | TxClient = this.prisma,
  ): Promise<LeavePolicy | null> {
    const policies = await client.leavePolicy.findMany({
      where: { leaveTypeId, isActive: true },
    });

    if (policies.length === 0) return null;

    // Priority: exact (designation + employmentType) > designation only > employmentType only > global default
    return (
      policies.find(
        (p) => p.designationId === designationId && p.employmentType === employmentType,
      ) ??
      policies.find((p) => p.designationId === designationId && p.employmentType === null) ??
      policies.find((p) => p.designationId === null && p.employmentType === employmentType) ??
      policies.find((p) => p.designationId === null && p.employmentType === null) ??
      null
    );
  }

  /**
   * Ensure an employee has LeaveBalance rows for all active leave types in the given year.
   */
  async ensureEmployeeBalances(
    employeeId: string,
    year: number,
    client: PrismaService | TxClient = this.prisma,
  ): Promise<void> {
    const employee = await client.user.findUnique({
      where: { id: employeeId },
      include: { profile: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');

    const leaveTypes = await client.leaveType.findMany({
      where: { isActive: true },
    });

    const existing = await client.leaveBalance.findMany({
      where: { employeeId, year },
      select: { leaveTypeId: true },
    });
    const existingSet = new Set(existing.map((e) => e.leaveTypeId));

    for (const lt of leaveTypes) {
      if (existingSet.has(lt.id)) continue;

      const policy = await this.resolvePolicyForEmployee(
        lt.id,
        employee.designationId,
        employee.profile?.employmentType ?? EmploymentType.FULL_TIME,
        client,
      );

      const initialEntitled =
        policy && policy.accrualType === AccrualType.UPFRONT
          ? Number(policy.annualQuota)
          : 0;

      const created = await client.leaveBalance.create({
        data: {
          employeeId,
          leaveTypeId: lt.id,
          year,
          entitled: initialEntitled,
        },
      });

      if (initialEntitled > 0) {
        await client.leaveBalanceLedger.create({
          data: {
            balanceId: created.id,
            changeType: LeaveLedgerChangeType.ALLOCATION,
            daysDelta: initialEntitled,
            balanceAfter: initialEntitled,
            note: `Initial ${year} allocation for ${lt.name}`,
          },
        });
      }
    }
  }

  /**
   * Lock and fetch a LeaveBalance row inside an active transaction.
   */
  private async lockBalanceRow(
    tx: TxClient,
    employeeId: string,
    leaveTypeId: string,
    year: number,
  ): Promise<LeaveBalance> {
    const rows = await tx.$queryRaw<LeaveBalance[]>`
      SELECT * FROM leave_balances
      WHERE "employeeId" = ${employeeId} AND "leaveTypeId" = ${leaveTypeId} AND "year" = ${year}
      FOR UPDATE
    `;

    if (!rows[0]) {
      throw new NotFoundError('Leave balance record not found for this leave type and year');
    }
    return rows[0];
  }

  async holdBalance(
    tx: TxClient,
    params: {
      employeeId: string;
      leaveTypeId: string;
      year: number;
      days: number;
      requestId: string;
      actorId: string;
      allowNegativeBalance: boolean;
    },
  ): Promise<void> {
    const bal = await this.lockBalanceRow(tx, params.employeeId, params.leaveTypeId, params.year);
    const available = this.computeAvailable(bal);

    if (!params.allowNegativeBalance && available < params.days) {
      throw new BadRequestError(
        `Insufficient leave balance. Available: ${available} days, Requested: ${params.days} days`,
      );
    }

    const newPending = Number((Number(bal.pending) + params.days).toFixed(2));
    const updated = await tx.leaveBalance.update({
      where: { id: bal.id },
      data: { pending: newPending },
    });

    await tx.leaveBalanceLedger.create({
      data: {
        balanceId: bal.id,
        requestId: params.requestId,
        changeType: LeaveLedgerChangeType.HOLD,
        daysDelta: -params.days,
        balanceAfter: this.computeAvailable(updated),
        note: `Held ${params.days} day(s) for pending leave request`,
        createdById: params.actorId,
      },
    });
  }

  async releaseHold(
    tx: TxClient,
    params: {
      employeeId: string;
      leaveTypeId: string;
      year: number;
      days: number;
      requestId: string;
      actorId: string;
      note: string;
    },
  ): Promise<void> {
    const bal = await this.lockBalanceRow(tx, params.employeeId, params.leaveTypeId, params.year);
    const newPending = Math.max(0, Number((Number(bal.pending) - params.days).toFixed(2)));

    const updated = await tx.leaveBalance.update({
      where: { id: bal.id },
      data: { pending: newPending },
    });

    await tx.leaveBalanceLedger.create({
      data: {
        balanceId: bal.id,
        requestId: params.requestId,
        changeType: LeaveLedgerChangeType.RELEASE,
        daysDelta: params.days,
        balanceAfter: this.computeAvailable(updated),
        note: params.note,
        createdById: params.actorId,
      },
    });
  }

  async deductApproved(
    tx: TxClient,
    params: {
      employeeId: string;
      leaveTypeId: string;
      year: number;
      days: number;
      requestId: string;
      actorId: string;
    },
  ): Promise<void> {
    const bal = await this.lockBalanceRow(tx, params.employeeId, params.leaveTypeId, params.year);
    const newPending = Math.max(0, Number((Number(bal.pending) - params.days).toFixed(2)));
    const newUsed = Number((Number(bal.used) + params.days).toFixed(2));

    const updated = await tx.leaveBalance.update({
      where: { id: bal.id },
      data: { pending: newPending, used: newUsed },
    });

    await tx.leaveBalanceLedger.create({
      data: {
        balanceId: bal.id,
        requestId: params.requestId,
        changeType: LeaveLedgerChangeType.DEDUCT,
        daysDelta: 0, // already subtracted from available during HOLD
        balanceAfter: this.computeAvailable(updated),
        note: `Final approval: ${params.days} day(s) moved from pending to used`,
        createdById: params.actorId,
      },
    });
  }

  async refundApproved(
    tx: TxClient,
    params: {
      employeeId: string;
      leaveTypeId: string;
      year: number;
      days: number;
      requestId: string;
      actorId: string;
      note: string;
    },
  ): Promise<void> {
    const bal = await this.lockBalanceRow(tx, params.employeeId, params.leaveTypeId, params.year);
    const newUsed = Math.max(0, Number((Number(bal.used) - params.days).toFixed(2)));

    const updated = await tx.leaveBalance.update({
      where: { id: bal.id },
      data: { used: newUsed },
    });

    await tx.leaveBalanceLedger.create({
      data: {
        balanceId: bal.id,
        requestId: params.requestId,
        changeType: LeaveLedgerChangeType.REFUND,
        daysDelta: params.days,
        balanceAfter: this.computeAvailable(updated),
        note: params.note,
        createdById: params.actorId,
      },
    });
  }

  /**
   * Admin / SuperAdmin: Run monthly/quarterly accrual for a specific year & month.
   */
  async runAccrual(dto: RunAccrualDto, actorId: string) {
    const accrualKey = `${dto.year}-${String(dto.month).padStart(2, '0')}`;
    const isQuarterStart = [1, 4, 7, 10].includes(dto.month);

    const employees = await this.prisma.user.findMany({
      where: { isActive: true },
      include: { profile: true },
    });

    let creditedCount = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const emp of employees) {
        await this.ensureEmployeeBalances(emp.id, dto.year, tx);
        const balances = await tx.leaveBalance.findMany({
          where: { employeeId: emp.id, year: dto.year },
          include: { leaveType: true },
        });

        for (const bal of balances) {
          if (bal.lastAccrualKey === accrualKey) continue;

          const policy = await this.resolvePolicyForEmployee(
            bal.leaveTypeId,
            emp.designationId,
            emp.profile?.employmentType ?? EmploymentType.FULL_TIME,
            tx,
          );

          if (!policy) continue;
          if (policy.accrualType === AccrualType.UPFRONT) continue;
          if (policy.accrualType === AccrualType.QUARTERLY && !isQuarterStart) continue;

          const increment =
            policy.accrualType === AccrualType.MONTHLY
              ? Number((Number(policy.annualQuota) / 12).toFixed(2))
              : Number((Number(policy.annualQuota) / 4).toFixed(2));

          if (increment <= 0) continue;

          const updated = await tx.leaveBalance.update({
            where: { id: bal.id },
            data: {
              accrued: Number((Number(bal.accrued) + increment).toFixed(2)),
              lastAccrualKey: accrualKey,
            },
          });

          await tx.leaveBalanceLedger.create({
            data: {
              balanceId: bal.id,
              changeType: LeaveLedgerChangeType.ACCRUAL,
              daysDelta: increment,
              balanceAfter: this.computeAvailable(updated),
              note: `Accrual for ${accrualKey} (${policy.accrualType})`,
              createdById: actorId,
            },
          });

          creditedCount += 1;
        }
      }
    });

    return { accrualKey, creditedCount };
  }

  /**
   * Admin / SuperAdmin: Year-end carry-forward execution.
   */
  async runCarryForward(dto: RunCarryForwardDto, actorId: string) {
    const fromYearCfg = await this.prisma.leaveYearConfig.findUnique({
      where: { year: dto.fromYear },
    });
    if (!fromYearCfg) {
      throw new NotFoundError(`Leave year ${dto.fromYear} configuration not found`);
    }
    if (fromYearCfg.isClosed) {
      throw new BadRequestError(`Leave year ${dto.fromYear} is already closed`);
    }

    const employees = await this.prisma.user.findMany({
      where: { isActive: true },
      include: { profile: true },
    });

    let carriedRecords = 0;

    await this.prisma.$transaction(async (tx) => {
      // Ensure target year config exists
      const toYearExists = await tx.leaveYearConfig.findUnique({
        where: { year: dto.toYear },
      });
      if (!toYearExists) {
        await tx.leaveYearConfig.create({
          data: {
            year: dto.toYear,
            startDate: new Date(Date.UTC(dto.toYear, 0, 1)),
            endDate: new Date(Date.UTC(dto.toYear, 11, 31)),
            isActive: true,
          },
        });
      }

      for (const emp of employees) {
        await this.ensureEmployeeBalances(emp.id, dto.toYear, tx);
        const oldBalances = await tx.leaveBalance.findMany({
          where: { employeeId: emp.id, year: dto.fromYear },
        });

        for (const oldBal of oldBalances) {
          const policy = await this.resolvePolicyForEmployee(
            oldBal.leaveTypeId,
            emp.designationId,
            emp.profile?.employmentType ?? EmploymentType.FULL_TIME,
            tx,
          );
          if (!policy || !policy.carryForwardAllowed) continue;

          const unused = Math.max(0, this.computeAvailable(oldBal));
          const maxCap = Number(policy.maxCarryForwardDays);
          const carryDays = Math.min(unused, maxCap);
          if (carryDays <= 0) continue;

          const targetBal = await tx.leaveBalance.findUnique({
            where: {
              employeeId_leaveTypeId_year: {
                employeeId: emp.id,
                leaveTypeId: oldBal.leaveTypeId,
                year: dto.toYear,
              },
            },
          });
          if (!targetBal) continue;

          const updated = await tx.leaveBalance.update({
            where: { id: targetBal.id },
            data: {
              carriedForward: Number((Number(targetBal.carriedForward) + carryDays).toFixed(2)),
            },
          });

          await tx.leaveBalanceLedger.create({
            data: {
              balanceId: targetBal.id,
              changeType: LeaveLedgerChangeType.CARRY_FORWARD,
              daysDelta: carryDays,
              balanceAfter: this.computeAvailable(updated),
              note: `Carried forward from ${dto.fromYear} (capped at ${maxCap})`,
              createdById: actorId,
            },
          });

          carriedRecords += 1;
        }
      }

      await tx.leaveYearConfig.update({
        where: { year: dto.fromYear },
        data: {
          isClosed: true,
          isActive: false,
          carryForwardProcessedAt: new Date(),
        },
      });
    });

    return { fromYear: dto.fromYear, toYear: dto.toYear, carriedRecords };
  }

  /**
   * Admin / HR: Manual balance adjustment for exceptional cases.
   */
  async adjustBalance(dto: AdjustBalanceDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.ensureEmployeeBalances(dto.employeeId, dto.year, tx);
      const bal = await this.lockBalanceRow(tx, dto.employeeId, dto.leaveTypeId, dto.year);

      const newAdjusted = Number((Number(bal.adjusted) + dto.daysDelta).toFixed(2));
      const updated = await tx.leaveBalance.update({
        where: { id: bal.id },
        data: { adjusted: newAdjusted },
      });

      await tx.leaveBalanceLedger.create({
        data: {
          balanceId: bal.id,
          changeType: LeaveLedgerChangeType.ADJUSTMENT,
          daysDelta: dto.daysDelta,
          balanceAfter: this.computeAvailable(updated),
          note: dto.note,
          createdById: actorId,
        },
      });

      return updated;
    });
  }
}
