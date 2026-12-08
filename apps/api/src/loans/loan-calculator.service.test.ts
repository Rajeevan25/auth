import { LoanInterestMethod } from '@prisma/client';
import { LoanCalculatorService } from './loan-calculator.service';

describe('LoanCalculatorService', () => {
  const calc = new LoanCalculatorService();
  const start = new Date('2026-01-01');

  it('computes interest-free schedule with exact principal sum', () => {
    const res = calc.calculateSchedule({
      principal: 100000,
      annualInterestRate: 0,
      installments: 3,
      method: LoanInterestMethod.INTEREST_FREE,
      firstDueDate: start,
    });
    expect(res.lines).toHaveLength(3);
    const totalPrincipal = res.lines.reduce((s, l) => s + l.principalDue, 0);
    expect(Math.round(totalPrincipal * 100) / 100).toBe(100000);
    expect(res.lines.every((l) => l.interestDue === 0)).toBe(true);
  });

  it('computes flat interest schedule accurately', () => {
    const res = calc.calculateSchedule({
      principal: 300000,
      annualInterestRate: 12,
      installments: 12,
      method: LoanInterestMethod.FLAT,
      firstDueDate: start,
    });
    expect(res.monthlyInstallment).toBe(28000);
    const totalPrincipal = res.lines.reduce((s, l) => s + l.principalDue, 0);
    const totalInterest = res.lines.reduce((s, l) => s + l.interestDue, 0);
    expect(Math.round(totalPrincipal * 100) / 100).toBe(300000);
    expect(Math.round(totalInterest * 100) / 100).toBe(36000);
  });

  it('computes reducing-balance EMI schedule and zeroes out principal', () => {
    const res = calc.calculateSchedule({
      principal: 300000,
      annualInterestRate: 12,
      installments: 12,
      method: LoanInterestMethod.REDUCING_BALANCE,
      firstDueDate: start,
    });
    expect(res.monthlyInstallment).toBeCloseTo(26654.64, 1);
    const totalPrincipal = res.lines.reduce((s, l) => s + l.principalDue, 0);
    expect(Math.round(totalPrincipal * 100) / 100).toBe(300000);
  });
});
