-- Add FAILED status to PayrollRunStatus
ALTER TYPE "PayrollRunStatus" ADD VALUE IF NOT EXISTS 'FAILED';

-- Add errorMessage to payroll_runs
ALTER TABLE "payroll_runs"
ADD COLUMN IF NOT EXISTS "errorMessage" TEXT;

-- Prevent duplicate payslips per employee per run
CREATE UNIQUE INDEX IF NOT EXISTS "payslips_payrollRunId_userId_key"
ON "payslips"("payrollRunId", "userId");

-- Enforce at most one ACTIVE salary structure per employee
CREATE UNIQUE INDEX IF NOT EXISTS "one_active_salary_structure_per_user"
ON "employee_salary_structures"("userId")
WHERE "status" = 'ACTIVE';

-- Idempotency key for settlement payments
ALTER TABLE "settlement_payments"
ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "settlement_payments_idempotencyKey_key"
ON "settlement_payments"("idempotencyKey");
