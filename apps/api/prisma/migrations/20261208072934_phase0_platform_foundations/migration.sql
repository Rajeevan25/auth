-- CreateEnum
CREATE TYPE "PermissionScope" AS ENUM ('OWN', 'TEAM', 'DEPARTMENT', 'ENTITY', 'ALL');

-- CreateEnum
CREATE TYPE "ApprovalInstanceStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'WITHDRAWN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ApprovalTaskStatus" AS ENUM ('WAITING', 'PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'SKIPPED', 'DELEGATED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ScheduledActionStatus" AS ENUM ('PENDING', 'RUNNING', 'DONE', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DocumentSensitivity" AS ENUM ('NORMAL', 'CONFIDENTIAL', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "MalwareScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "GeneratedDocumentStatus" AS ENUM ('DRAFT', 'ISSUED', 'VOID');

-- CreateEnum
CREATE TYPE "SignatureOrderMode" AS ENUM ('SEQUENTIAL', 'PARALLEL');

-- CreateEnum
CREATE TYPE "SignatureRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'DECLINED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SignatureSignatoryStatus" AS ENUM ('WAITING', 'PENDING', 'SIGNED', 'DECLINED', 'EXPIRED');

-- AlterTable
ALTER TABLE "approval_levels" ADD COLUMN     "allowDelegation" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "approverPermissionKey" TEXT,
ADD COLUMN     "conditionJson" JSONB,
ADD COLUMN     "escalationTarget" TEXT,
ADD COLUMN     "escalationType" TEXT,
ADD COLUMN     "isOptional" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "requireComment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "slaHours" INTEGER;

-- AlterTable
ALTER TABLE "approval_workflows" ADD COLUMN     "conditionsJson" JSONB,
ADD COLUMN     "legalEntityId" TEXT,
ADD COLUMN     "priority" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "processKey" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "role_permissions" ADD COLUMN     "scope" "PermissionScope" NOT NULL DEFAULT 'ALL';

-- CreateTable
CREATE TABLE "user_entity_access" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "legalEntityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_entity_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_instances" (
    "id" TEXT NOT NULL,
    "processKey" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "requesterId" TEXT NOT NULL,
    "status" "ApprovalInstanceStatus" NOT NULL DEFAULT 'PENDING',
    "currentLevel" INTEGER NOT NULL DEFAULT 1,
    "workflowId" TEXT,
    "workflowSnapshotJson" JSONB NOT NULL,
    "contextJson" JSONB,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_tasks" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "levelOrder" INTEGER NOT NULL,
    "assigneeId" TEXT,
    "delegatedFromId" TEXT,
    "status" "ApprovalTaskStatus" NOT NULL DEFAULT 'WAITING',
    "dueAt" TIMESTAMP(3),
    "remindedAt" TIMESTAMP(3),
    "escalatedAt" TIMESTAMP(3),
    "actedAt" TIMESTAMP(3),
    "actedById" TEXT,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_actions" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "taskId" TEXT,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "comment" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_actions" (
    "id" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "status" "ScheduledActionStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "subjectType" TEXT,
    "subjectId" TEXT,
    "idempotencyKey" TEXT,
    "executedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "linkUrl" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "readAt" TIMESTAMP(3),
    "emailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyTemplate" TEXT NOT NULL,
    "channels" TEXT[] DEFAULT ARRAY['IN_APP']::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_objects" (
    "id" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "driver" TEXT NOT NULL DEFAULT 'LOCAL_ENCRYPTED',
    "originalName" TEXT NOT NULL,
    "detectedMime" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "wrappedKey" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "authTag" TEXT NOT NULL,
    "isLegacyPlaintext" BOOLEAN NOT NULL DEFAULT false,
    "scanStatus" "MalwareScanStatus" NOT NULL DEFAULT 'PENDING',
    "sensitivity" "DocumentSensitivity" NOT NULL DEFAULT 'NORMAL',
    "retentionUntil" TIMESTAMP(3),
    "createdById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_objects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_access_logs" (
    "id" TEXT NOT NULL,
    "objectId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "purpose" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_access_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letter_templates" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "legalEntityId" TEXT,
    "requiresExternalProvider" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "letter_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letter_template_versions" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "bodyHtml" TEXT NOT NULL,
    "variablesSchemaJson" JSONB,
    "publishedAt" TIMESTAMP(3),
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "letter_template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generated_documents" (
    "id" TEXT NOT NULL,
    "documentNumber" TEXT NOT NULL,
    "templateVersionId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "subjectType" TEXT,
    "subjectId" TEXT,
    "dataSnapshotJson" JSONB NOT NULL,
    "renderedHtml" TEXT NOT NULL,
    "pdfObjectId" TEXT,
    "sha256" TEXT NOT NULL,
    "status" "GeneratedDocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "issuedById" TEXT,
    "issuedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generated_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_texts" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "bodyText" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_texts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signature_requests" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'INTERNAL_CLICK_TO_ACCEPT',
    "providerRef" TEXT,
    "orderMode" "SignatureOrderMode" NOT NULL DEFAULT 'SEQUENTIAL',
    "requireStepUpOtp" BOOLEAN NOT NULL DEFAULT false,
    "consentTextId" TEXT NOT NULL,
    "status" "SignatureRequestStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "certificateObjectId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "signature_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signature_signatories" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "userId" TEXT,
    "externalEmail" TEXT,
    "externalName" TEXT,
    "roleLabel" TEXT NOT NULL,
    "signOrder" INTEGER NOT NULL DEFAULT 1,
    "status" "SignatureSignatoryStatus" NOT NULL DEFAULT 'WAITING',
    "signedAt" TIMESTAMP(3),
    "declinedReason" TEXT,
    "otpCodeHash" TEXT,
    "otpExpiresAt" TIMESTAMP(3),
    "otpVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "signature_signatories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signature_evidences" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "signatoryId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorEmail" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "documentSha256" TEXT NOT NULL,
    "consentTextVersion" INTEGER,
    "metadataJson" JSONB,
    "prevHash" TEXT,
    "hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signature_evidences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_entity_access_userId_idx" ON "user_entity_access"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_entity_access_userId_legalEntityId_key" ON "user_entity_access"("userId", "legalEntityId");

-- CreateIndex
CREATE INDEX "approval_instances_subjectType_subjectId_idx" ON "approval_instances"("subjectType", "subjectId");

-- CreateIndex
CREATE INDEX "approval_instances_status_processKey_idx" ON "approval_instances"("status", "processKey");

-- CreateIndex
CREATE INDEX "approval_instances_requesterId_idx" ON "approval_instances"("requesterId");

-- CreateIndex
CREATE INDEX "approval_tasks_assigneeId_status_idx" ON "approval_tasks"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "approval_tasks_instanceId_levelOrder_idx" ON "approval_tasks"("instanceId", "levelOrder");

-- CreateIndex
CREATE INDEX "approval_actions_instanceId_createdAt_idx" ON "approval_actions"("instanceId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_actions_idempotencyKey_key" ON "scheduled_actions"("idempotencyKey");

-- CreateIndex
CREATE INDEX "scheduled_actions_status_runAt_idx" ON "scheduled_actions"("status", "runAt");

-- CreateIndex
CREATE INDEX "scheduled_actions_subjectType_subjectId_idx" ON "scheduled_actions"("subjectType", "subjectId");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_createdAt_idx" ON "notifications"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_key_key" ON "notification_templates"("key");

-- CreateIndex
CREATE UNIQUE INDEX "stored_objects_storageKey_key" ON "stored_objects"("storageKey");

-- CreateIndex
CREATE INDEX "stored_objects_createdById_idx" ON "stored_objects"("createdById");

-- CreateIndex
CREATE INDEX "stored_objects_scanStatus_idx" ON "stored_objects"("scanStatus");

-- CreateIndex
CREATE INDEX "stored_objects_deletedAt_idx" ON "stored_objects"("deletedAt");

-- CreateIndex
CREATE INDEX "file_access_logs_objectId_createdAt_idx" ON "file_access_logs"("objectId", "createdAt");

-- CreateIndex
CREATE INDEX "file_access_logs_actorId_createdAt_idx" ON "file_access_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "letter_templates_category_idx" ON "letter_templates"("category");

-- CreateIndex
CREATE UNIQUE INDEX "letter_templates_key_legalEntityId_key" ON "letter_templates"("key", "legalEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "letter_template_versions_templateId_version_key" ON "letter_template_versions"("templateId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "generated_documents_documentNumber_key" ON "generated_documents"("documentNumber");

-- CreateIndex
CREATE INDEX "generated_documents_employeeId_createdAt_idx" ON "generated_documents"("employeeId", "createdAt");

-- CreateIndex
CREATE INDEX "generated_documents_subjectType_subjectId_idx" ON "generated_documents"("subjectType", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "consent_texts_key_version_key" ON "consent_texts"("key", "version");

-- CreateIndex
CREATE INDEX "signature_requests_documentId_idx" ON "signature_requests"("documentId");

-- CreateIndex
CREATE INDEX "signature_requests_status_idx" ON "signature_requests"("status");

-- CreateIndex
CREATE INDEX "signature_signatories_requestId_signOrder_idx" ON "signature_signatories"("requestId", "signOrder");

-- CreateIndex
CREATE INDEX "signature_signatories_userId_status_idx" ON "signature_signatories"("userId", "status");

-- CreateIndex
CREATE INDEX "signature_evidences_requestId_createdAt_idx" ON "signature_evidences"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "approval_workflows_processKey_isActive_priority_idx" ON "approval_workflows"("processKey", "isActive", "priority");

-- AddForeignKey
ALTER TABLE "approval_tasks" ADD CONSTRAINT "approval_tasks_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "approval_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_actions" ADD CONSTRAINT "approval_actions_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "approval_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_access_logs" ADD CONSTRAINT "file_access_logs_objectId_fkey" FOREIGN KEY ("objectId") REFERENCES "stored_objects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letter_template_versions" ADD CONSTRAINT "letter_template_versions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "letter_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "letter_template_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signature_requests" ADD CONSTRAINT "signature_requests_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "generated_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signature_signatories" ADD CONSTRAINT "signature_signatories_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "signature_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signature_evidences" ADD CONSTRAINT "signature_evidences_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "signature_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
