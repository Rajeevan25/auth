-- AlterTable
ALTER TABLE "designations"
ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'GENERAL',
ADD COLUMN IF NOT EXISTS "track" TEXT NOT NULL DEFAULT 'INDIVIDUAL_CONTRIBUTOR',
ADD COLUMN IF NOT EXISTS "departmentId" TEXT,
ADD COLUMN IF NOT EXISTS "isPreset" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "wfhEligible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "defaultRoleCode" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "designations_departmentId_idx" ON "designations"("departmentId");

-- AddForeignKey (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'designations_departmentId_fkey'
  ) THEN
    ALTER TABLE "designations"
    ADD CONSTRAINT "designations_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "departments"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill existing 4 seeded designations without altering isActive or custom edits
UPDATE "designations" SET "isPreset" = true, "category" = 'GENERAL', "track" = 'INDIVIDUAL_CONTRIBUTOR', "wfhEligible" = true WHERE "code" IN ('SENIOR', 'JUNIOR', 'ASSOCIATE');
UPDATE "designations" SET "isPreset" = true, "category" = 'GENERAL', "track" = 'INDIVIDUAL_CONTRIBUTOR', "wfhEligible" = false WHERE "code" = 'TRAINEE';
