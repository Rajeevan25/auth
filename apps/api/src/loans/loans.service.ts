import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import {
  ClearanceDepartment,
  EmploymentStatus,
  LoanAccountStatus,
  LoanApplicationStatus,
  LoanInterestMethod,
  LoanLedgerEntryType,
  LoanProductCategory,
  PayrollAdjustmentStatus,
  PayrollAdjustmentType,
  Prisma,
  RepaymentLineStatus,
  SettlementComponentType,
  SettlementDirection,
} from '@prisma/client';
import { LegalEntitiesService } from '../lifecycle/legal-entities.service';
import { OffboardingService } from '../offboarding/offboarding.service';
import { SettlementService } from '../offboarding/settlement.service';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { ESignService } from '../platform/esign/esign.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { LoanCalculatorService } from './loan-calculator.service';

@Injectable()
export class LoansService implements OnModuleInit {
  private readonly logger = new Logger(LoansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: LoanCalculatorService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly templates: TemplatesService,
    private readonly esign: ESignService,
    private readonly legalEntities: LegalEntitiesService,
    @Optional() private readonly offboarding?: OffboardingService,
    @Optional() private readonly settlement?: SettlementService,
  ) {}

  onModuleInit(): void {
    this.approvals.registerHandler('LOANS.APPLICATION', {
      onApproved: async (instance) => {
        await this.onApplicationApproved(instance.subjectId);
      },
      onRejected: async (instance) => {
        await this.prisma.loanApplication.updateMany({
          where: { id: instance.subjectId },
          data: { status: LoanApplicationStatus.REJECTED },
        });
      },
    });

    if (this.offboarding) {
      this.offboarding.registerClearanceProvider({
        key: 'LOANS_MODULE',
        generateItems: async (exitCase) => {
          const active = await this.prisma.loanAccount.findMany({
            where: { employeeId: exitCase.employeeId, status: LoanAccountStatus.ACTIVE },
            include: { product: true },
          });
          return active.map((a) => ({
            department: ClearanceDepartment.FINANCE,
            title: `Settle ${a.product.name} (${a.accountNumber}) — Outstanding ${a.outstandingBalance}`,
          }));
        },
      });
    }

    if (this.settlement) {
      this.settlement.registerProvider({
        key: 'LOANS_RECOVERY',
        propose: async (exitCase) => {
          const active = await this.prisma.loanAccount.findMany({
            where: { employeeId: exitCase.employeeId, status: LoanAccountStatus.ACTIVE },
            include: { product: true },
          });
          return active
            .filter((a) => Number(a.outstandingBalance) > 0)
            .map((a) => ({
              componentType:
                a.product.category === LoanProductCategory.SALARY_ADVANCE
                  ? SettlementComponentType.ADVANCE_RECOVERY
                  : SettlementComponentType.LOAN_RECOVERY,
              direction: SettlementDirection.DEDUCTION,
              description: `Outstanding ${a.product.name} (${a.accountNumber})`,
              amount: Number(a.outstandingBalance),
              providerKey: 'LOANS_RECOVERY',
              inputsJson: { accountId: a.id, accountNumber: a.accountNumber },
              legalBasis: 'Loan Agreement & Payroll Deduction Authorization',
            }));
        },
      });
    }
  }

  async getOverview() {
    const [activeAccounts, pendingApplications, aggregates] = await Promise.all([
      this.prisma.loanAccount.count({ where: { status: LoanAccountStatus.ACTIVE } }),
      this.prisma.loanApplication.count({
        where: { status: LoanApplicationStatus.PENDING_APPROVAL },
      }),
      this.prisma.loanAccount.aggregate({
        where: { status: LoanAccountStatus.ACTIVE },
        _sum: { outstandingBalance: true, principal: true },
      }),
    ]);

    return {
      activeAccounts,
      pendingApplications,
      totalOutstanding: Number(aggregates._sum.outstandingBalance ?? 0),
      totalPrincipalDisbursed: Number(aggregates._sum.principal ?? 0),
    };
  }

  async listProducts() {
    return this.prisma.loanProduct.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createProduct(dto: {
    code: string;
    name: string;
    category: LoanProductCategory;
    interestMethod: LoanInterestMethod;
    annualInterestRate?: number;
    minAmount?: number;
    maxAmount: number;
    maxInstallments?: number;
    minServiceMonths?: number;
    excludeProbation?: boolean;
  }) {
    return this.prisma.loanProduct.create({
      data: {
        code: dto.code.toUpperCase(),
        name: dto.name,
        category: dto.category,
        interestMethod: dto.interestMethod,
        annualInterestRate: dto.annualInterestRate ?? 0,
        minAmount: dto.minAmount ?? 0,
        maxAmount: dto.maxAmount,
        maxInstallments: dto.maxInstallments ?? 12,
        minServiceMonths: dto.minServiceMonths ?? 0,
        excludeProbation: dto.excludeProbation ?? true,
      },
    });
  }

  async applyForLoan(
    employeeId: string,
    dto: { productId: string; requestedAmount: number; installments: number; purpose: string },
    ipAddress?: string,
  ) {
    const [product, employee] = await Promise.all([
      this.prisma.loanProduct.findUnique({ where: { id: dto.productId } }),
      this.prisma.user.findUnique({ where: { id: employeeId }, include: { profile: true } }),
    ]);
    if (!product || !product.isActive) throw new NotFoundError('Loan product not found');
    if (!employee) throw new NotFoundError('Employee not found');

    if (
      dto.requestedAmount < Number(product.minAmount) ||
      dto.requestedAmount > Number(product.maxAmount)
    ) {
      throw new BadRequestError(
        `Requested amount must be between ${product.minAmount} and ${product.maxAmount}`,
      );
    }
    if (dto.installments < 1 || dto.installments > product.maxInstallments) {
      throw new BadRequestError(`Installments must be between 1 and ${product.maxInstallments}`);
    }
    if (product.excludeProbation && employee.profile?.employmentStatus === EmploymentStatus.PROBATION) {
      throw new BadRequestError('Employees on probation are not eligible for this loan product');
    }

    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const legalEntityId = employee.legalEntityId ?? defaultEntity.id;
    const applicationNumber = await this.numbering.next('LOAN_APP', undefined, {
      prefix: 'LAPP-',
      padding: 5,
    });

    const app = await this.prisma.loanApplication.create({
      data: {
        applicationNumber,
        employeeId,
        legalEntityId,
        productId: product.id,
        requestedAmount: dto.requestedAmount,
        installments: dto.installments,
        purpose: dto.purpose,
        eligibilitySnapshot: {
          employmentStatus: employee.profile?.employmentStatus ?? 'ACTIVE',
          checkedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
        status: LoanApplicationStatus.PENDING_APPROVAL,
      },
    });

    const instance = await this.approvals.start({
      processKey: 'LOANS.APPLICATION',
      subjectType: 'LoanApplication',
      subjectId: app.id,
      legalEntityId,
      requesterId: employeeId,
      ipAddress,
      context: {
        employeeId,
        departmentId: employee.departmentId,
        amount: dto.requestedAmount,
        title: `${product.name} ${applicationNumber}: ${dto.requestedAmount} (${employee.name})`,
        linkUrl: '/hr/services/loans',
      },
    });

    return this.prisma.loanApplication.update({
      where: { id: app.id },
      data: { approvalInstanceId: instance.id },
      include: { product: true },
    });
  }

  private async onApplicationApproved(applicationId: string) {
    const app = await this.prisma.loanApplication.findUnique({
      where: { id: applicationId },
      include: { product: true },
    });
    if (!app) return;

    const emp = await this.prisma.user.findUnique({ where: { id: app.employeeId } });
    let agreementDocId: string | null = null;
    let signatureReqId: string | null = null;

    try {
      const doc = await this.templates.generateDocument({
        templateKey: 'LOAN_AGREEMENT',
        legalEntityId: app.legalEntityId,
        employeeId: app.employeeId,
        subjectType: 'LoanApplication',
        subjectId: app.id,
        data: {
          applicationNumber: app.applicationNumber,
          employeeName: emp?.name ?? app.employeeId,
          productName: app.product.name,
          amount: String(app.requestedAmount),
          installments: String(app.installments),
          interestRate: String(app.product.annualInterestRate),
        },
      });
      agreementDocId = doc.id;
      const sig = await this.esign.createSignatureRequest({
        documentId: doc.id,
        signatories: [{ userId: app.employeeId, roleLabel: 'Borrower' }],
      });
      signatureReqId = sig.id;
    } catch (err) {
      this.logger.debug(`Loan agreement doc skipped: ${(err as Error).message}`);
    }

    await this.prisma.loanApplication.update({
      where: { id: app.id },
      data: {
        status: LoanApplicationStatus.APPROVED,
        agreementDocId,
        signatureReqId,
      },
    });
  }

  async disburseLoan(
    applicationId: string,
    actorId: string,
    dto: { disbursementRef: string; firstDueDate: string },
  ) {
    const app = await this.prisma.loanApplication.findUnique({
      where: { id: applicationId },
      include: { product: true },
    });
    if (!app) throw new NotFoundError('Loan application not found');
    if (
      app.status !== LoanApplicationStatus.APPROVED &&
      app.status !== LoanApplicationStatus.AGREEMENT_PENDING
    ) {
      throw new BadRequestError('Loan application must be APPROVED before disbursement');
    }

    const principal = Number(app.requestedAmount);
    const rate = Number(app.product.annualInterestRate);
    const calc = this.calculator.calculateSchedule({
      principal,
      annualInterestRate: rate,
      installments: app.installments,
      method: app.product.interestMethod,
      firstDueDate: new Date(dto.firstDueDate),
    });

    const accountNumber = await this.numbering.next('LOAN');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.loanAccount.create({
        data: {
          accountNumber,
          applicationId: app.id,
          employeeId: app.employeeId,
          legalEntityId: app.legalEntityId,
          productId: app.productId,
          principal,
          annualInterestRate: rate,
          interestMethod: app.product.interestMethod,
          installments: app.installments,
          monthlyInstallment: calc.monthlyInstallment,
          outstandingBalance: principal,
          disbursedAt: new Date(),
          disbursementRef: dto.disbursementRef,
          status: LoanAccountStatus.ACTIVE,
          schedule: {
            create: calc.lines.map((l) => ({
              installmentNumber: l.installmentNumber,
              dueDate: l.dueDate,
              principalDue: l.principalDue,
              interestDue: l.interestDue,
              totalDue: l.totalDue,
            })),
          },
          ledger: {
            create: {
              entryType: LoanLedgerEntryType.DISBURSEMENT,
              amount: principal,
              balanceAfter: principal,
              referenceId: dto.disbursementRef,
              note: `Disbursed via ${dto.disbursementRef}`,
              createdById: actorId,
            },
          },
        },
        include: { schedule: true, product: true },
      });

      await tx.loanApplication.update({
        where: { id: app.id },
        data: { status: LoanApplicationStatus.DISBURSED },
      });

      return account;
    });
  }

  async generatePayrollDeductions(periodStart: Date, periodEnd: Date) {
    const dueLines = await this.prisma.repaymentScheduleLine.findMany({
      where: {
        status: RepaymentLineStatus.DUE,
        dueDate: { gte: periodStart, lte: periodEnd },
        account: { status: LoanAccountStatus.ACTIVE },
      },
      include: { account: { include: { product: true } } },
    });

    let created = 0;
    for (const line of dueLines) {
      const existing = await this.prisma.payrollAdjustment.findFirst({
        where: { sourceType: 'LOAN_SCHEDULE_LINE', sourceId: line.id },
      });
      if (existing) continue;

      const adjType =
        line.account.product.category === LoanProductCategory.SALARY_ADVANCE
          ? PayrollAdjustmentType.SALARY_ADVANCE_RECOVERY
          : PayrollAdjustmentType.LOAN_RECOVERY;

      await this.prisma.payrollAdjustment.create({
        data: {
          userId: line.account.employeeId,
          type: adjType,
          description: `${line.account.product.name} (${line.account.accountNumber}) Installment #${line.installmentNumber}`,
          amount: line.totalDue,
          isTaxable: false,
          isEpfEtfLiable: false,
          targetPeriodStart: periodStart,
          status: PayrollAdjustmentStatus.PENDING,
          sourceType: 'LOAN_SCHEDULE_LINE',
          sourceId: line.id,
        },
      });
      created += 1;
    }

    return { generated: created };
  }

  async recordPayrollRecovery(lineId: string, amountRecovered: number, payrollRunId: string) {
    const line = await this.prisma.repaymentScheduleLine.findUnique({
      where: { id: lineId },
      include: { account: true },
    });
    if (!line || line.status === RepaymentLineStatus.DEDUCTED) return;

    const principalPortion = Math.min(amountRecovered, Number(line.principalDue));
    const nextBalance = Math.max(
      0,
      Math.round((Number(line.account.outstandingBalance) - principalPortion) * 100) / 100,
    );
    const isFull = amountRecovered >= Number(line.totalDue);

    await this.prisma.$transaction([
      this.prisma.repaymentScheduleLine.update({
        where: { id: line.id },
        data: {
          amountPaid: amountRecovered,
          status: isFull ? RepaymentLineStatus.DEDUCTED : RepaymentLineStatus.PARTIAL,
          payrollRunId,
        },
      }),
      this.prisma.loanLedgerEntry.create({
        data: {
          accountId: line.accountId,
          entryType: LoanLedgerEntryType.RECOVERY_PAYROLL,
          amount: -principalPortion,
          balanceAfter: nextBalance,
          referenceId: payrollRunId,
          note: `Payroll recovery for installment #${line.installmentNumber}`,
        },
      }),
      this.prisma.loanAccount.update({
        where: { id: line.accountId },
        data: {
          outstandingBalance: nextBalance,
          status: nextBalance <= 0 ? LoanAccountStatus.CLOSED : LoanAccountStatus.ACTIVE,
        },
      }),
    ]);
  }

  async recordEarlySettlement(accountId: string, actorId: string, amount: number, reference: string) {
    const account = await this.prisma.loanAccount.findUnique({ where: { id: accountId } });
    if (!account) throw new NotFoundError('Loan account not found');
    const nextBalance = Math.max(0, Math.round((Number(account.outstandingBalance) - amount) * 100) / 100);

    await this.prisma.$transaction([
      this.prisma.loanLedgerEntry.create({
        data: {
          accountId,
          entryType: LoanLedgerEntryType.EARLY_SETTLEMENT,
          amount: -amount,
          balanceAfter: nextBalance,
          referenceId: reference,
          note: `Early settlement (${reference})`,
          createdById: actorId,
        },
      }),
      this.prisma.loanAccount.update({
        where: { id: accountId },
        data: {
          outstandingBalance: nextBalance,
          status: nextBalance <= 0 ? LoanAccountStatus.CLOSED : LoanAccountStatus.ACTIVE,
        },
      }),
      ...(nextBalance <= 0
        ? [
            this.prisma.repaymentScheduleLine.updateMany({
              where: { accountId, status: RepaymentLineStatus.DUE },
              data: { status: RepaymentLineStatus.SETTLED },
            }),
          ]
        : []),
    ]);
    return { outstandingBalance: nextBalance };
  }

  async listApplications(employeeId?: string) {
    const apps = await this.prisma.loanApplication.findMany({
      where: employeeId ? { employeeId } : {},
      include: { product: true, account: true },
      orderBy: { createdAt: 'desc' },
    });
    const empIds = Array.from(new Set(apps.map((a) => a.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return apps.map((a) => ({ ...a, employee: map.get(a.employeeId) ?? null }));
  }

  async listAccounts(employeeId?: string) {
    const accounts = await this.prisma.loanAccount.findMany({
      where: employeeId ? { employeeId } : {},
      include: {
        product: true,
        schedule: { orderBy: { installmentNumber: 'asc' } },
        ledger: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const empIds = Array.from(new Set(accounts.map((a) => a.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return accounts.map((a) => ({ ...a, employee: map.get(a.employeeId) ?? null }));
  }
}
