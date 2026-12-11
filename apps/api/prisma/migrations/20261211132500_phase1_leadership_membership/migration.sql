-- Phase 1: Leadership & Membership Structure

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LeadershipScope') THEN
    CREATE TYPE "LeadershipScope" AS ENUM ('DEPARTMENT', 'PROJECT', 'TEAM');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LeadershipRole') THEN
    CREATE TYPE "LeadershipRole" AS ENUM (
      'DEPT_HEAD', 'DEPT_DEPUTY', 'DEPT_COORDINATOR', 'DEPT_ADMIN',
      'PROJECT_MANAGER', 'PROJECT_SPONSOR',
      'TEAM_LEADER', 'TEAM_SUB_LEADER'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "leadership_assignments" (
  "id" TEXT NOT NULL,
  "scope" "LeadershipScope" NOT NULL,
  "scopeId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "LeadershipRole" NOT NULL,
  "delegatedPerms" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "effectiveTo" TIMESTAMP(3),
  "assignedById" TEXT NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "leadership_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leadership_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "leadership_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "leadership_assignments_scope_scopeId_role_effectiveTo_idx"
  ON "leadership_assignments"("scope", "scopeId", "role", "effectiveTo");
CREATE INDEX IF NOT EXISTS "leadership_assignments_userId_effectiveTo_idx"
  ON "leadership_assignments"("userId", "effectiveTo");

CREATE TABLE IF NOT EXISTS "department_memberships" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "departmentId" TEXT NOT NULL,
  "isPrimary" BOOLEAN NOT NULL DEFAULT true,
  "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "effectiveTo" TIMESTAMP(3),
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "department_memberships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "department_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "department_memberships_userId_effectiveTo_idx"
  ON "department_memberships"("userId", "effectiveTo");
CREATE INDEX IF NOT EXISTS "department_memberships_departmentId_effectiveTo_idx"
  ON "department_memberships"("departmentId", "effectiveTo");

ALTER TABLE "project_members"
  ADD COLUMN IF NOT EXISTS "allocationPercent" INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS "startDate" DATE,
  ADD COLUMN IF NOT EXISTS "endDate" DATE,
  ADD COLUMN IF NOT EXISTS "sourceDepartmentId" TEXT,
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "project_teams"
  ADD COLUMN IF NOT EXISTS "subLeaderId" TEXT,
  ADD COLUMN IF NOT EXISTS "allowMemberSubtaskDelegation" BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_teams_subLeaderId_fkey'
  ) THEN
    ALTER TABLE "project_teams"
      ADD CONSTRAINT "project_teams_subLeaderId_fkey"
      FOREIGN KEY ("subLeaderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "project_teams_subLeaderId_idx" ON "project_teams"("subLeaderId");

ALTER TABLE "project_team_members"
  ADD COLUMN IF NOT EXISTS "isTemporary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "startDate" DATE,
  ADD COLUMN IF NOT EXISTS "endDate" DATE;
