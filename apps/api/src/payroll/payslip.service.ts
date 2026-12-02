import { Injectable } from '@nestjs/common';
import {
  PayslipPaymentStatus,
  SalaryComponentCategory,
  SalaryStructureStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import { ReissuePayslipDto } from './dto/payroll.dto';

@Injectable()
export class PayslipService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyOverview(userId: string) {
    const now = new Date();
    const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const yearEnd = new Date(Date.UTC(now.getUTCFullYear(), 11, 31));

    const [activeStructure, latestPayslip, ytdPayslips, latestRun] = await Promise.all([
      this.prisma.employeeSalaryStructure.findFirst({
        where: { userId, status: SalaryStructureStatus.ACTIVE },
        include: { items: { include: { component: true } } },
      }),
      this.prisma.payslip.findFirst({
        where: { userId, isPublished: true, isLatestVersion: true },
        include: {
          payrollRun: {
            select: {
              id: true,
              runCode: true,
              frequency: true,
              periodStart: true,
              periodEnd: true,
              paymentDate: true,
              status: true,
            },
          },
          lineItems: true,
        },
        orderBy: { payrollRun: { periodStart: 'desc' } },
      }),
      this.prisma.payslip.findMany({
        where: {
          userId,
          isPublished: true,
          isLatestVersion: true,
          payrollRun: {
            periodStart: { gte: yearStart, lte: yearEnd },
          },
        },
        select: {
          grossEarnings: true,
          totalDeductions: true,
          netSalary: true,
          employerContributions: true,
        },
      }),
      this.prisma.payrollRun.findFirst({
        orderBy: { periodStart: 'desc' },
        select: { runCode: true, status: true, periodStart: true, periodEnd: true, paymentDate: true },
      }),
    ]);

    const ytdEarnings = ytdPayslips.reduce((sum, p) => sum + Number(p.grossEarnings), 0);
    const ytdDeductions = ytdPayslips.reduce((sum, p) => sum + Number(p.totalDeductions), 0);
    const ytdNet = ytdPayslips.reduce((sum, p) => sum + Number(p.netSalary), 0);

    return {
      currentMonthlyGross: activeStructure ? Number(activeStructure.grossSalary) : 0,
      latestNetSalary: latestPayslip ? Number(latestPayslip.netSalary) : 0,
      totalAllowances: latestPayslip ? Number(latestPayslip.totalAllowances) : 0,
      totalDeductions: latestPayslip ? Number(latestPayslip.totalDeductions) : 0,
      latestPaymentDate: latestPayslip?.payrollRun.paymentDate ?? null,
      currentPayrollStatus: latestRun?.status ?? null,
      latestPayslip,
      ytdEarnings,
      ytdDeductions,
      ytdNet,
    };
  }

  async listMyPayslips(
    userId: string,
    filters?: {
      year?: number;
      month?: number;
      paymentStatus?: PayslipPaymentStatus;
      search?: string;
      includeHistory?: boolean;
    },
  ) {
    const where: any = {
      userId,
      isPublished: true,
    };

    if (!filters?.includeHistory) {
      where.isLatestVersion = true;
    }
    if (filters?.paymentStatus) {
      where.paymentStatus = filters.paymentStatus;
    }
    if (filters?.year) {
      const start = filters.month
        ? new Date(Date.UTC(filters.year, filters.month - 1, 1))
        : new Date(Date.UTC(filters.year, 0, 1));
      const end = filters.month
        ? new Date(Date.UTC(filters.year, filters.month, 0))
        : new Date(Date.UTC(filters.year, 11, 31));
      where.payrollRun = { periodStart: { gte: start, lte: end } };
    }
    if (filters?.search) {
      where.OR = [
        { payslipNumber: { contains: filters.search, mode: 'insensitive' } },
        { reissueReason: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.payslip.findMany({
      where,
      include: {
        payrollRun: {
          select: {
            id: true,
            runCode: true,
            frequency: true,
            periodStart: true,
            periodEnd: true,
            paymentDate: true,
            status: true,
          },
        },
        lineItems: true,
      },
      orderBy: [{ payrollRun: { periodStart: 'desc' } }, { version: 'desc' }],
    });
  }

  async getMyPayslipDetail(userId: string, payslipId: string) {
    const payslip = await this.prisma.payslip.findUnique({
      where: { id: payslipId },
      include: {
        payrollRun: true,
        lineItems: true,
        parentPayslip: {
          select: { id: true, payslipNumber: true, version: true, createdAt: true },
        },
        reissues: {
          select: { id: true, payslipNumber: true, version: true, reissueReason: true, createdAt: true },
        },
      },
    });

    if (!payslip || payslip.userId !== userId || !payslip.isPublished) {
      throw new AppError('Payslip not found', 404);
    }

    const versions = await this.prisma.payslip.findMany({
      where: { userId, payslipNumber: payslip.payslipNumber, isPublished: true },
      select: {
        id: true,
        version: true,
        isLatestVersion: true,
        reissueReason: true,
        netSalary: true,
        createdAt: true,
      },
      orderBy: { version: 'desc' },
    });

    return { payslip, versions };
  }

  async getMyAnnualSummary(userId: string, year: number) {
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year, 11, 31));

    const payslips = await this.prisma.payslip.findMany({
      where: {
        userId,
        isPublished: true,
        isLatestVersion: true,
        payrollRun: { periodStart: { gte: yearStart, lte: yearEnd } },
      },
      include: {
        payrollRun: { select: { periodStart: true, periodEnd: true, paymentDate: true } },
        lineItems: true,
      },
      orderBy: { payrollRun: { periodStart: 'asc' } },
    });

    let totalBasic = 0;
    let totalAllowances = 0;
    let totalOvertime = 0;
    let totalBonus = 0;
    let totalGross = 0;
    let totalEmployeeEpf = 0;
    let totalApitTax = 0;
    let totalUnpaidLeave = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalEmployerContributions = 0;

    for (const p of payslips) {
      totalBasic += Number(p.basicSalary);
      totalAllowances += Number(p.totalAllowances);
      totalOvertime += Number(p.overtimePay);
      totalBonus += Number(p.bonusPay);
      totalGross += Number(p.grossEarnings);
      totalDeductions += Number(p.totalDeductions);
      totalNet += Number(p.netSalary);
      totalEmployerContributions += Number(p.employerContributions);

      for (const li of p.lineItems) {
        if (li.code === 'EPF_EMP') totalEmployeeEpf += Number(li.amount);
        if (li.code === 'APIT') totalApitTax += Number(li.amount);
        if (li.code === 'UNPAID_LEAVE') totalUnpaidLeave += Number(li.amount);
      }
    }

    return {
      year,
      monthsCount: payslips.length,
      totalBasic,
      totalAllowances,
      totalOvertime,
      totalBonus,
      totalGross,
      totalEmployeeEpf,
      totalApitTax,
      totalUnpaidLeave,
      totalDeductions,
      totalNet,
      totalEmployerContributions,
      monthlyBreakdown: payslips,
    };
  }

  async listHrPayslips(filters?: { runId?: string; userId?: string }) {
    return this.prisma.payslip.findMany({
      where: {
        payrollRunId: filters?.runId,
        userId: filters?.userId,
      },
      include: {
        payrollRun: {
          select: {
            id: true,
            runCode: true,
            periodStart: true,
            periodEnd: true,
            paymentDate: true,
            status: true,
          },
        },
        lineItems: true,
      },
      orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
    });
  }

  async publishRunPayslips(runId: string) {
    const result = await this.prisma.payslip.updateMany({
      where: { payrollRunId: runId, isLatestVersion: true },
      data: { isPublished: true, publishedAt: new Date() },
    });
    return { publishedCount: result.count };
  }

  async reissuePayslip(payslipId: string, dto: ReissuePayslipDto) {
    const existing = await this.prisma.payslip.findUnique({
      where: { id: payslipId },
    });
    if (!existing) {
      throw new AppError('Payslip not found', 404);
    }

    let basicSalary = 0;
    let totalAllowances = 0;
    let overtimePay = 0;
    let bonusPay = 0;
    let totalDeductions = 0;
    let employerContributions = 0;

    for (const item of dto.lineItems) {
      if (item.category === SalaryComponentCategory.EARNING) {
        if (item.code === 'BASIC') basicSalary += item.amount;
        else if (item.code === 'OVERTIME') overtimePay += item.amount;
        else if (item.code === 'BONUS') bonusPay += item.amount;
        else totalAllowances += item.amount;
      } else if (item.category === SalaryComponentCategory.DEDUCTION) {
        totalDeductions += item.amount;
      } else if (item.category === SalaryComponentCategory.EMPLOYER_CONTRIBUTION) {
        employerContributions += item.amount;
      }
    }

    const grossEarnings = basicSalary + totalAllowances + overtimePay + bonusPay;
    const netSalary = Math.max(0, grossEarnings - totalDeductions);

    return this.prisma.$transaction(async (tx) => {
      await tx.payslip.updateMany({
        where: { payslipNumber: existing.payslipNumber, isLatestVersion: true },
        data: { isLatestVersion: false },
      });

      const maxVersion = await tx.payslip.aggregate({
        where: { payslipNumber: existing.payslipNumber },
        _max: { version: true },
      });

      const nextVersion = (maxVersion._max.version ?? existing.version) + 1;

      return tx.payslip.create({
        data: {
          payrollRunId: existing.payrollRunId,
          userId: existing.userId,
          payslipNumber: existing.payslipNumber,
          version: nextVersion,
          parentPayslipId: existing.id,
          isLatestVersion: true,
          reissueReason: dto.reissueReason,
          employeeCode: existing.employeeCode,
          employeeName: existing.employeeName,
          designationName: existing.designationName,
          departmentName: existing.departmentName,
          branchName: existing.branchName,
          employmentType: existing.employmentType,
          joiningDate: existing.joiningDate,
          maskedBankAccount: existing.maskedBankAccount,
          workingDays: existing.workingDays,
          paidLeaveDays: existing.paidLeaveDays,
          unpaidLeaveDays: existing.unpaidLeaveDays,
          absentDays: existing.absentDays,
          approvedOvertimeMinutes: existing.approvedOvertimeMinutes,
          basicSalary,
          totalAllowances,
          overtimePay,
          bonusPay,
          grossEarnings,
          totalDeductions,
          netSalary,
          employerContributions,
          paymentStatus: existing.paymentStatus,
          isPublished: dto.publishImmediately,
          publishedAt: dto.publishImmediately ? new Date() : null,
          lineItems: {
            create: dto.lineItems.map((li) => ({
              componentId: li.componentId ?? null,
              code: li.code,
              name: li.name,
              category: li.category,
              amount: li.amount,
              notes: li.notes ?? null,
            })),
          },
        },
        include: { lineItems: true, payrollRun: true },
      });
    });
  }
}
