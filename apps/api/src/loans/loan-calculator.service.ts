import { Injectable } from '@nestjs/common';
import { LoanInterestMethod } from '@prisma/client';

export interface ScheduleLineResult {
  installmentNumber: number;
  dueDate: Date;
  principalDue: number;
  interestDue: number;
  totalDue: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

@Injectable()
export class LoanCalculatorService {
  calculateSchedule(params: {
    principal: number;
    annualInterestRate: number;
    installments: number;
    method: LoanInterestMethod;
    firstDueDate: Date;
  }): { monthlyInstallment: number; lines: ScheduleLineResult[] } {
    const P = round2(params.principal);
    const n = Math.max(1, Math.floor(params.installments));
    const annualRate = Math.max(0, params.annualInterestRate);
    const lines: ScheduleLineResult[] = [];

    if (params.method === LoanInterestMethod.INTEREST_FREE || annualRate === 0) {
      const basePrincipal = round2(P / n);
      let remaining = P;
      for (let i = 1; i <= n; i++) {
        const dueDate = new Date(params.firstDueDate);
        dueDate.setMonth(dueDate.getMonth() + (i - 1));
        const pDue = i === n ? round2(remaining) : basePrincipal;
        remaining = round2(remaining - pDue);
        lines.push({
          installmentNumber: i,
          dueDate,
          principalDue: pDue,
          interestDue: 0,
          totalDue: pDue,
        });
      }
      return { monthlyInstallment: basePrincipal, lines };
    }

    if (params.method === LoanInterestMethod.FLAT) {
      const totalInterest = round2(P * (annualRate / 100) * (n / 12));
      const basePrincipal = round2(P / n);
      const baseInterest = round2(totalInterest / n);
      let remP = P;
      let remI = totalInterest;
      for (let i = 1; i <= n; i++) {
        const dueDate = new Date(params.firstDueDate);
        dueDate.setMonth(dueDate.getMonth() + (i - 1));
        const pDue = i === n ? round2(remP) : basePrincipal;
        const iDue = i === n ? round2(remI) : baseInterest;
        remP = round2(remP - pDue);
        remI = round2(remI - iDue);
        lines.push({
          installmentNumber: i,
          dueDate,
          principalDue: pDue,
          interestDue: iDue,
          totalDue: round2(pDue + iDue),
        });
      }
      return { monthlyInstallment: round2(basePrincipal + baseInterest), lines };
    }

    // REDUCING_BALANCE (standard EMI)
    const r = annualRate / 100 / 12;
    const factor = Math.pow(1 + r, n);
    const emi = round2((P * r * factor) / (factor - 1));
    let balance = P;

    for (let i = 1; i <= n; i++) {
      const dueDate = new Date(params.firstDueDate);
      dueDate.setMonth(dueDate.getMonth() + (i - 1));
      const interestDue = round2(balance * r);
      const principalDue = i === n ? round2(balance) : round2(emi - interestDue);
      balance = round2(balance - principalDue);
      lines.push({
        installmentNumber: i,
        dueDate,
        principalDue,
        interestDue,
        totalDue: round2(principalDue + interestDue),
      });
    }

    return { monthlyInstallment: emi, lines };
  }
}
