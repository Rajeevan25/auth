-- AlterTable: shift_configs policy fields for undo window, multi-session, and open-shift cap
ALTER TABLE "shift_configs"
  ADD COLUMN IF NOT EXISTS "clockOutUndoMinutes" INTEGER NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS "allowMultipleSessions" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "maxSessionGapMinutes" INTEGER NOT NULL DEFAULT 360,
  ADD COLUMN IF NOT EXISTS "maxOpenShiftHours" INTEGER;

-- Enable multi-session by default for SPLIT and FLEXIBLE shifts
UPDATE "shift_configs"
SET "allowMultipleSessions" = true
WHERE "shiftType" IN ('SPLIT', 'FLEXIBLE');

-- AlterTable: attendance_records audit / auto-close / HR approval fields
ALTER TABLE "attendance_records"
  ADD COLUMN IF NOT EXISTS "autoClosedReason" TEXT,
  ADD COLUMN IF NOT EXISTS "pendingHrApproval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "lastUndoAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "attendance_records_pendingHrApproval_workDate_idx"
  ON "attendance_records"("pendingHrApproval", "workDate");

-- Clean up historical orphaned open attendance records (from prior night-shift bug)
-- Keeps only the most recent open record per user; older unclosed rows are marked
-- MISSED_CLOCK_OUT and pendingHrApproval = true so HR can review them.
WITH ranked_open AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "clockInAt" DESC, "workDate" DESC, "id" DESC
    ) AS rn
  FROM "attendance_records"
  WHERE "clockInAt" IS NOT NULL AND "clockOutAt" IS NULL
)
UPDATE "attendance_records" ar
SET
  "clockOutAt" = LEAST(ar."clockInAt" + INTERVAL '8 hours', NOW()),
  "autoClosedReason" = 'MISSED_CLOCK_OUT',
  "pendingHrApproval" = true
FROM ranked_open ro
WHERE ar."id" = ro."id" AND ro.rn > 1;

-- CreateTable: attendance_sessions
CREATE TABLE IF NOT EXISTS "attendance_sessions" (
  "id" TEXT NOT NULL,
  "attendanceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "clockInAt" TIMESTAMP(3) NOT NULL,
  "clockOutAt" TIMESTAMP(3),
  "durationMinutes" INTEGER NOT NULL DEFAULT 0,
  "autoClosedReason" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_sessions_attendanceId_fkey"
    FOREIGN KEY ("attendanceId") REFERENCES "attendance_records"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "attendance_sessions_attendanceId_clockInAt_idx"
  ON "attendance_sessions"("attendanceId", "clockInAt");

CREATE INDEX IF NOT EXISTS "attendance_sessions_userId_clockOutAt_idx"
  ON "attendance_sessions"("userId", "clockOutAt");

-- Backfill one AttendanceSession per existing AttendanceRecord that has clockInAt
INSERT INTO "attendance_sessions" ("id", "attendanceId", "userId", "clockInAt", "clockOutAt", "durationMinutes", "autoClosedReason", "notes", "createdAt", "updatedAt")
SELECT
  md5(ar."id" || '-session-1'),
  ar."id",
  ar."userId",
  ar."clockInAt",
  ar."clockOutAt",
  CASE
    WHEN ar."clockOutAt" IS NOT NULL THEN GREATEST(0, ROUND(EXTRACT(EPOCH FROM (ar."clockOutAt" - ar."clockInAt")) / 60.0)::INTEGER)
    ELSE 0
  END,
  ar."autoClosedReason",
  ar."notes",
  ar."createdAt",
  ar."updatedAt"
FROM "attendance_records" ar
WHERE ar."clockInAt" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "attendance_sessions" s WHERE s."attendanceId" = ar."id"
  );

-- Partial unique index: at most ONE open session per user at the database level
CREATE UNIQUE INDEX IF NOT EXISTS "attendance_sessions_one_open_per_user"
  ON "attendance_sessions"("userId")
  WHERE "clockOutAt" IS NULL;
