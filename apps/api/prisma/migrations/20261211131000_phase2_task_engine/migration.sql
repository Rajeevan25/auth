-- Phase 2: Task Engine (status rename, TaskStatusHistory, TaskReview, Checklists)

-- 1. Rename TaskStatus enum values and add ON_HOLD
ALTER TYPE "TaskStatus" RENAME VALUE 'TO_DO' TO 'READY';
ALTER TYPE "TaskStatus" RENAME VALUE 'REWORK_REQUIRED' TO 'CHANGES_REQUESTED';
ALTER TYPE "TaskStatus" RENAME VALUE 'COMPLETED' TO 'APPROVED';
ALTER TYPE "TaskStatus" ADD VALUE IF NOT EXISTS 'ON_HOLD';

-- 2. Create TaskReviewDecision enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TaskReviewDecision') THEN
    CREATE TYPE "TaskReviewDecision" AS ENUM ('PENDING', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED');
  END IF;
END $$;

-- 3. Extend project_tasks
ALTER TABLE "project_tasks"
  ADD COLUMN IF NOT EXISTS "acceptanceCriteria" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "approvedById" TEXT,
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_tasks_approvedById_fkey'
  ) THEN
    ALTER TABLE "project_tasks"
      ADD CONSTRAINT "project_tasks_approvedById_fkey"
      FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Create task_status_history
CREATE TABLE IF NOT EXISTS "task_status_history" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "fromStatus" "TaskStatus",
  "toStatus" "TaskStatus" NOT NULL,
  "actorId" TEXT NOT NULL,
  "reason" TEXT,
  "isOverride" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_status_history_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_status_history_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_status_history_taskId_createdAt_idx" ON "task_status_history"("taskId", "createdAt");

-- 5. Create task_reviews
CREATE TABLE IF NOT EXISTS "task_reviews" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "roundNumber" INTEGER NOT NULL DEFAULT 1,
  "submittedById" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submissionNote" TEXT,
  "reviewerId" TEXT,
  "decision" "TaskReviewDecision" NOT NULL DEFAULT 'PENDING',
  "feedback" TEXT,
  "decidedById" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "task_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_reviews_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_reviews_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "task_reviews_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_reviews_taskId_roundNumber_idx" ON "task_reviews"("taskId", "roundNumber");
CREATE INDEX IF NOT EXISTS "task_reviews_reviewerId_decision_idx" ON "task_reviews"("reviewerId", "decision");

-- 6. Create task_checklists & task_checklist_items
CREATE TABLE IF NOT EXISTS "task_checklists" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "orderIndex" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "task_checklists_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_checklists_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_checklists_taskId_orderIndex_idx" ON "task_checklists"("taskId", "orderIndex");

CREATE TABLE IF NOT EXISTS "task_checklist_items" (
  "id" TEXT NOT NULL,
  "checklistId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "isCompleted" BOOLEAN NOT NULL DEFAULT false,
  "completedById" TEXT,
  "completedAt" TIMESTAMP(3),
  "orderIndex" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "task_checklist_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_checklist_items_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "task_checklists"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_checklist_items_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_checklist_items_checklistId_orderIndex_idx" ON "task_checklist_items"("checklistId", "orderIndex");
