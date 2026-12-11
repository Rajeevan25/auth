-- Phase 6: Planning & Insight (TaskTemplate, TaskTemplateItem, Sprint)

ALTER TABLE "project_tasks"
  ADD COLUMN IF NOT EXISTS "sprintId" TEXT,
  ADD COLUMN IF NOT EXISTS "storyPoints" INTEGER;

CREATE TABLE IF NOT EXISTS "task_templates" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "departmentId" TEXT,
  "projectId" TEXT,
  "defaultPriority" "WorkPriority" NOT NULL DEFAULT 'MEDIUM',
  "createdById" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "task_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_templates_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "task_templates_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "task_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_templates_projectId_idx" ON "task_templates"("projectId");
CREATE INDEX IF NOT EXISTS "task_templates_departmentId_idx" ON "task_templates"("departmentId");

CREATE TABLE IF NOT EXISTS "task_template_items" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "acceptanceCriteria" TEXT,
  "estimatedHours" DECIMAL(6,2),
  "orderIndex" INTEGER NOT NULL DEFAULT 0,
  "isSubtask" BOOLEAN NOT NULL DEFAULT false,
  "checklistItemsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_template_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_template_items_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "task_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "task_template_items_templateId_orderIndex_idx"
  ON "task_template_items"("templateId", "orderIndex");

CREATE TABLE IF NOT EXISTS "sprints" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "teamId" TEXT,
  "name" TEXT NOT NULL,
  "goal" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PLANNING',
  "startDate" DATE,
  "endDate" DATE,
  "velocityPoints" INTEGER,
  "retrospectiveNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sprints_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sprints_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sprints_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "sprints_projectId_status_idx" ON "sprints"("projectId", "status");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_tasks_sprintId_fkey'
  ) THEN
    ALTER TABLE "project_tasks"
      ADD CONSTRAINT "project_tasks_sprintId_fkey"
      FOREIGN KEY ("sprintId") REFERENCES "sprints"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "project_tasks_sprintId_idx" ON "project_tasks"("sprintId");
