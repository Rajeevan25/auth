import { Injectable } from '@nestjs/common';
import {
  PaymentBatchStatus,
  PayrollApprovalAction,
  PayrollPaymentMethod,
  PayrollRunStatus,
  PayslipPaymentStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../utils/errors';
import { BankFileExporterRegistry } from './bank-exporters/bank-file-exporter';
import { PayrollConfigService } from './payroll-config.service';

@Injectable()
export class PayrollPaymentService {
  private readonly exporterRegistry = new BankFileExporterRegistry();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: PayrollConfigService,
  ) {}

  async listBatches(runId?: string) {
    return this.prisma.payrollPaymentBatch.findMany({
      where: runId ? { payrollRunId: runId } : undefined,
      include: {
        payrollRun: { select: { id: true, runCode: true, paymentDate: true, status: true } },
        items: {
          include: {
            payslip: { select: { payslipNumber: true, employeeName: true, maskedBankAccount: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createBatch(runId: string, actorId: string, paymentMethod: PayrollPaymentMethod) {
    const run = await this.prisma.payrollRun.findUnique({
      where: { id: runId },
      include: {
        payslips: { where: { isLatestVersion: true } },
      },
    });
    if (!run) {
      throw new AppError('Payroll run not found', 404);
    }
    if (
      run.status !== PayrollRunStatus.APPROVED &&
      run.status !== PayrollRunStatus.PAYMENT_PROCESSING
    ) {
      throw new AppError(`Cannot create payment batch for run in ${run.status} status`, 400);
    }

    const config = await this.configService.getConfig();
    if (config.enforceSegregationOfDuties && run.approvedById === actorId) {
      throw new AppError(
        'Segregation of Duties violation: the approver cannot create or execute payment batches',
        403,
      );
    }

    if (run.payslips.length === 0) {
      throw new AppError('No payslips found in this payroll run', 400);
    }

    const existingCount = await this.prisma.payrollPaymentBatch.count({
      where: { payrollRunId: runId },
    });
    const batchCode = `PAY-${run.runCode}-${String(existingCount + 1).padStart(2, '0')}`;
    const totalAmount = run.payslips.reduce((sum, p) => sum + Number(p.netSalary), 0);

    return this.prisma.$transaction(async (tx) => {
      if (run.status === PayrollRunStatus.APPROVED) {
        await tx.payrollRun.update({
          where: { id: runId },
          data: { status: PayrollRunStatus.PAYMENT_PROCESSING },
        });
        await tx.payrollApprovalLog.create({
          data: {
            payrollRunId: runId,
            actorId,
            action: PayrollApprovalAction.PAYMENT_INITIATED,
            comment: `Payment batch ${batchCode} created (${paymentMethod})`,
          },
        });
      }

      return tx.payrollPaymentBatch.create({
        data: {
          payrollRunId: runId,
          batchCode,
          paymentMethod,
          status: PaymentBatchStatus.DRAFT,
          totalAmount,
          itemCount: run.payslips.length,
          createdById: actorId,
          items: {
            create: run.payslips.map((p) => ({
              payslipId: p.id,
              userId: p.userId,
              amount: p.netSalary,
              paymentMethod,
              status: PayslipPaymentStatus.PROCESSING,
            })),
          },
        },
        include: { items: true },
      });
    });
  }

  async exportBankFile(batchId: string, format = 'CSV') {
    const exporter = this.exporterRegistry.get(format);
    if (!exporter) {
      throw new AppError(
        `Unsupported bank export format "${format}". Supported: ${this.exporterRegistry.listFormats().join(', ')}`,
        400,
      );
    }

    const batch = await this.prisma.payrollPaymentBatch.findUnique({
      where: { id: batchId },
      include: {
        payrollRun: { select: { paymentDate: true } },
        items: {
          include: {
            payslip: {
              select: {
                payslipNumber: true,
                employeeCode: true,
                employeeName: true,
                maskedBankAccount: true,
              },
            },
            user: {
              select: {
                payrollProfile: {
                  select: {
                    bankName: true,
                    bankBranch: true,
                    accountHolderName: true,
                    routingOrSwiftCode: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!batch) {
      throw new AppError('Payment batch not found', 404);
    }

    const result = exporter.export({
      batchCode: batch.batchCode,
      currency: 'LKR',
      paymentDateIso: batch.payrollRun.paymentDate.toISOString().slice(0, 10),
      items: batch.items.map((item) => ({
        payslipNumber: item.payslip.payslipNumber,
        employeeCode: item.payslip.employeeCode,
        employeeName: item.payslip.employeeName,
        bankName: item.user.payrollProfile?.bankName ?? null,
        bankBranch: item.user.payrollProfile?.bankBranch ?? null,
        accountHolderName: item.user.payrollProfile?.accountHolderName ?? null,
        maskedBankAccount: item.payslip.maskedBankAccount,
        routingOrSwiftCode: item.user.payrollProfile?.routingOrSwiftCode ?? null,
        amount: Number(item.amount),
      })),
    });

    await this.prisma.payrollPaymentBatch.update({
      where: { id: batchId },
      data: { status: PaymentBatchStatus.EXPORTED, exportedAt: new Date() },
    });

    return {
      ...result,
      csv: result.content,
    };
  }

  async exportBankCsv(batchId: string) {
    const exported = await this.exportBankFile(batchId, 'CSV');
    return {
      filename: exported.filename,
      csv: exported.content,
    };
  }

  async reconcileBatch(batchId: string, actorId: string) {
    const batch = await this.prisma.payrollPaymentBatch.findUnique({
      where: { id: batchId },
      include: { payrollRun: true, items: true },
    });
    if (!batch) {
      throw new AppError('Payment batch not found', 404);
    }

    const config = await this.configService.getConfig();
    if (config.enforceSegregationOfDuties && batch.payrollRun.approvedById === actorId) {
      throw new AppError(
        'Segregation of Duties violation: the approver cannot reconcile payments',
        403,
      );
    }

    const now = new Date();
    const payslipIds = batch.items.map((i) => i.payslipId);

    return this.prisma.$transaction(async (tx) => {
      await tx.payrollPaymentItem.updateMany({
        where: { batchId },
        data: { status: PayslipPaymentStatus.PAID, paidAt: now },
      });

      await tx.payslip.updateMany({
        where: { id: { in: payslipIds } },
        data: { paymentStatus: PayslipPaymentStatus.PAID },
      });

      const updatedBatch = await tx.payrollPaymentBatch.update({
        where: { id: batchId },
        data: { status: PaymentBatchStatus.COMPLETED, reconciledAt: now },
      });

      await tx.payrollRun.update({
        where: { id: batch.payrollRunId },
        data: { status: PayrollRunStatus.PAID, paidById: actorId, paidAt: now },
      });

      await tx.payrollApprovalLog.create({
        data: {
          payrollRunId: batch.payrollRunId,
          actorId,
          action: PayrollApprovalAction.MARKED_PAID,
          comment: `Batch ${batch.batchCode} reconciled`,
        },
      });

      return updatedBatch;
    });
  }
}
