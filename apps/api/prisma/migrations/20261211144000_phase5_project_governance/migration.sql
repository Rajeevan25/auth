-- Phase 5: Project Governance (Risks, Issues, Baselines, Change Requests, Closure, Meetings)

ALTER TABLE "projects"
  ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'LKR',
  ADD COLUMN IF NOT EXISTS "projectType" TEXT NOT NULL DEFAULT 'INTERNAL',
  ADD COLUMN IF NOT EXISTS "objectives" TEXT,
  ADD COLUMN IF NOT EXISTS "successCriteria" TEXT,
  ADD COLUMN IF NOT EXISTS "visibility" TEXT NOT NULL DEFAULT 'DEPARTMENT',
  ADD COLUMN IF NOT EXISTS "methodology" TEXT NOT NULL DEFAULT 'KANBAN';

ALTER TABLE "project_tasks"
  ADD COLUMN IF NOT EXISTS "milestoneId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_tasks_milestoneId_fkey'
  ) THEN
    ALTER TABLE "project_tasks"
      ADD CONSTRAINT "project_tasks_milestoneId_fkey"
      FOREIGN KEY ("milestoneId") REFERENCES "project_milestones"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "project_tasks_milestoneId_idx" ON "project_tasks"("milestoneId");

ALTER TABLE "project_milestones"
  ADD COLUMN IF NOT EXISTS "plannedDate" DATE,
  ADD COLUMN IF NOT EXISTS "actualDate" DATE,
  ADD COLUMN IF NOT EXISTS "weight" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "evidence" TEXT;

CREATE TABLE IF NOT EXISTS "project_risks" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "riskCode" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "probability" INTEGER NOT NULL DEFAULT 3,
  "impact" INTEGER NOT NULL DEFAULT 3,
  "riskScore" INTEGER NOT NULL DEFAULT 9,
  "ownerId" TEXT,
  "mitigationPlan" TEXT,
  "dueDate" DATE,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_risks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_risks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_risks_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "project_risks_projectId_status_idx" ON "project_risks"("projectId", "status");

CREATE TABLE IF NOT EXISTS "project_issues" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "issueCode" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "severity" "WorkPriority" NOT NULL DEFAULT 'MEDIUM',
  "ownerId" TEXT,
  "relatedTaskId" TEXT,
  "reportedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolutionPlan" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_issues_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_issues_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_issues_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "project_issues_relatedTaskId_fkey" FOREIGN KEY ("relatedTaskId") REFERENCES "project_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "project_issues_projectId_status_idx" ON "project_issues"("projectId", "status");

CREATE TABLE IF NOT EXISTS "project_baselines" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "notes" TEXT,
  "snapshotJson" JSONB NOT NULL,
  "approvedById" TEXT NOT NULL,
  "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_baselines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_baselines_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_baselines_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "project_baselines_projectId_version_key" ON "project_baselines"("projectId", "version");

CREATE TABLE IF NOT EXISTS "project_change_requests" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "changeCode" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'SCOPE',
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "impactSummary" TEXT,
  "requestedById" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewerId" TEXT,
  "reviewComment" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_change_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_change_requests_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_change_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_change_requests_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "project_change_requests_projectId_status_idx" ON "project_change_requests"("projectId", "status");

CREATE TABLE IF NOT EXISTS "project_closure_records" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "deliverablesConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "criticalTasksApproved" BOOLEAN NOT NULL DEFAULT false,
  "issuesResolved" BOOLEAN NOT NULL DEFAULT false,
  "docsArchived" BOOLEAN NOT NULL DEFAULT false,
  "budgetReconciled" BOOLEAN NOT NULL DEFAULT false,
  "finalAcceptanceNote" TEXT,
  "lessonsLearned" TEXT,
  "confirmedById" TEXT,
  "confirmedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_closure_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_closure_records_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_closure_records_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "project_closure_records_projectId_key" ON "project_closure_records"("projectId");

CREATE TABLE IF NOT EXISTS "project_meetings" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "agenda" TEXT,
  "minutes" TEXT,
  "decisions" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_meetings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_meetings_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "project_meetings_projectId_scheduledAt_idx" ON "project_meetings"("projectId", "scheduledAt");

CREATE TABLE IF NOT EXISTS "project_meeting_action_items" (
  "id" TEXT NOT NULL,
  "meetingId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "ownerId" TEXT,
  "dueDate" DATE,
  "taskId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_meeting_action_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_meeting_action_items_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "project_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "project_meeting_action_items_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "project_meeting_action_items_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "project_meeting_action_items_meetingId_idx" ON "project_meeting_action_items"("meetingId");
