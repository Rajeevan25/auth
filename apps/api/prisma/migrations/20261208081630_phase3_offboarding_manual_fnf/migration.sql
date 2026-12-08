-- CreateEnum
CREATE TYPE "ResignationStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ExitType" AS ENUM ('RESIGNATION', 'TERMINATION', 'END_OF_CONTRACT', 'RETIREMENT', 'DEATH', 'ENTITY_SETTLEMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ExitCaseStatus" AS ENUM ('OPEN', 'NOTICE', 'CLEARANCE', 'SETTLEMENT', 'READY_TO_CLOSE', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NoticeBuyoutType" AS ENUM ('NONE', 'PAY_IN_LIEU', 'RECOVERY');

-- CreateEnum
CREATE TYPE "ClearanceDepartment" AS ENUM ('MANAGER', 'IT', 'ASSETS', 'FINANCE', 'HR', 'ADMIN', 'SECURITY', 'OTHER');

-- CreateEnum
CREATE TYPE "ClearanceItemStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'CLEARED', 'WAIVED', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "RehireEligibilityStatus" AS ENUM ('ELIGIBLE', 'NOT_ELIGIBLE', 'REVIEW_REQUIRED');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('DRAFT', 'HR_REVIEW', 'FINANCE_VERIFICATION', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID', 'FINALIZED', 'REVERSED');

-- CreateEnum
CREATE TYPE "SettlementComponentType" AS ENUM ('FINAL_SALARY', 'OVERTIME', 'ALLOWANCE', 'LEAVE_ENCASHMENT', 'GRATUITY', 'REIMBURSEMENT', 'BONUS', 'OTHER_EARNING', 'LOAN_RECOVERY', 'ADVANCE_RECOVERY', 'NOTICE_RECOVERY', 'EXPENSE_RECOVERY', 'OTHER_DEDUCTION');

-- CreateEnum
CREATE TYPE "SettlementDirection" AS ENUM ('EARNING', 'DEDUCTION');

-- CreateEnum
CREATE TYPE "SettlementComponentSource" AS ENUM ('MANUAL', 'PROVIDER');

-- CreateEnum
CREATE TYPE "SettlementComponentStatus" AS ENUM ('PROPOSED', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "resignation_reasons" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resignation_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resignations" (
    "id" TEXT NOT NULL,
    "resignationNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "proposedLwd" DATE NOT NULL,
    "reasonId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "attachmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contractualNoticeDays" INTEGER NOT NULL DEFAULT 30,
    "employeeConfirmed" BOOLEAN NOT NULL DEFAULT true,
    "status" "ResignationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "approvalInstanceId" TEXT,
    "withdrawnAt" TIMESTAMP(3),
    "withdrawnReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resignations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exit_cases" (
    "id" TEXT NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "exitType" "ExitType" NOT NULL DEFAULT 'RESIGNATION',
    "resignationId" TEXT,
    "status" "ExitCaseStatus" NOT NULL DEFAULT 'OPEN',
    "approvedLwd" DATE NOT NULL,
    "exitPayrollMode" TEXT NOT NULL DEFAULT 'SETTLEMENT',
    "separationEventId" TEXT,
    "ownerHrId" TEXT,
    "noSettlementRequired" BOOLEAN NOT NULL DEFAULT false,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exit_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notice_periods" (
    "id" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "contractualDays" INTEGER NOT NULL DEFAULT 30,
    "requiredDays" INTEGER NOT NULL DEFAULT 30,
    "startDate" DATE NOT NULL,
    "expectedLwd" DATE NOT NULL,
    "approvedLwd" DATE NOT NULL,
    "servedDays" INTEGER NOT NULL DEFAULT 0,
    "waivedDays" INTEGER NOT NULL DEFAULT 0,
    "shortfallDays" INTEGER NOT NULL DEFAULT 0,
    "buyoutType" "NoticeBuyoutType" NOT NULL DEFAULT 'NONE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notice_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clearance_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_template_items" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "department" "ClearanceDepartment" NOT NULL,
    "title" TEXT NOT NULL,
    "dueOffsetDays" INTEGER NOT NULL DEFAULT 0,
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "providerKey" TEXT,

    CONSTRAINT "clearance_template_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_items" (
    "id" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "department" "ClearanceDepartment" NOT NULL,
    "title" TEXT NOT NULL,
    "assigneeId" TEXT,
    "dueDate" DATE NOT NULL,
    "status" "ClearanceItemStatus" NOT NULL DEFAULT 'PENDING',
    "comments" TEXT,
    "evidenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "waiverReason" TEXT,
    "waiverEvidenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "waivedById" TEXT,
    "waivedAt" TIMESTAMP(3),
    "providerKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clearance_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_transfer_plans" (
    "id" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_transfer_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kt_items" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "receiverId" TEXT,
    "dueDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "signedOffBy" TEXT,
    "signedOffAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kt_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exit_interviews" (
    "id" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "interviewerId" TEXT,
    "answersJson" JSONB,
    "isConfidential" BOOLEAN NOT NULL DEFAULT true,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exit_interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rehire_eligibilities" (
    "id" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "status" "RehireEligibilityStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "reason" TEXT NOT NULL,
    "decidedById" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewDate" DATE,

    CONSTRAINT "rehire_eligibilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "final_settlements" (
    "id" TEXT NOT NULL,
    "settlementNumber" TEXT NOT NULL,
    "exitCaseId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "status" "SettlementStatus" NOT NULL DEFAULT 'DRAFT',
    "totalEarnings" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPayable" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "approvalInstanceId" TEXT,
    "hrReviewedById" TEXT,
    "hrReviewedAt" TIMESTAMP(3),
    "financeVerifiedById" TEXT,
    "financeVerifiedAt" TIMESTAMP(3),
    "finalizedAt" TIMESTAMP(3),
    "statementDocId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "final_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settlement_components" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "componentType" "SettlementComponentType" NOT NULL,
    "direction" "SettlementDirection" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "source" "SettlementComponentSource" NOT NULL DEFAULT 'MANUAL',
    "providerKey" TEXT,
    "ruleVersionRef" TEXT,
    "inputsJson" JSONB,
    "breakdownJson" JSONB,
    "legalBasis" TEXT,
    "effectiveDate" DATE NOT NULL,
    "evidenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "justification" TEXT,
    "enteredById" TEXT,
    "reviewedById" TEXT,
    "status" "SettlementComponentStatus" NOT NULL DEFAULT 'ACCEPTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settlement_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settlement_adjustments" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "componentType" "SettlementComponentType" NOT NULL,
    "direction" "SettlementDirection" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "approvalInstanceId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settlement_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settlement_payments" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "bankAccountId" TEXT,
    "paymentReference" TEXT NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "journalEntryId" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settlement_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resignation_reasons_code_key" ON "resignation_reasons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "resignations_resignationNumber_key" ON "resignations"("resignationNumber");

-- CreateIndex
CREATE INDEX "resignations_employeeId_status_idx" ON "resignations"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exit_cases_caseNumber_key" ON "exit_cases"("caseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "exit_cases_resignationId_key" ON "exit_cases"("resignationId");

-- CreateIndex
CREATE INDEX "exit_cases_employeeId_status_idx" ON "exit_cases"("employeeId", "status");

-- CreateIndex
CREATE INDEX "exit_cases_approvedLwd_status_idx" ON "exit_cases"("approvedLwd", "status");

-- CreateIndex
CREATE UNIQUE INDEX "notice_periods_exitCaseId_key" ON "notice_periods"("exitCaseId");

-- CreateIndex
CREATE INDEX "clearance_items_exitCaseId_status_idx" ON "clearance_items"("exitCaseId", "status");

-- CreateIndex
CREATE INDEX "clearance_items_assigneeId_status_idx" ON "clearance_items"("assigneeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_transfer_plans_exitCaseId_key" ON "knowledge_transfer_plans"("exitCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "exit_interviews_exitCaseId_key" ON "exit_interviews"("exitCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "rehire_eligibilities_exitCaseId_key" ON "rehire_eligibilities"("exitCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "final_settlements_settlementNumber_key" ON "final_settlements"("settlementNumber");

-- CreateIndex
CREATE UNIQUE INDEX "final_settlements_exitCaseId_key" ON "final_settlements"("exitCaseId");

-- CreateIndex
CREATE INDEX "final_settlements_employeeId_status_idx" ON "final_settlements"("employeeId", "status");

-- CreateIndex
CREATE INDEX "settlement_components_settlementId_idx" ON "settlement_components"("settlementId");

-- CreateIndex
CREATE UNIQUE INDEX "settlement_payments_settlementId_key" ON "settlement_payments"("settlementId");

-- AddForeignKey
ALTER TABLE "resignations" ADD CONSTRAINT "resignations_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES "resignation_reasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exit_cases" ADD CONSTRAINT "exit_cases_resignationId_fkey" FOREIGN KEY ("resignationId") REFERENCES "resignations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_periods" ADD CONSTRAINT "notice_periods_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_template_items" ADD CONSTRAINT "clearance_template_items_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "clearance_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_items" ADD CONSTRAINT "clearance_items_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_transfer_plans" ADD CONSTRAINT "knowledge_transfer_plans_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kt_items" ADD CONSTRAINT "kt_items_planId_fkey" FOREIGN KEY ("planId") REFERENCES "knowledge_transfer_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exit_interviews" ADD CONSTRAINT "exit_interviews_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehire_eligibilities" ADD CONSTRAINT "rehire_eligibilities_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "final_settlements" ADD CONSTRAINT "final_settlements_exitCaseId_fkey" FOREIGN KEY ("exitCaseId") REFERENCES "exit_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlement_components" ADD CONSTRAINT "settlement_components_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "final_settlements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlement_adjustments" ADD CONSTRAINT "settlement_adjustments_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "final_settlements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlement_payments" ADD CONSTRAINT "settlement_payments_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "final_settlements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
