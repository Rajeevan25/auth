-- CreateEnum
CREATE TYPE "AssignmentType" AS ENUM ('PRIMARY', 'TEMPORARY', 'SECONDMENT');

-- CreateEnum
CREATE TYPE "LifecycleEventType" AS ENUM ('HIRE', 'REHIRE', 'CONFIRMATION', 'PROBATION_EXTENSION', 'PROMOTION', 'DEMOTION', 'GRADE_CHANGE', 'DESIGNATION_CHANGE', 'SALARY_REVISION', 'DEPARTMENT_TRANSFER', 'BRANCH_TRANSFER', 'TEAM_TRANSFER', 'MANAGER_CHANGE', 'ENTITY_TRANSFER', 'EMPLOYMENT_TYPE_CHANGE', 'CATEGORY_CHANGE', 'TEMPORARY_ASSIGNMENT_START', 'TEMPORARY_ASSIGNMENT_END', 'SECONDMENT_START', 'SECONDMENT_END', 'STATUS_CHANGE', 'SEPARATION', 'CORRECTION');

-- CreateEnum
CREATE TYPE "LifecycleEventStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED', 'APPLIED', 'REJECTED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "ServiceContinuityMode" AS ENUM ('CONTINUOUS', 'NEW_SERVICE');

-- CreateEnum
CREATE TYPE "EntitySettlementMode" AS ENUM ('NONE', 'SETTLE_IN_SOURCE_ENTITY');

-- AlterTable
ALTER TABLE "branch_locations" ADD COLUMN     "legalEntityId" TEXT;

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "legalEntityId" TEXT;

-- AlterTable
ALTER TABLE "payroll_runs" ADD COLUMN     "legalEntityId" TEXT;

-- AlterTable
ALTER TABLE "salary_grades" ADD COLUMN     "legalEntityId" TEXT,
ADD COLUMN     "rank" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "employeeCategoryId" TEXT,
ADD COLUMN     "gradeId" TEXT,
ADD COLUMN     "legalEntityId" TEXT;

-- CreateTable
CREATE TABLE "legal_entities" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "tradingName" TEXT,
    "registrationNo" TEXT,
    "taxId" TEXT,
    "epfEmployerNo" TEXT,
    "etfEmployerNo" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Sri Lanka',
    "baseCurrency" TEXT NOT NULL DEFAULT 'LKR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "address" TEXT,
    "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_categories" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_records" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "departmentId" TEXT,
    "designationId" TEXT,
    "gradeId" TEXT,
    "managerId" TEXT,
    "branchId" TEXT,
    "costCenterId" TEXT,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "employeeCategoryId" TEXT,
    "employmentStatus" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assignmentType" "AssignmentType" NOT NULL DEFAULT 'PRIMARY',
    "contractEndDate" DATE,
    "workScheduleId" TEXT,
    "shiftConfigId" TEXT,
    "validFrom" DATE NOT NULL,
    "validTo" DATE,
    "sourceEventId" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(3),
    "supersededById" TEXT,

    CONSTRAINT "employment_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lifecycle_events" (
    "id" TEXT NOT NULL,
    "eventNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "eventType" "LifecycleEventType" NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "endDate" DATE,
    "status" "LifecycleEventStatus" NOT NULL DEFAULT 'DRAFT',
    "previousJson" JSONB,
    "proposedJson" JSONB NOT NULL,
    "reason" TEXT,
    "justification" TEXT,
    "attachmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approvalInstanceId" TEXT,
    "salaryStructureId" TEXT,
    "generatedDocumentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "serviceContinuity" "ServiceContinuityMode",
    "settlementMode" "EntitySettlementMode",
    "appliedAt" TIMESTAMP(3),
    "appliedById" TEXT,
    "failureReason" TEXT,
    "source" TEXT NOT NULL DEFAULT 'UI',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lifecycle_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "legal_entities_code_key" ON "legal_entities"("code");

-- CreateIndex
CREATE UNIQUE INDEX "employee_categories_code_key" ON "employee_categories"("code");

-- CreateIndex
CREATE INDEX "employment_records_employeeId_assignmentType_validFrom_idx" ON "employment_records"("employeeId", "assignmentType", "validFrom");

-- CreateIndex
CREATE INDEX "employment_records_legalEntityId_validFrom_idx" ON "employment_records"("legalEntityId", "validFrom");

-- CreateIndex
CREATE UNIQUE INDEX "lifecycle_events_eventNumber_key" ON "lifecycle_events"("eventNumber");

-- CreateIndex
CREATE INDEX "lifecycle_events_employeeId_effectiveDate_idx" ON "lifecycle_events"("employeeId", "effectiveDate");

-- CreateIndex
CREATE INDEX "lifecycle_events_status_effectiveDate_idx" ON "lifecycle_events"("status", "effectiveDate");

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "salary_grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branch_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_employeeCategoryId_fkey" FOREIGN KEY ("employeeCategoryId") REFERENCES "employee_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_grades" ADD CONSTRAINT "salary_grades_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_locations" ADD CONSTRAINT "branch_locations_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_categories" ADD CONSTRAINT "employee_categories_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_records" ADD CONSTRAINT "employment_records_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_records" ADD CONSTRAINT "employment_records_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_events" ADD CONSTRAINT "lifecycle_events_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifecycle_events" ADD CONSTRAINT "lifecycle_events_legalEntityId_fkey" FOREIGN KEY ("legalEntityId") REFERENCES "legal_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Guarantee no overlapping non-superseded PRIMARY employment records per employee
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "employment_records"
  ADD CONSTRAINT "employment_records_no_overlap_primary"
  EXCLUDE USING gist (
    "employeeId" WITH =,
    daterange("validFrom", COALESCE("validTo", 'infinity'::date), '[)') WITH &&
  )
  WHERE ("assignmentType" = 'PRIMARY' AND "supersededAt" IS NULL);
