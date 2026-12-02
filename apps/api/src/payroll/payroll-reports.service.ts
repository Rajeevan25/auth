import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';

@Injectable()
export class PayrollReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummaryReport(year?: number) {
    const targetYear = year ?? new Date().getUTCFullYear();
    const start = new Date(Date.UTC(targetYear, 0, 1));
    const end = new Date(Date.UTC(targetYear, 11, 31));

    const runs = await this.prisma.payrollRun.findMany({
      where: {
        periodStart: { gte: start, lte: end },
        status: { not: 'CANCELLED' },
      },
      orderBy: { periodStart: 'asc' },
    });

    const totals = runs.reduce(
      (acc, r) => ({
        totalGross: acc.totalGross + Number(r.totalGross),
        totalDeductions: acc.totalDeductions + Number(r.totalDeductions),
        totalNet: acc.totalNet + Number(r.totalNet),
        totalEmployerContributions:
          acc.totalEmployerContributions + Number(r.totalEmployerContributions),
      }),
      { totalGross: 0, totalDeductions: 0, totalNet: 0, totalEmployerContributions: 0 },
    );

    return { year: targetYear, runs, totals };
  }

  async getDepartmentCostReport(runId?: string) {
    const targetRun = runId
      ? await this.prisma.payrollRun.findUnique({ where: { id: runId } })
      : await this.prisma.payrollRun.findFirst({
          where: { status: { not: 'CANCELLED' } },
          orderBy: { periodStart: 'desc' },
        });

    if (!targetRun) {
      return { run: null, departments: [] };
    }

    const payslips = await this.prisma.payslip.findMany({
      where: { payrollRunId: targetRun.id, isLatestVersion: true },
    });

    const deptMap = new Map<
      string,
      {
        department: string;
        employees: number;
        gross: number;
        deductions: number;
        net: number;
        employerContributions: number;
      }
    >();

    for (const p of payslips) {
      const key = p.departmentName || 'Unassigned';
      const entry = deptMap.get(key) ?? {
        department: key,
        employees: 0,
        gross: 0,
        deductions: 0,
        net: 0,
        employerContributions: 0,
      };
      entry.employees += 1;
      entry.gross += Number(p.grossEarnings);
      entry.deductions += Number(p.totalDeductions);
      entry.net += Number(p.netSalary);
      entry.employerContributions += Number(p.employerContributions);
      deptMap.set(key, entry);
    }

    return {
      run: targetRun,
      departments: Array.from(deptMap.values()).sort((a, b) => b.gross - a.gross),
    };
  }

  async getStatutoryFilingReport(runId: string) {
    const run = await this.prisma.payrollRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }

    const payslips = await this.prisma.payslip.findMany({
      where: { payrollRunId: runId, isLatestVersion: true },
      include: {
        lineItems: true,
        user: { select: { payrollProfile: { select: { statutoryNumber: true, taxIdentificationNumber: true } } } },
      },
      orderBy: { employeeName: 'asc' },
    });

    const rows = payslips.map((p) => {
      const empEpf = Number(p.lineItems.find((l) => l.code === 'EPF_EMP')?.amount ?? 0);
      const emprEpf = Number(p.lineItems.find((l) => l.code === 'EPF_EMPR')?.amount ?? 0);
      const emprEtf = Number(p.lineItems.find((l) => l.code === 'ETF_EMPR')?.amount ?? 0);
      const apit = Number(p.lineItems.find((l) => l.code === 'APIT')?.amount ?? 0);
      return {
        payslipNumber: p.payslipNumber,
        employeeCode: p.employeeCode,
        employeeName: p.employeeName,
        epfMemberNo: p.user.payrollProfile?.statutoryNumber ?? null,
        tin: p.user.payrollProfile?.taxIdentificationNumber ?? null,
        employeeEpf: empEpf,
        employerEpf: emprEpf,
        totalEpf: empEpf + emprEpf,
        employerEtf: emprEtf,
        apitTax: apit,
      };
    });

    return { run, rows };
  }
}
