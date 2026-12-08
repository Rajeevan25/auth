-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LeaveLedgerChangeType" ADD VALUE 'ENCASHMENT';
ALTER TYPE "LeaveLedgerChangeType" ADD VALUE 'LAPSE';
ALTER TYPE "LeaveLedgerChangeType" ADD VALUE 'COMP_OFF_CREDIT';
ALTER TYPE "LeaveLedgerChangeType" ADD VALUE 'COMP_OFF_USE';
ALTER TYPE "LeaveLedgerChangeType" ADD VALUE 'COMP_OFF_EXPIRY';

-- CreateTable
CREATE TABLE "leave_encashment_policies" (
    "id" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "leaveTypeId" TEXT NOT NULL,
    "minDays" DECIMAL(6,2) NOT NULL DEFAULT 1,
    "maxDaysPerYear" DECIMAL(6,2) NOT NULL DEFAULT 15,
    "allowEmployeeApply" BOOLEAN NOT NULL DEFAULT true,
    "encashOnExit" BOOLEAN NOT NULL DEFAULT true,
    "dailyRateDivisor" INTEGER NOT NULL DEFAULT 30,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_encashment_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_encashment_requests" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "daysRequested" DECIMAL(6,2) NOT NULL,
    "estimatedAmount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "approvalInstanceId" TEXT,
    "payrollAdjId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_encashment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comp_off_credits" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "hoursWorked" DECIMAL(5,2) NOT NULL,
    "daysCredited" DECIMAL(4,2) NOT NULL,
    "daysUsed" DECIMAL(4,2) NOT NULL DEFAULT 0,
    "expiresAt" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "approvedById" TEXT,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comp_off_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_sandwich_rules" (
    "id" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "leaveTypeId" TEXT NOT NULL,
    "countWeekends" BOOLEAN NOT NULL DEFAULT false,
    "countHolidays" BOOLEAN NOT NULL DEFAULT false,
    "requireBothSidesOff" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_sandwich_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gratuity_rule_versions" (
    "id" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "minServiceYears" DECIMAL(5,2) NOT NULL DEFAULT 5,
    "employerMinHeadcount" INTEGER NOT NULL DEFAULT 15,
    "halfMonthDivisor" DECIMAL(4,2) NOT NULL DEFAULT 2,
    "respectContinuityFlag" BOOLEAN NOT NULL DEFAULT true,
    "legalBasis" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gratuity_rule_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leave_encashment_policies_legalEntityId_leaveTypeId_key" ON "leave_encashment_policies"("legalEntityId", "leaveTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_encashment_requests_requestNumber_key" ON "leave_encashment_requests"("requestNumber");

-- CreateIndex
CREATE INDEX "leave_encashment_requests_employeeId_year_idx" ON "leave_encashment_requests"("employeeId", "year");

-- CreateIndex
CREATE INDEX "comp_off_credits_employeeId_status_idx" ON "comp_off_credits"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "leave_sandwich_rules_legalEntityId_leaveTypeId_key" ON "leave_sandwich_rules"("legalEntityId", "leaveTypeId");
