-- CreateEnum
CREATE TYPE "RosterStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'LOCKED');

-- CreateEnum
CREATE TYPE "BenefitCategory" AS ENUM ('MEDICAL_INSURANCE', 'LIFE_INSURANCE', 'ACCIDENT_INSURANCE', 'DEPENDANT_COVERAGE', 'WELLNESS', 'TRANSPORT', 'MEAL', 'COMMUNICATION', 'EDUCATION', 'FLEXIBLE', 'RETIREMENT', 'OTHER');

-- AlterTable
ALTER TABLE "shift_configs" ADD COLUMN     "allowanceAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "shiftType" TEXT NOT NULL DEFAULT 'FIXED';

-- CreateTable
CREATE TABLE "shift_patterns" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sequenceJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_patterns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rosters" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "departmentId" TEXT,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "status" "RosterStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rosters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roster_assignments" (
    "id" TEXT NOT NULL,
    "rosterId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "shiftConfigId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "isOnCall" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roster_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_swap_requests" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "targetEmployeeId" TEXT NOT NULL,
    "fromAssignmentId" TEXT NOT NULL,
    "toAssignmentId" TEXT,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "approvalInstanceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shift_swap_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_providers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "benefit_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "BenefitCategory" NOT NULL,
    "legalEntityId" TEXT,
    "providerId" TEXT,
    "employerContribution" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "employeeContribution" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "coverageLimit" DECIMAL(14,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "benefit_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_enrolment_windows" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "benefit_enrolment_windows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_enrolments" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "benefit_enrolments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_dependants" (
    "id" TEXT NOT NULL,
    "enrolmentId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "dateOfBirth" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "benefit_dependants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benefit_claims" (
    "id" TEXT NOT NULL,
    "claimNumber" TEXT NOT NULL,
    "enrolmentId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "claimDate" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "medicalDetails" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "benefit_claims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shift_patterns_code_key" ON "shift_patterns"("code");

-- CreateIndex
CREATE INDEX "rosters_periodStart_periodEnd_idx" ON "rosters"("periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "roster_assignments_rosterId_workDate_idx" ON "roster_assignments"("rosterId", "workDate");

-- CreateIndex
CREATE UNIQUE INDEX "roster_assignments_employeeId_workDate_shiftConfigId_key" ON "roster_assignments"("employeeId", "workDate", "shiftConfigId");

-- CreateIndex
CREATE UNIQUE INDEX "benefit_providers_name_key" ON "benefit_providers"("name");

-- CreateIndex
CREATE UNIQUE INDEX "benefit_plans_code_key" ON "benefit_plans"("code");

-- CreateIndex
CREATE INDEX "benefit_enrolments_employeeId_status_idx" ON "benefit_enrolments"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "benefit_claims_claimNumber_key" ON "benefit_claims"("claimNumber");

-- CreateIndex
CREATE INDEX "benefit_claims_employeeId_status_idx" ON "benefit_claims"("employeeId", "status");

-- AddForeignKey
ALTER TABLE "roster_assignments" ADD CONSTRAINT "roster_assignments_rosterId_fkey" FOREIGN KEY ("rosterId") REFERENCES "rosters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benefit_plans" ADD CONSTRAINT "benefit_plans_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "benefit_providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benefit_enrolments" ADD CONSTRAINT "benefit_enrolments_planId_fkey" FOREIGN KEY ("planId") REFERENCES "benefit_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benefit_dependants" ADD CONSTRAINT "benefit_dependants_enrolmentId_fkey" FOREIGN KEY ("enrolmentId") REFERENCES "benefit_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benefit_claims" ADD CONSTRAINT "benefit_claims_enrolmentId_fkey" FOREIGN KEY ("enrolmentId") REFERENCES "benefit_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
