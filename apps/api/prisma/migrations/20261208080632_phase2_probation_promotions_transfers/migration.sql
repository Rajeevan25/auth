-- CreateEnum
CREATE TYPE "ProbationStatus" AS ENUM ('ACTIVE', 'EXTENDED', 'CONFIRMED', 'NOT_CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProbationReviewType" AS ENUM ('MILESTONE', 'FINAL');

-- CreateEnum
CREATE TYPE "ProbationReviewStatus" AS ENUM ('SCHEDULED', 'MANAGER_SUBMITTED', 'HR_REVIEWED', 'DECISION_PENDING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ProbationRecommendation" AS ENUM ('CONFIRM', 'EXTEND', 'NOT_CONFIRM', 'OTHER');

-- CreateTable
CREATE TABLE "probation_policies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "gradeId" TEXT,
    "employmentType" "EmploymentType",
    "employeeCategoryId" TEXT,
    "durationMonths" INTEGER NOT NULL DEFAULT 3,
    "reviewScheduleDays" INTEGER[] DEFAULT ARRAY[30, 60, 90]::INTEGER[],
    "maxExtensions" INTEGER NOT NULL DEFAULT 2,
    "maxExtensionMonths" INTEGER NOT NULL DEFAULT 3,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "probation_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "probation_records" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "policyId" TEXT,
    "startDate" DATE NOT NULL,
    "originalEndDate" DATE NOT NULL,
    "currentEndDate" DATE NOT NULL,
    "status" "ProbationStatus" NOT NULL DEFAULT 'ACTIVE',
    "extensionsCount" INTEGER NOT NULL DEFAULT 0,
    "finalDecision" "ProbationRecommendation",
    "decisionNotes" TEXT,
    "approvalInstanceId" TEXT,
    "decisionEventId" TEXT,
    "generatedDocumentId" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "probation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "probation_reviews" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "milestoneLabel" TEXT NOT NULL,
    "reviewType" "ProbationReviewType" NOT NULL DEFAULT 'MILESTONE',
    "dueDate" DATE NOT NULL,
    "status" "ProbationReviewStatus" NOT NULL DEFAULT 'SCHEDULED',
    "managerId" TEXT,
    "managerAssessment" JSONB,
    "performanceRating" INTEGER,
    "managerSubmittedAt" TIMESTAMP(3),
    "hrReviewerId" TEXT,
    "hrAssessment" JSONB,
    "hrReviewedAt" TIMESTAMP(3),
    "recommendation" "ProbationRecommendation",
    "extensionMonths" INTEGER,
    "performanceReviewId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "probation_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "probation_policies_legalEntityId_isActive_idx" ON "probation_policies"("legalEntityId", "isActive");

-- CreateIndex
CREATE INDEX "probation_records_employeeId_status_idx" ON "probation_records"("employeeId", "status");

-- CreateIndex
CREATE INDEX "probation_records_currentEndDate_status_idx" ON "probation_records"("currentEndDate", "status");

-- CreateIndex
CREATE INDEX "probation_reviews_recordId_dueDate_idx" ON "probation_reviews"("recordId", "dueDate");

-- CreateIndex
CREATE INDEX "probation_reviews_status_dueDate_idx" ON "probation_reviews"("status", "dueDate");

-- AddForeignKey
ALTER TABLE "probation_records" ADD CONSTRAINT "probation_records_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "probation_policies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "probation_reviews" ADD CONSTRAINT "probation_reviews_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "probation_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
