-- CreateEnum
CREATE TYPE "LoanProductCategory" AS ENUM ('PERSONAL_LOAN', 'EMERGENCY_LOAN', 'EDUCATION_LOAN', 'MEDICAL_LOAN', 'VEHICLE_LOAN', 'HOUSING_LOAN', 'SALARY_ADVANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "LoanInterestMethod" AS ENUM ('INTEREST_FREE', 'FLAT', 'REDUCING_BALANCE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "LoanApplicationStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'AGREEMENT_PENDING', 'DISBURSED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LoanAccountStatus" AS ENUM ('ACTIVE', 'CLOSED', 'WRITTEN_OFF', 'RESTRUCTURED');

-- CreateEnum
CREATE TYPE "RepaymentLineStatus" AS ENUM ('DUE', 'DEDUCTED', 'PARTIAL', 'MISSED', 'SETTLED');

-- CreateEnum
CREATE TYPE "LoanLedgerEntryType" AS ENUM ('DISBURSEMENT', 'INTEREST_ACCRUAL', 'RECOVERY_PAYROLL', 'RECOVERY_MANUAL', 'EARLY_SETTLEMENT', 'RESTRUCTURE', 'WRITE_OFF', 'REVERSAL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PayrollAdjustmentType" ADD VALUE 'LOAN_RECOVERY';
ALTER TYPE "PayrollAdjustmentType" ADD VALUE 'LEAVE_ENCASHMENT';

-- AlterTable
ALTER TABLE "payroll_adjustments" ADD COLUMN     "sourceId" TEXT,
ADD COLUMN     "sourceType" TEXT;

-- CreateTable
CREATE TABLE "loan_products" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "LoanProductCategory" NOT NULL DEFAULT 'PERSONAL_LOAN',
    "legalEntityId" TEXT,
    "interestMethod" "LoanInterestMethod" NOT NULL DEFAULT 'INTEREST_FREE',
    "annualInterestRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "minAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "maxAmount" DECIMAL(14,2) NOT NULL,
    "maxInstallments" INTEGER NOT NULL DEFAULT 12,
    "minServiceMonths" INTEGER NOT NULL DEFAULT 0,
    "excludeProbation" BOOLEAN NOT NULL DEFAULT true,
    "maxSalaryMultiple" DECIMAL(5,2),
    "maxDeductionPercentNet" DECIMAL(5,2) NOT NULL DEFAULT 40,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_applications" (
    "id" TEXT NOT NULL,
    "applicationNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "requestedAmount" DECIMAL(14,2) NOT NULL,
    "installments" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "eligibilitySnapshot" JSONB,
    "status" "LoanApplicationStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "approvalInstanceId" TEXT,
    "agreementDocId" TEXT,
    "signatureReqId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_accounts" (
    "id" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "principal" DECIMAL(14,2) NOT NULL,
    "annualInterestRate" DECIMAL(6,3) NOT NULL,
    "interestMethod" "LoanInterestMethod" NOT NULL,
    "installments" INTEGER NOT NULL,
    "monthlyInstallment" DECIMAL(14,2) NOT NULL,
    "outstandingBalance" DECIMAL(14,2) NOT NULL,
    "disbursedAt" TIMESTAMP(3),
    "disbursementRef" TEXT,
    "status" "LoanAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_repayment_schedule" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "installmentNumber" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "principalDue" DECIMAL(14,2) NOT NULL,
    "interestDue" DECIMAL(14,2) NOT NULL,
    "totalDue" DECIMAL(14,2) NOT NULL,
    "amountPaid" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "RepaymentLineStatus" NOT NULL DEFAULT 'DUE',
    "payrollRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_repayment_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_ledger_entries" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "entryType" "LoanLedgerEntryType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "referenceId" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loan_products_code_key" ON "loan_products"("code");

-- CreateIndex
CREATE UNIQUE INDEX "loan_applications_applicationNumber_key" ON "loan_applications"("applicationNumber");

-- CreateIndex
CREATE INDEX "loan_applications_employeeId_status_idx" ON "loan_applications"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "loan_accounts_accountNumber_key" ON "loan_accounts"("accountNumber");

-- CreateIndex
CREATE UNIQUE INDEX "loan_accounts_applicationId_key" ON "loan_accounts"("applicationId");

-- CreateIndex
CREATE INDEX "loan_accounts_employeeId_status_idx" ON "loan_accounts"("employeeId", "status");

-- CreateIndex
CREATE INDEX "loan_repayment_schedule_dueDate_status_idx" ON "loan_repayment_schedule"("dueDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "loan_repayment_schedule_accountId_installmentNumber_key" ON "loan_repayment_schedule"("accountId", "installmentNumber");

-- CreateIndex
CREATE INDEX "loan_ledger_entries_accountId_createdAt_idx" ON "loan_ledger_entries"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_productId_fkey" FOREIGN KEY ("productId") REFERENCES "loan_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_productId_fkey" FOREIGN KEY ("productId") REFERENCES "loan_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_repayment_schedule" ADD CONSTRAINT "loan_repayment_schedule_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "loan_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_ledger_entries" ADD CONSTRAINT "loan_ledger_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "loan_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
