-- CreateEnum
CREATE TYPE "OnboardingCaseStatus" AS ENUM ('PREBOARDING', 'READY_TO_JOIN', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OnboardingTaskPhase" AS ENUM ('PRE_BOARDING', 'DAY_1', 'WEEK_1', 'DAY_30', 'DAY_60', 'DAY_90');

-- CreateEnum
CREATE TYPE "OnboardingTaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'WAITING_REVIEW', 'COMPLETED', 'SKIPPED', 'OVERDUE');

-- CreateTable
CREATE TABLE "onboarding_templates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "departmentId" TEXT,
    "designationId" TEXT,
    "employmentType" "EmploymentType",
    "employeeCategoryId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_template_versions" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_template_tasks" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "phase" "OnboardingTaskPhase" NOT NULL DEFAULT 'PRE_BOARDING',
    "ownerRole" TEXT NOT NULL DEFAULT 'HR',
    "dueOffsetDays" INTEGER NOT NULL DEFAULT 0,
    "actionType" TEXT NOT NULL DEFAULT 'TASK',
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "requiresReviewer" BOOLEAN NOT NULL DEFAULT false,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "onboarding_template_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_cases" (
    "id" TEXT NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "handoverId" TEXT,
    "applicationId" TEXT,
    "employeeId" TEXT,
    "legalEntityId" TEXT NOT NULL,
    "templateVersionId" TEXT,
    "candidateName" TEXT NOT NULL,
    "candidateEmail" TEXT NOT NULL,
    "joiningDate" DATE NOT NULL,
    "status" "OnboardingCaseStatus" NOT NULL DEFAULT 'PREBOARDING',
    "buddyId" TEXT,
    "activatedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_tasks" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "phase" "OnboardingTaskPhase" NOT NULL DEFAULT 'PRE_BOARDING',
    "ownerRole" TEXT NOT NULL DEFAULT 'HR',
    "assigneeId" TEXT,
    "actionType" TEXT NOT NULL DEFAULT 'TASK',
    "dueDate" DATE NOT NULL,
    "status" "OnboardingTaskStatus" NOT NULL DEFAULT 'PENDING',
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "requiresReviewer" BOOLEAN NOT NULL DEFAULT false,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "evidenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "comments" TEXT,
    "completedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preboarding_access_tokens" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preboarding_access_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preboarding_profiles" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "country" TEXT,
    "dateOfBirth" DATE,
    "emergencyContactName" TEXT,
    "emergencyContactPhone" TEXT,
    "emergencyContactRelation" TEXT,
    "bankName" TEXT,
    "bankBranch" TEXT,
    "accountHolderName" TEXT,
    "accountNumberEncrypted" TEXT,
    "accountNumberMasked" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preboarding_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_acknowledgments" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "policyTitle" TEXT NOT NULL,
    "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,

    CONSTRAINT "policy_acknowledgments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_templates_code_key" ON "onboarding_templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_template_versions_templateId_version_key" ON "onboarding_template_versions"("templateId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_cases_caseNumber_key" ON "onboarding_cases"("caseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_cases_handoverId_key" ON "onboarding_cases"("handoverId");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_cases_applicationId_key" ON "onboarding_cases"("applicationId");

-- CreateIndex
CREATE INDEX "onboarding_cases_status_joiningDate_idx" ON "onboarding_cases"("status", "joiningDate");

-- CreateIndex
CREATE INDEX "onboarding_cases_employeeId_idx" ON "onboarding_cases"("employeeId");

-- CreateIndex
CREATE INDEX "onboarding_tasks_caseId_phase_idx" ON "onboarding_tasks"("caseId", "phase");

-- CreateIndex
CREATE INDEX "onboarding_tasks_assigneeId_status_idx" ON "onboarding_tasks"("assigneeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "preboarding_access_tokens_tokenHash_key" ON "preboarding_access_tokens"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "preboarding_profiles_caseId_key" ON "preboarding_profiles"("caseId");

-- AddForeignKey
ALTER TABLE "onboarding_template_versions" ADD CONSTRAINT "onboarding_template_versions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "onboarding_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_template_tasks" ADD CONSTRAINT "onboarding_template_tasks_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "onboarding_template_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_cases" ADD CONSTRAINT "onboarding_cases_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "onboarding_template_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_tasks" ADD CONSTRAINT "onboarding_tasks_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "onboarding_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preboarding_access_tokens" ADD CONSTRAINT "preboarding_access_tokens_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "onboarding_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preboarding_profiles" ADD CONSTRAINT "preboarding_profiles_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "onboarding_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_acknowledgments" ADD CONSTRAINT "policy_acknowledgments_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "onboarding_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
