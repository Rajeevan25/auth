-- AlterTable
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "color" TEXT,
ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

-- AlterTable
ALTER TABLE "user_invites" ADD COLUMN IF NOT EXISTS "customRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "user_role_assignments" ADD COLUMN IF NOT EXISTS "assignedById" TEXT,
ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "reason" TEXT,
ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_role_assignments_userId_expiresAt_idx" ON "user_role_assignments"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_role_assignments_roleId_idx" ON "user_role_assignments"("roleId");
