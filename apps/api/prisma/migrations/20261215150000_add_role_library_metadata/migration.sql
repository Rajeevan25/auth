-- AlterTable
ALTER TABLE "roles"
ADD COLUMN IF NOT EXISTS "isCore" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "isPreset" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "isProtected" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'CUSTOM',
ADD COLUMN IF NOT EXISTS "defaultRoute" TEXT;

-- Backfill existing 10 seeded system roles without altering isActive or custom edits
UPDATE "roles" SET "isCore" = true, "isPreset" = true, "isProtected" = true, "category" = 'CORE', "defaultRoute" = COALESCE("defaultRoute", '/super-admin/dashboard') WHERE "code" = 'SUPER_ADMIN';
UPDATE "roles" SET "isCore" = true, "isPreset" = true, "isProtected" = true, "category" = 'CORE', "defaultRoute" = COALESCE("defaultRoute", '/admin/dashboard') WHERE "code" = 'ADMIN';
UPDATE "roles" SET "isCore" = true, "isPreset" = true, "isProtected" = false, "category" = 'CORE', "defaultRoute" = COALESCE("defaultRoute", '/employee/dashboard') WHERE "code" = 'EMPLOYEE';

UPDATE "roles" SET "isPreset" = true, "category" = 'HR', "defaultRoute" = COALESCE("defaultRoute", '/hr/dashboard') WHERE "code" = 'HR_MANAGER';
UPDATE "roles" SET "isPreset" = true, "category" = 'HR', "defaultRoute" = COALESCE("defaultRoute", '/users') WHERE "code" = 'HR_EXECUTIVE';
UPDATE "roles" SET "isPreset" = true, "category" = 'HR', "defaultRoute" = COALESCE("defaultRoute", '/recruitment') WHERE "code" = 'RECRUITER';

UPDATE "roles" SET "isPreset" = true, "category" = 'FINANCE', "defaultRoute" = COALESCE("defaultRoute", '/finance/dashboard') WHERE "code" = 'FINANCE_MANAGER';
UPDATE "roles" SET "isPreset" = true, "category" = 'FINANCE', "defaultRoute" = COALESCE("defaultRoute", '/finance/payroll') WHERE "code" = 'FINANCE_EXECUTIVE';

UPDATE "roles" SET "isPreset" = true, "category" = 'OPERATIONS', "defaultRoute" = COALESCE("defaultRoute", '/manager/team') WHERE "code" = 'MANAGER';
UPDATE "roles" SET "isPreset" = true, "category" = 'OPERATIONS', "defaultRoute" = COALESCE("defaultRoute", '/team-lead/tasks') WHERE "code" = 'TEAM_LEAD';
