-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('ACTIVE', 'PROBATION', 'NOTICE_PERIOD', 'RESIGNED', 'TERMINATED', 'SABBATICAL');

-- CreateEnum
CREATE TYPE "AccrualType" AS ENUM ('UPFRONT', 'MONTHLY', 'QUARTERLY');

-- CreateEnum
CREATE TYPE "LeaveDurationType" AS ENUM ('FULL_DAY', 'HALF_DAY_FIRST', 'HALF_DAY_SECOND', 'HOURLY');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'RETURNED_FOR_CORRECTION', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LeaveWorkflowStage" AS ENUM ('REQUEST_SUBMITTED', 'MANAGER_REVIEW', 'DEPT_HEAD_REVIEW', 'HR_VERIFICATION', 'FINAL_DECISION');

-- CreateEnum
CREATE TYPE "LeaveApprovalStatus" AS ENUM ('WAITING', 'PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "LeaveLedgerChangeType" AS ENUM ('ALLOCATION', 'ACCRUAL', 'CARRY_FORWARD', 'HOLD', 'RELEASE', 'DEDUCT', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "NonWorkingDayClockInPolicy" AS ENUM ('BLOCK', 'REQUIRE_APPROVAL', 'ALLOW_AS_OVERTIME');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'HALF_DAY', 'ON_LEAVE', 'ABSENT', 'HOLIDAY', 'WEEKEND');

-- CreateEnum
CREATE TYPE "BreakType" AS ENUM ('LUNCH', 'SHORT', 'OTHER');

-- CreateEnum
CREATE TYPE "OvertimeStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AttendanceCorrectionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TimesheetPeriodType" AS ENUM ('WEEKLY', 'DAILY');

-- CreateEnum
CREATE TYPE "TimesheetStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RETURNED');

-- CreateEnum
CREATE TYPE "TimesheetApprovalAction" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'RETURNED', 'RESUBMITTED');

-- CreateEnum
CREATE TYPE "PayrollFrequency" AS ENUM ('MONTHLY', 'WEEKLY', 'BIWEEKLY');

-- CreateEnum
CREATE TYPE "PayrollPaymentMethod" AS ENUM ('BANK_TRANSFER', 'CASH', 'MANUAL_CHEQUE');

-- CreateEnum
CREATE TYPE "PayrollTaxStatus" AS ENUM ('RESIDENT_PRIMARY', 'RESIDENT_SECONDARY', 'NON_RESIDENT', 'EXEMPT');

-- CreateEnum
CREATE TYPE "SalaryComponentCategory" AS ENUM ('EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION');

-- CreateEnum
CREATE TYPE "SalaryComponentCalcType" AS ENUM ('FIXED', 'PERCENTAGE_OF_BASIC', 'PERCENTAGE_OF_GROSS', 'VARIABLE_INPUT');

-- CreateEnum
CREATE TYPE "SalaryStructureStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "SalaryStructureType" AS ENUM ('PROBATIONARY', 'PERMANENT', 'CONTRACT');

-- CreateEnum
CREATE TYPE "SalaryRevisionReason" AS ENUM ('NEW_HIRE', 'INCREMENT', 'PROMOTION', 'PROBATION_CONFIRMATION', 'CORRECTION');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'CALCULATING', 'UNDER_REVIEW', 'PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID', 'FINALIZED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PayrollApprovalAction" AS ENUM ('SUBMITTED_FOR_REVIEW', 'SUBMITTED_FOR_APPROVAL', 'RETURNED', 'APPROVED', 'REJECTED', 'PAYMENT_INITIATED', 'MARKED_PAID', 'FINALIZED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PayslipPaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED');

-- CreateEnum
CREATE TYPE "PayrollAdjustmentType" AS ENUM ('BONUS', 'SALARY_ADVANCE_RECOVERY', 'RETRO_LEAVE_ADJUSTMENT', 'OTHER_DEDUCTION', 'REIMBURSEMENT');

-- CreateEnum
CREATE TYPE "PayrollAdjustmentStatus" AS ENUM ('PENDING', 'APPLIED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "UnpaidLeaveBasis" AS ENUM ('CALENDAR_DAYS', 'WORKING_DAYS', 'FIXED_30_DAYS');

-- CreateEnum
CREATE TYPE "TaxTableType" AS ENUM ('PRIMARY_MONTHLY', 'SECONDARY', 'LUMP_SUM');

-- CreateEnum
CREATE TYPE "StatutoryRoundingMode" AS ENUM ('TWO_DECIMALS', 'NEAREST_RUPEE');

-- CreateEnum
CREATE TYPE "PaymentBatchStatus" AS ENUM ('DRAFT', 'EXPORTED', 'PROCESSING', 'COMPLETED', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "DepartmentObjectiveStatus" AS ENUM ('NOT_STARTED', 'ON_TRACK', 'AT_RISK', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DepartmentRequestType" AS ENUM ('PROJECT_APPROVAL', 'BUDGET_CHANGE', 'RESOURCE_ALLOCATION', 'CROSS_DEPT_SUPPORT', 'GENERAL');

-- CreateEnum
CREATE TYPE "DepartmentRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WorkPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'PLANNING', 'PENDING_APPROVAL', 'ACTIVE', 'IN_PROGRESS', 'ON_HOLD', 'TESTING_REVIEW', 'COMPLETED', 'ARCHIVED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELAYED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'DISBANDED');

-- CreateEnum
CREATE TYPE "RagStatus" AS ENUM ('GREEN', 'AMBER', 'RED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('BACKLOG', 'TO_DO', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'REWORK_REQUIRED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskParticipantRole" AS ENUM ('COLLABORATOR', 'WATCHER');

-- CreateEnum
CREATE TYPE "TaskDependencyType" AS ENUM ('BLOCKS', 'RELATES_TO', 'DUPLICATES');

-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "WorkflowScope" AS ENUM ('GLOBAL', 'DEPARTMENT', 'PROJECT');

-- CreateEnum
CREATE TYPE "PerformanceLevel" AS ENUM ('COMPANY', 'DEPARTMENT', 'PROJECT', 'TEAM', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "PerformanceCycleType" AS ENUM ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUALLY', 'PROBATION', 'PROJECT_BASED', 'AD_HOC');

-- CreateEnum
CREATE TYPE "PerformanceCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CALIBRATION', 'CLOSED');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('NOT_STARTED', 'ON_TRACK', 'AT_RISK', 'OFF_TRACK', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "KpiMeasurementType" AS ENUM ('NUMBER', 'PERCENTAGE', 'CURRENCY', 'DURATION', 'RATING', 'BOOLEAN', 'MILESTONE');

-- CreateEnum
CREATE TYPE "KpiDirection" AS ENUM ('HIGHER_IS_BETTER', 'LOWER_IS_BETTER', 'TARGET_EXACT');

-- CreateEnum
CREATE TYPE "KpiFrequency" AS ENUM ('WEEKLY', 'MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUALLY');

-- CreateEnum
CREATE TYPE "KpiStatus" AS ENUM ('ON_TRACK', 'AT_RISK', 'OFF_TRACK', 'COMPLETED');

-- CreateEnum
CREATE TYPE "KpiDataSource" AS ENUM ('MANUAL', 'TASK_MANAGEMENT', 'PROJECT_MILESTONES', 'PROJECT_BUDGET', 'TIMESHEET', 'ATTENDANCE', 'LEAVE', 'PAYROLL', 'FEEDBACK_360');

-- CreateEnum
CREATE TYPE "AssessmentDimension" AS ENUM ('GOALS_KPI', 'QUALITY', 'PRODUCTIVITY', 'COMPETENCIES', 'COLLABORATION', 'OWNERSHIP', 'DEVELOPMENT', 'VALUES_CONDUCT');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('NOT_STARTED', 'SELF_SUBMITTED', 'MANAGER_REVIEWED', 'CALIBRATED', 'ACKNOWLEDGED');

-- CreateEnum
CREATE TYPE "FeedbackRelationship" AS ENUM ('PEER', 'MANAGER', 'DIRECT_REPORT', 'CROSS_TEAM', 'STAKEHOLDER');

-- CreateEnum
CREATE TYPE "FeedbackRequestStatus" AS ENUM ('PENDING', 'SUBMITTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "CompetencyCategory" AS ENUM ('TECHNICAL', 'LEADERSHIP', 'BEHAVIORAL', 'DOMAIN');

-- CreateEnum
CREATE TYPE "DevelopmentActionStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PipStatus" AS ENUM ('ACTIVE', 'EXTENDED', 'COMPLETED_SUCCESS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PositionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'FROZEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "RequisitionHiringType" AS ENUM ('NEW_HEADCOUNT', 'REPLACEMENT', 'INTERNAL_TRANSFER', 'TEMPORARY', 'CONTRACT', 'URGENT');

-- CreateEnum
CREATE TYPE "RequisitionPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "RequisitionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'IN_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ApprovalStepRole" AS ENUM ('DEPARTMENT_HEAD', 'FINANCE_MANAGER', 'HR_MANAGER', 'SENIOR_MANAGEMENT');

-- CreateEnum
CREATE TYPE "ApprovalStepStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "VacancyStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "WorkArrangement" AS ENUM ('OFFICE', 'HYBRID', 'REMOTE');

-- CreateEnum
CREATE TYPE "PublicationChannel" AS ENUM ('CAREER_PORTAL', 'INTERNAL_BOARD', 'LINKEDIN', 'FACEBOOK', 'JOB_SITE', 'AGENCY', 'REFERRAL');

-- CreateEnum
CREATE TYPE "CandidateSource" AS ENUM ('CAREER_PORTAL', 'INTERNAL_BOARD', 'LINKEDIN', 'FACEBOOK', 'JOB_SITE', 'AGENCY', 'REFERRAL', 'DIRECT');

-- CreateEnum
CREATE TYPE "CandidateDocumentType" AS ENUM ('CV', 'COVER_LETTER', 'CERTIFICATE', 'PORTFOLIO', 'SIGNED_OFFER', 'OTHER');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW', 'SCREENING', 'SHORTLISTED', 'ASSESSMENT_PENDING', 'ASSESSMENT_COMPLETED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_IN_PROGRESS', 'INTERVIEW_PASSED', 'INTERVIEW_FAILED', 'FINAL_REVIEW', 'SELECTED', 'OFFER_PREPARATION', 'OFFER_SENT', 'OFFER_ACCEPTED', 'OFFER_DECLINED', 'HIRED', 'REJECTED', 'WITHDRAWN', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "CommunicationChannel" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP', 'IN_APP', 'PORTAL');

-- CreateEnum
CREATE TYPE "CommunicationStatus" AS ENUM ('QUEUED', 'SENT', 'FAILED', 'LOGGED');

-- CreateEnum
CREATE TYPE "InterviewFormat" AS ENUM ('ONLINE', 'IN_PERSON', 'PHONE', 'TECHNICAL_ASSESSMENT', 'GROUP', 'PANEL', 'PRACTICAL_TEST', 'ASSESSMENT_CENTRE');

-- CreateEnum
CREATE TYPE "InterviewPlatformType" AS ENUM ('MS_TEAMS', 'ZOOM', 'GOOGLE_MEET', 'WEBEX', 'CUSTOM_URL', 'PHYSICAL_LOCATION', 'TELEPHONE');

-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InterviewerRole" AS ENUM ('ORGANIZER', 'LEAD', 'PANEL', 'OBSERVER');

-- CreateEnum
CREATE TYPE "InterviewRecommendation" AS ENUM ('STRONG_HIRE', 'HIRE', 'HOLD', 'NO_HIRE', 'STRONG_NO_HIRE');

-- CreateEnum
CREATE TYPE "QuestionDifficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateEnum
CREATE TYPE "SelectionDecisionType" AS ENUM ('SELECTED', 'REJECTED', 'HOLD', 'ADDITIONAL_INTERVIEW', 'ALTERNATIVE_POSITION');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('DRAFT', 'HR_REVIEW', 'SALARY_APPROVAL', 'MGMT_APPROVAL', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "PreEmploymentCheckType" AS ENUM ('BACKGROUND', 'REFERENCE', 'EDUCATION', 'ID_RIGHT_TO_WORK', 'MEDICAL');

-- CreateEnum
CREATE TYPE "PreEmploymentCheckStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'CLEARED', 'FAILED', 'WAIVED');

-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('PREBOARDING', 'READY_TO_JOIN', 'JOINED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "RecruitmentExpenseCategory" AS ENUM ('JOB_BOARD', 'AGENCY_FEE', 'ASSESSMENT', 'BACKGROUND_CHECK', 'REFERRAL_BONUS', 'ADVERTISING', 'TRAVEL', 'OTHER');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');

-- CreateEnum
CREATE TYPE "StatutoryRuleType" AS ENUM ('EPF_EMPLOYEE', 'EPF_EMPLOYER', 'ETF_EMPLOYER', 'APIT', 'VAT', 'SSCL');

-- CreateEnum
CREATE TYPE "FiscalPeriodStatus" AS ENUM ('OPEN', 'SOFT_CLOSED', 'LOCKED');

-- CreateEnum
CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT', 'POSTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "BudgetPeriodType" AS ENUM ('ANNUAL', 'QUARTERLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "BudgetScopeType" AS ENUM ('COMPANY', 'DEPARTMENT', 'PROJECT', 'COST_CENTER', 'CATEGORY');

-- CreateEnum
CREATE TYPE "BudgetStatus" AS ENUM ('DRAFT', 'APPROVED', 'FROZEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ExpenseClaimStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'MANAGER_REVIEW', 'DEPT_APPROVAL', 'FINANCE_REVIEW', 'APPROVED', 'PAYMENT_PROCESSING', 'PAID', 'RETURNED_FOR_CORRECTION', 'REJECTED', 'CANCELLED', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ThreeWayMatchStatus" AS ENUM ('NOT_APPLICABLE', 'MATCHED', 'MISMATCH');

-- CreateEnum
CREATE TYPE "VendorInvoiceStatus" AS ENUM ('RECEIVED', 'VERIFIED', 'DEPT_APPROVED', 'FINANCE_APPROVED', 'PAYMENT_SCHEDULED', 'PAID');

-- CreateEnum
CREATE TYPE "RecurringFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'ANNUAL');

-- CreateEnum
CREATE TYPE "CustomerInvoiceStatus" AS ENUM ('DRAFT', 'APPROVED', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE');

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "branchLocation" TEXT,
ADD COLUMN     "budget" DECIMAL(14,2),
ADD COLUMN     "budgetCurrency" TEXT NOT NULL DEFAULT 'LKR',
ADD COLUMN     "costCenter" TEXT,
ADD COLUMN     "objectivesSummary" TEXT,
ADD COLUMN     "parentDepartmentId" TEXT;

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "confirmationDate" DATE,
ADD COLUMN     "employmentStatus" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "exitDate" DATE,
ADD COLUMN     "exitReason" TEXT,
ADD COLUMN     "probationEndDate" DATE;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "requiresAttendance" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "shiftConfigId" TEXT;

-- CreateTable
CREATE TABLE "leave_year_configs" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "carryForwardProcessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_year_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_schedules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "workingDays" INTEGER[],
    "hoursPerDay" DECIMAL(4,2) NOT NULL DEFAULT 8.0,
    "holidayClockInPolicy" "NonWorkingDayClockInPolicy" NOT NULL DEFAULT 'BLOCK',
    "weekendClockInPolicy" "NonWorkingDayClockInPolicy" NOT NULL DEFAULT 'BLOCK',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "year" INTEGER NOT NULL,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "allowHalfDay" BOOLEAN NOT NULL DEFAULT true,
    "allowHourly" BOOLEAN NOT NULL DEFAULT false,
    "countsWeekends" BOOLEAN NOT NULL DEFAULT false,
    "countsHolidays" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL DEFAULT '#3b82f6',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_policies" (
    "id" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "employmentType" "EmploymentType",
    "designationId" TEXT,
    "annualQuota" DECIMAL(6,2) NOT NULL,
    "accrualType" "AccrualType" NOT NULL DEFAULT 'UPFRONT',
    "accrualDayOfMonth" INTEGER NOT NULL DEFAULT 1,
    "prorateOnJoin" BOOLEAN NOT NULL DEFAULT true,
    "carryForwardAllowed" BOOLEAN NOT NULL DEFAULT false,
    "maxCarryForwardDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "carryForwardExpiryMonths" INTEGER,
    "minNoticeDays" INTEGER NOT NULL DEFAULT 0,
    "maxConsecutiveDays" INTEGER,
    "requiresDocAfterDays" INTEGER,
    "allowNegativeBalance" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_threshold_rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "leaveTypeId" TEXT,
    "departmentId" TEXT,
    "requireManagerApproval" BOOLEAN NOT NULL DEFAULT true,
    "requireDeptHeadAboveDays" DECIMAL(6,2),
    "requireHrVerification" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_threshold_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_balances" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "entitled" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "carriedForward" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "accrued" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "adjusted" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "used" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "pending" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "lastAccrualKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_balance_ledger" (
    "id" TEXT NOT NULL,
    "balanceId" TEXT NOT NULL,
    "requestId" TEXT,
    "changeType" "LeaveLedgerChangeType" NOT NULL,
    "daysDelta" DECIMAL(6,2) NOT NULL,
    "balanceAfter" DECIMAL(6,2) NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_balance_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "durationType" "LeaveDurationType" NOT NULL DEFAULT 'FULL_DAY',
    "startTime" TEXT,
    "endTime" TEXT,
    "totalDays" DECIMAL(6,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "contactDuringLeave" TEXT,
    "handoverEmployeeId" TEXT,
    "emergencyContact" TEXT,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "currentStage" "LeaveWorkflowStage" NOT NULL DEFAULT 'REQUEST_SUBMITTED',
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_approval_steps" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "stage" "LeaveWorkflowStage" NOT NULL,
    "sequence" INTEGER NOT NULL,
    "approverId" TEXT,
    "status" "LeaveApprovalStatus" NOT NULL DEFAULT 'WAITING',
    "comment" TEXT,
    "actedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_approval_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_request_revisions" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "changesJson" JSONB NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_request_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_configs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "graceMinutes" INTEGER NOT NULL DEFAULT 15,
    "standardBreakMinutes" INTEGER NOT NULL DEFAULT 60,
    "overtimeThresholdMinutes" INTEGER NOT NULL DEFAULT 480,
    "trackLateArrival" BOOLEAN NOT NULL DEFAULT true,
    "trackOvertime" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shift_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "clockInAt" TIMESTAMP(3),
    "clockOutAt" TIMESTAMP(3),
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "totalBreakMinutes" INTEGER NOT NULL DEFAULT 0,
    "totalWorkingMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "lateMinutes" INTEGER NOT NULL DEFAULT 0,
    "earlyDepartureMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeStatus" "OvertimeStatus" NOT NULL DEFAULT 'NONE',
    "approvedOvertimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_corrections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "attendanceId" TEXT,
    "workDate" DATE NOT NULL,
    "requestedClockInAt" TIMESTAMP(3),
    "requestedClockOutAt" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "status" "AttendanceCorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewerId" TEXT,
    "reviewComment" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_breaks" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "durationMinutes" INTEGER NOT NULL DEFAULT 0,
    "breakType" "BreakType" NOT NULL DEFAULT 'SHORT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_breaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "clientName" TEXT,
    "owningDepartmentId" TEXT,
    "projectManagerId" TEXT,
    "sponsorId" TEXT,
    "isBillableDefault" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startDate" DATE,
    "endDate" DATE,
    "targetDate" DATE,
    "actualCompletionDate" DATE,
    "priority" "WorkPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "budget" DECIMAL(14,2),
    "spentBudget" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_tasks" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "teamId" TEXT,
    "parentTaskId" TEXT,
    "taskCode" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "assigneeId" TEXT,
    "reporterId" TEXT,
    "reviewerId" TEXT,
    "priority" "WorkPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'BACKLOG',
    "startDate" DATE,
    "dueDate" DATE,
    "completedAt" TIMESTAMP(3),
    "estimatedHours" DECIMAL(6,2),
    "actualHours" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "blockedReason" TEXT,
    "cancellationReason" TEXT,
    "recurrenceRuleId" TEXT,
    "occurrenceIndex" INTEGER,
    "isBillable" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_members" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timesheets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodType" "TimesheetPeriodType" NOT NULL DEFAULT 'WEEKLY',
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "status" "TimesheetStatus" NOT NULL DEFAULT 'DRAFT',
    "totalMinutes" INTEGER NOT NULL DEFAULT 0,
    "billableMinutes" INTEGER NOT NULL DEFAULT 0,
    "nonBillableMinutes" INTEGER NOT NULL DEFAULT 0,
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "approverId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "returnReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timesheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "time_entries" (
    "id" TEXT NOT NULL,
    "timesheetId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "totalMinutes" INTEGER NOT NULL,
    "isBillable" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "time_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timesheet_approval_logs" (
    "id" TEXT NOT NULL,
    "timesheetId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "TimesheetApprovalAction" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timesheet_approval_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_payroll_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bankName" TEXT,
    "bankBranch" TEXT,
    "accountHolderName" TEXT,
    "accountNumberEncrypted" TEXT,
    "accountNumberMasked" TEXT,
    "routingOrSwiftCode" TEXT,
    "taxIdentificationNumber" TEXT,
    "statutoryNumber" TEXT,
    "taxStatus" "PayrollTaxStatus" NOT NULL DEFAULT 'RESIDENT_PRIMARY',
    "paymentMethod" "PayrollPaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "payFrequency" "PayrollFrequency" NOT NULL DEFAULT 'MONTHLY',
    "isProbationary" BOOLEAN NOT NULL DEFAULT false,
    "probationEndDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_payroll_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_grades" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "designationId" TEXT,
    "minSalary" DECIMAL(14,2) NOT NULL,
    "midSalary" DECIMAL(14,2) NOT NULL,
    "maxSalary" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_bands" (
    "id" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minAmount" DECIMAL(14,2) NOT NULL,
    "maxAmount" DECIMAL(14,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_bands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_components" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SalaryComponentCategory" NOT NULL,
    "calculationType" "SalaryComponentCalcType" NOT NULL DEFAULT 'FIXED',
    "defaultValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isEpfEtfLiable" BOOLEAN NOT NULL DEFAULT false,
    "isStatutory" BOOLEAN NOT NULL DEFAULT false,
    "isProratedOnLeave" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_salary_structures" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gradeId" TEXT,
    "bandId" TEXT,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "status" "SalaryStructureStatus" NOT NULL DEFAULT 'DRAFT',
    "structureType" "SalaryStructureType" NOT NULL DEFAULT 'PERMANENT',
    "basicSalary" DECIMAL(14,2) NOT NULL,
    "grossSalary" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "revisionReason" "SalaryRevisionReason" NOT NULL DEFAULT 'NEW_HIRE',
    "notes" TEXT,
    "createdById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_salary_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_salary_component_items" (
    "id" TEXT NOT NULL,
    "structureId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "percentage" DECIMAL(6,2),
    "isOverride" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "employee_salary_component_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_configs" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT 'DEFAULT',
    "defaultCurrency" TEXT NOT NULL DEFAULT 'LKR',
    "defaultFrequency" "PayrollFrequency" NOT NULL DEFAULT 'MONTHLY',
    "cutoffDayOfMonth" INTEGER NOT NULL DEFAULT 25,
    "payDayOfMonth" INTEGER NOT NULL DEFAULT 28,
    "unpaidLeaveBasis" "UnpaidLeaveBasis" NOT NULL DEFAULT 'WORKING_DAYS',
    "overtimeMultiplierWeekday" DECIMAL(4,2) NOT NULL DEFAULT 1.50,
    "overtimeMultiplierWeekend" DECIMAL(4,2) NOT NULL DEFAULT 2.00,
    "overtimeMultiplierHoliday" DECIMAL(4,2) NOT NULL DEFAULT 2.00,
    "employeeEpfRate" DECIMAL(5,2) NOT NULL DEFAULT 8.00,
    "employerEpfRate" DECIMAL(5,2) NOT NULL DEFAULT 12.00,
    "employerEtfRate" DECIMAL(5,2) NOT NULL DEFAULT 3.00,
    "statutoryRounding" "StatutoryRoundingMode" NOT NULL DEFAULT 'TWO_DECIMALS',
    "requireTwoStepApproval" BOOLEAN NOT NULL DEFAULT true,
    "enforceSegregationOfDuties" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_slab_sets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "taxTableType" "TaxTableType" NOT NULL DEFAULT 'PRIMARY_MONTHLY',
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tax_slab_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_slabs" (
    "id" TEXT NOT NULL,
    "slabSetId" TEXT NOT NULL,
    "minAmount" DECIMAL(14,2) NOT NULL,
    "maxAmount" DECIMAL(14,2),
    "ratePercent" DECIMAL(5,2) NOT NULL,
    "constantDeduction" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "tax_slabs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "id" TEXT NOT NULL,
    "runCode" TEXT NOT NULL,
    "frequency" "PayrollFrequency" NOT NULL DEFAULT 'MONTHLY',
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "leaveCutoffDate" DATE NOT NULL,
    "paymentDate" DATE NOT NULL,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
    "totalEmployees" INTEGER NOT NULL DEFAULT 0,
    "totalGross" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalNet" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalEmployerContributions" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "paidById" TEXT,
    "paidAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_approval_logs" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "PayrollApprovalAction" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_approval_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslips" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "payslipNumber" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parentPayslipId" TEXT,
    "isLatestVersion" BOOLEAN NOT NULL DEFAULT true,
    "reissueReason" TEXT,
    "employeeCode" TEXT,
    "employeeName" TEXT NOT NULL,
    "designationName" TEXT,
    "departmentName" TEXT,
    "branchName" TEXT,
    "employmentType" "EmploymentType",
    "joiningDate" DATE,
    "maskedBankAccount" TEXT,
    "workingDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "paidLeaveDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "unpaidLeaveDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "absentDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "approvedOvertimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "basicSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAllowances" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "overtimePay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "bonusPay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grossEarnings" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "employerContributions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" "PayslipPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payslips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslip_line_items" (
    "id" TEXT NOT NULL,
    "payslipId" TEXT NOT NULL,
    "componentId" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SalaryComponentCategory" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "payslip_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_adjustments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "type" "PayrollAdjustmentType" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isEpfEtfLiable" BOOLEAN NOT NULL DEFAULT false,
    "targetPeriodStart" DATE NOT NULL,
    "status" "PayrollAdjustmentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_payment_batches" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT NOT NULL,
    "batchCode" TEXT NOT NULL,
    "paymentMethod" "PayrollPaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "status" "PaymentBatchStatus" NOT NULL DEFAULT 'DRAFT',
    "totalAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "itemCount" INTEGER NOT NULL DEFAULT 0,
    "exportedAt" TIMESTAMP(3),
    "reconciledAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_payment_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_payment_items" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "payslipId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMethod" "PayrollPaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "bankReference" TEXT,
    "status" "PayslipPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "failureReason" TEXT,

    CONSTRAINT "payroll_payment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "department_objectives" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "DepartmentObjectiveStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "targetDate" DATE,
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "department_objectives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "department_requests" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "projectId" TEXT,
    "requestedById" TEXT NOT NULL,
    "type" "DepartmentRequestType" NOT NULL DEFAULT 'GENERAL',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "requestedAmount" DECIMAL(14,2),
    "status" "DepartmentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewerId" TEXT,
    "reviewComment" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "department_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_departments" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CONTRIBUTING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_milestones" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" DATE,
    "completedAt" TIMESTAMP(3),
    "status" "MilestoneStatus" NOT NULL DEFAULT 'PENDING',
    "ownerId" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_documents" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "category" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_audit_logs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" "ProjectStatus",
    "toStatus" "ProjectStatus",
    "reason" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_teams" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "headId" TEXT,
    "status" "TeamStatus" NOT NULL DEFAULT 'ACTIVE',
    "objectives" TEXT,
    "weeklyCapacityHours" DECIMAL(6,2) NOT NULL DEFAULT 40,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_team_members" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleInTeam" TEXT NOT NULL DEFAULT 'MEMBER',
    "allocationPercent" INTEGER NOT NULL DEFAULT 100,
    "weeklyCapacityHours" DECIMAL(5,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),

    CONSTRAINT "project_team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_progress_reports" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "submittedById" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "ragStatus" "RagStatus" NOT NULL DEFAULT 'GREEN',
    "summary" TEXT NOT NULL,
    "accomplishments" TEXT,
    "blockers" TEXT,
    "nextSteps" TEXT,
    "snapshotMetricsJson" JSONB,
    "acknowledgedById" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_progress_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_activity_logs" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detailsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_participants" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "TaskParticipantRole" NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_labels" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_labels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_labels" (
    "taskId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,

    CONSTRAINT "task_labels_pkey" PRIMARY KEY ("taskId","labelId")
);

-- CreateTable
CREATE TABLE "task_attachments" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_dependencies" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "dependsOnTaskId" TEXT NOT NULL,
    "type" "TaskDependencyType" NOT NULL DEFAULT 'BLOCKS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_dependencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_recurrence_rules" (
    "id" TEXT NOT NULL,
    "templateTaskId" TEXT NOT NULL,
    "frequency" "RecurrenceFrequency" NOT NULL,
    "interval" INTEGER NOT NULL DEFAULT 1,
    "daysOfWeek" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "dayOfMonth" INTEGER,
    "endDate" DATE,
    "maxOccurrences" INTEGER,
    "occurrencesCreated" INTEGER NOT NULL DEFAULT 0,
    "nextRunAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "task_recurrence_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_comments" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isReviewNote" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "task_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_audit_logs" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromValueJson" JSONB,
    "toValueJson" JSONB,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_transition_rules" (
    "id" TEXT NOT NULL,
    "scope" "WorkflowScope" NOT NULL DEFAULT 'GLOBAL',
    "scopeId" TEXT NOT NULL DEFAULT 'GLOBAL',
    "fromStatus" "TaskStatus" NOT NULL,
    "toStatus" "TaskStatus" NOT NULL,
    "allowedActors" TEXT[],
    "requiresComment" BOOLEAN NOT NULL DEFAULT false,
    "requiresReviewer" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_transition_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_cycles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "cycleType" "PerformanceCycleType" NOT NULL DEFAULT 'QUARTERLY',
    "status" "PerformanceCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "selfReviewDeadline" DATE,
    "managerReviewDeadline" DATE,
    "calibrationDeadline" DATE,
    "projectId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "performance_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_goals" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "level" "PerformanceLevel" NOT NULL,
    "status" "GoalStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "weight" DECIMAL(5,2) NOT NULL DEFAULT 100,
    "progressPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "targetDate" DATE,
    "cycleId" TEXT,
    "parentGoalId" TEXT,
    "ownerId" TEXT NOT NULL,
    "employeeId" TEXT,
    "teamId" TEXT,
    "projectId" TEXT,
    "departmentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "performance_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_definitions" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "measurementType" "KpiMeasurementType" NOT NULL DEFAULT 'PERCENTAGE',
    "direction" "KpiDirection" NOT NULL DEFAULT 'HIGHER_IS_BETTER',
    "unit" TEXT,
    "targetValue" DECIMAL(14,2) NOT NULL,
    "actualValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "weight" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "frequency" "KpiFrequency" NOT NULL DEFAULT 'MONTHLY',
    "dataSource" "KpiDataSource" NOT NULL DEFAULT 'MANUAL',
    "periodLabel" TEXT,
    "status" "KpiStatus" NOT NULL DEFAULT 'ON_TRACK',
    "ownerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kpi_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_entries" (
    "id" TEXT NOT NULL,
    "kpiId" TEXT NOT NULL,
    "value" DECIMAL(14,2) NOT NULL,
    "note" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById" TEXT,
    "isAutoSynced" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "kpi_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_role_templates" (
    "id" TEXT NOT NULL,
    "designationId" TEXT,
    "roleName" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "measurementType" "KpiMeasurementType" NOT NULL DEFAULT 'PERCENTAGE',
    "direction" "KpiDirection" NOT NULL DEFAULT 'HIGHER_IS_BETTER',
    "unit" TEXT,
    "defaultTarget" DECIMAL(14,2) NOT NULL,
    "defaultWeight" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "frequency" "KpiFrequency" NOT NULL DEFAULT 'MONTHLY',
    "dataSource" "KpiDataSource" NOT NULL DEFAULT 'MANUAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kpi_role_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_reviews" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "revieweeId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "selfOverallScore" DECIMAL(4,2),
    "managerOverallScore" DECIMAL(4,2),
    "calibratedScore" DECIMAL(4,2),
    "selfSummary" TEXT,
    "managerSummary" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "performance_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_dimension_scores" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "dimension" "AssessmentDimension" NOT NULL,
    "weight" DECIMAL(5,2) NOT NULL DEFAULT 12.5,
    "selfScore" DECIMAL(3,2),
    "selfComment" TEXT,
    "managerScore" DECIMAL(3,2),
    "managerComment" TEXT,
    "finalScore" DECIMAL(3,2),

    CONSTRAINT "performance_dimension_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_requests" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT,
    "subjectUserId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "relationship" "FeedbackRelationship" NOT NULL DEFAULT 'PEER',
    "status" "FeedbackRequestStatus" NOT NULL DEFAULT 'PENDING',
    "isAnonymous" BOOLEAN NOT NULL DEFAULT true,
    "prompt" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feedback_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_responses" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "overallRating" DECIMAL(3,2) NOT NULL,
    "strengths" TEXT NOT NULL,
    "improvements" TEXT,
    "comments" TEXT,
    "dimensionRatingsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_recognitions" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "givenById" TEXT NOT NULL,
    "badge" TEXT NOT NULL DEFAULT 'STAR_PERFORMER',
    "category" TEXT NOT NULL DEFAULT 'EXCELLENCE',
    "message" TEXT NOT NULL,
    "goalId" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performance_recognitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competencies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" "CompetencyCategory" NOT NULL DEFAULT 'TECHNICAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_competency_targets" (
    "id" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "designationId" TEXT NOT NULL,
    "targetLevel" INTEGER NOT NULL DEFAULT 3,

    CONSTRAINT "role_competency_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_competency_scores" (
    "id" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentLevel" INTEGER NOT NULL DEFAULT 1,
    "assessedById" TEXT,
    "notes" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_competency_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "development_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "careerGoal" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "development_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "development_actions" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "actionType" TEXT NOT NULL DEFAULT 'TRAINING',
    "dueDate" DATE,
    "status" "DevelopmentActionStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "development_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_improvement_plans" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "cycleId" TEXT,
    "title" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "goalsSummary" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "PipStatus" NOT NULL DEFAULT 'ACTIVE',
    "outcomeNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "performance_improvement_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pip_check_ins" (
    "id" TEXT NOT NULL,
    "pipId" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "progressStatus" TEXT NOT NULL DEFAULT 'ON_TRACK',
    "recordedById" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pip_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_positions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "designationId" TEXT,
    "jobGrade" TEXT,
    "reportingManagerId" TEXT,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "workLocation" TEXT,
    "approvedHeadcount" INTEGER NOT NULL DEFAULT 1,
    "filledHeadcount" INTEGER NOT NULL DEFAULT 0,
    "reservedHeadcount" INTEGER NOT NULL DEFAULT 0,
    "salaryGradeId" TEXT,
    "minSalary" DECIMAL(14,2),
    "maxSalary" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "requiredQualifications" TEXT,
    "requiredSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "minExperienceYears" INTEGER NOT NULL DEFAULT 0,
    "maxExperienceYears" INTEGER,
    "status" "PositionStatus" NOT NULL DEFAULT 'ACTIVE',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_hiring_requisitions" (
    "id" TEXT NOT NULL,
    "requisitionNumber" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "openings" INTEGER NOT NULL DEFAULT 1,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "hiringType" "RequisitionHiringType" NOT NULL DEFAULT 'NEW_HEADCOUNT',
    "priority" "RequisitionPriority" NOT NULL DEFAULT 'MEDIUM',
    "reason" TEXT NOT NULL,
    "targetJoiningDate" DATE,
    "budgetMin" DECIMAL(14,2),
    "budgetMax" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "status" "RequisitionStatus" NOT NULL DEFAULT 'DRAFT',
    "currentStepOrder" INTEGER,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "revisionNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_hiring_requisitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_requisition_approval_steps" (
    "id" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "stepRole" "ApprovalStepRole" NOT NULL,
    "approverId" TEXT,
    "delegatedToId" TEXT,
    "status" "ApprovalStepStatus" NOT NULL DEFAULT 'PENDING',
    "decisionNotes" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_requisition_approval_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_requisition_revisions" (
    "id" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "changedById" TEXT NOT NULL,
    "changeSummary" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_requisition_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_job_vacancies" (
    "id" TEXT NOT NULL,
    "vacancyCode" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "requisitionId" TEXT,
    "positionId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "openings" INTEGER NOT NULL DEFAULT 1,
    "workArrangement" "WorkArrangement" NOT NULL DEFAULT 'OFFICE',
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "location" TEXT,
    "minExperienceYears" INTEGER NOT NULL DEFAULT 0,
    "maxExperienceYears" INTEGER,
    "salaryMin" DECIMAL(14,2),
    "salaryMax" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "isSalaryConfidential" BOOLEAN NOT NULL DEFAULT false,
    "applicationDeadline" DATE,
    "hiringManagerId" TEXT,
    "recruiterId" TEXT,
    "pipelineTemplateId" TEXT,
    "status" "VacancyStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "jdOverview" TEXT,
    "jdAboutCompany" TEXT,
    "jdResponsibilities" TEXT,
    "jdRequiredQualifications" TEXT,
    "jdTechnicalSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "jdSoftSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "jdExperienceText" TEXT,
    "jdPreferredQualifications" TEXT,
    "jdSalaryAndBenefits" TEXT,
    "jdWorkLocation" TEXT,
    "jdApplicationInstructions" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_job_vacancies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_vacancy_channels" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "channel" "PublicationChannel" NOT NULL,
    "externalUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_vacancy_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_approval_configs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "steps" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_approval_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_audit_logs" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_candidates" (
    "id" TEXT NOT NULL,
    "candidateCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "normalizedEmail" TEXT NOT NULL,
    "phone" TEXT,
    "location" TEXT,
    "preferredChannel" "CommunicationChannel" NOT NULL DEFAULT 'EMAIL',
    "currentTitle" TEXT,
    "currentCompany" TEXT,
    "totalExperienceYears" DECIMAL(4,1),
    "expectedSalary" DECIMAL(14,2),
    "expectedCurrency" TEXT NOT NULL DEFAULT 'LKR',
    "currentSalary" DECIMAL(14,2),
    "noticePeriodDays" INTEGER,
    "preferredWorkArrangement" "WorkArrangement",
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "education" JSONB,
    "source" "CandidateSource" NOT NULL DEFAULT 'CAREER_PORTAL',
    "referralEmployeeId" TEXT,
    "assignedRecruiterId" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "overallStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
    "consentGivenAt" TIMESTAMP(3),
    "consentExpiresAt" TIMESTAMP(3),
    "anonymizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_candidate_access_tokens" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'PORTAL_ACCESS',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_candidate_access_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_candidate_documents" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationId" TEXT,
    "type" "CandidateDocumentType" NOT NULL DEFAULT 'CV',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_candidate_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_pipeline_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_pipeline_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_pipeline_stages" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stageOrder" INTEGER NOT NULL,
    "mappedStatus" "ApplicationStatus" NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "isTerminal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "recruitment_pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_applications" (
    "id" TEXT NOT NULL,
    "applicationCode" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "source" "CandidateSource" NOT NULL DEFAULT 'CAREER_PORTAL',
    "agencyName" TEXT,
    "referralEmployeeId" TEXT,
    "assignedRecruiterId" TEXT,
    "currentStageId" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'NEW',
    "score" DECIMAL(5,2),
    "screeningChecklist" JSONB,
    "recruiterNotes" TEXT,
    "rejectionReason" TEXT,
    "withdrawalReason" TEXT,
    "consentGiven" BOOLEAN NOT NULL DEFAULT true,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_application_stage_history" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "fromStageId" TEXT,
    "toStageId" TEXT,
    "fromStatus" "ApplicationStatus",
    "toStatus" "ApplicationStatus" NOT NULL,
    "changedById" TEXT,
    "note" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_application_stage_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_communication_templates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL DEFAULT 'EMAIL',
    "subject" TEXT NOT NULL,
    "bodyTemplate" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_communication_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_communication_logs" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT,
    "applicationId" TEXT,
    "templateId" TEXT,
    "channel" "CommunicationChannel" NOT NULL DEFAULT 'EMAIL',
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "CommunicationStatus" NOT NULL DEFAULT 'SENT',
    "sentById" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_communication_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interviewer_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "externalName" TEXT,
    "externalEmail" TEXT,
    "departmentName" TEXT,
    "designationTitle" TEXT,
    "expertise" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skillCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weeklyCapacity" INTEGER NOT NULL DEFAULT 5,
    "isExternal" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_interviewer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interview_platform_configs" (
    "id" TEXT NOT NULL,
    "platformType" "InterviewPlatformType" NOT NULL,
    "displayName" TEXT NOT NULL,
    "connectedAccount" TEXT,
    "isConnected" BOOLEAN NOT NULL DEFAULT true,
    "defaultDurationMinutes" INTEGER NOT NULL DEFAULT 60,
    "autoCreateMeetings" BOOLEAN NOT NULL DEFAULT false,
    "instructionsTemplate" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_interview_platform_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_evaluation_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "interviewType" TEXT NOT NULL,
    "description" TEXT,
    "passingScore" DECIMAL(4,2) NOT NULL DEFAULT 3.0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_evaluation_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_evaluation_criteria" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "weightPercent" INTEGER NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "recruitment_evaluation_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interview_rounds" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "interviewType" TEXT NOT NULL,
    "objective" TEXT,
    "format" "InterviewFormat" NOT NULL DEFAULT 'ONLINE',
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "evaluationTemplateId" TEXT,
    "passingScore" DECIMAL(4,2),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "result" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_interview_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interviews" (
    "id" TEXT NOT NULL,
    "interviewCode" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "roundId" TEXT,
    "scheduledStartUtc" TIMESTAMP(3) NOT NULL,
    "scheduledEndUtc" TIMESTAMP(3) NOT NULL,
    "candidateTimeZone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "format" "InterviewFormat" NOT NULL DEFAULT 'ONLINE',
    "platformType" "InterviewPlatformType" NOT NULL DEFAULT 'MS_TEAMS',
    "meetingLink" TEXT,
    "location" TEXT,
    "organizerId" TEXT NOT NULL,
    "status" "InterviewStatus" NOT NULL DEFAULT 'SCHEDULED',
    "instructions" TEXT,
    "feedbackDeadlineUtc" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interview_assignments" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "interviewerId" TEXT NOT NULL,
    "role" "InterviewerRole" NOT NULL DEFAULT 'PANEL',
    "externalTokenHash" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "attended" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_interview_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_interview_evaluations" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "ratings" JSONB NOT NULL,
    "weightedScore" DECIMAL(5,2) NOT NULL,
    "strengths" TEXT,
    "improvements" TEXT,
    "evidence" TEXT,
    "recommendation" "InterviewRecommendation" NOT NULL,
    "comments" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_interview_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_question_bank" (
    "id" TEXT NOT NULL,
    "questionCode" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'INTERMEDIATE',
    "expectedAnswer" TEXT,
    "evaluationCriteria" TEXT,
    "suggestedMinutes" INTEGER NOT NULL DEFAULT 5,
    "departmentId" TEXT,
    "designationId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_question_bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_selection_decisions" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "decision" "SelectionDecisionType" NOT NULL,
    "decidedById" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "alternativePositionId" TEXT,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_selection_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_offers" (
    "id" TEXT NOT NULL,
    "offerNumber" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "designationId" TEXT,
    "departmentId" TEXT NOT NULL,
    "reportingManagerId" TEXT,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "workLocation" TEXT,
    "proposedJoiningDate" DATE NOT NULL,
    "basicSalary" DECIMAL(14,2) NOT NULL,
    "allowances" JSONB,
    "grossSalary" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "probationMonths" INTEGER NOT NULL DEFAULT 3,
    "workingHours" TEXT,
    "leaveQuota" INTEGER NOT NULL DEFAULT 18,
    "expiresAt" TIMESTAMP(3),
    "status" "OfferStatus" NOT NULL DEFAULT 'DRAFT',
    "letterHtml" TEXT,
    "letterPdfStorageKey" TEXT,
    "letterSha256" TEXT,
    "signedPdfStorageKey" TEXT,
    "sentAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "acceptedIp" TEXT,
    "acceptedUserAgent" TEXT,
    "declinedAt" TIMESTAMP(3),
    "declineReason" TEXT,
    "revisionNumber" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_offer_negotiation_logs" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "proposedBasicSalary" DECIMAL(14,2),
    "proposedJoiningDate" DATE,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_offer_negotiation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_pre_employment_checks" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "checkType" "PreEmploymentCheckType" NOT NULL,
    "status" "PreEmploymentCheckStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" TEXT,
    "notes" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_pre_employment_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_onboarding_handovers" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PREBOARDING',
    "confirmedJoiningDate" DATE,
    "workEmail" TEXT,
    "createdUserId" TEXT,
    "completedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_onboarding_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_expenses" (
    "id" TEXT NOT NULL,
    "expenseCode" TEXT NOT NULL,
    "vacancyId" TEXT,
    "departmentId" TEXT,
    "applicationId" TEXT,
    "category" "RecruitmentExpenseCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "incurredAt" DATE NOT NULL,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_retention_configs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rejectedRetentionDays" INTEGER NOT NULL DEFAULT 365,
    "withdrawnRetentionDays" INTEGER NOT NULL DEFAULT 180,
    "autoAnonymizeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_retention_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_settings" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT 'DEFAULT',
    "countryCode" TEXT NOT NULL DEFAULT 'LK',
    "baseCurrency" TEXT NOT NULL DEFAULT 'LKR',
    "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 4,
    "statutoryRounding" "StatutoryRoundingMode" NOT NULL DEFAULT 'TWO_DECIMALS',
    "isCustomized" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "finance_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gl_accounts" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "accountType" "AccountType" NOT NULL,
    "subType" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "countryPackCode" TEXT NOT NULL DEFAULT 'LK',
    "isSystemDefault" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gl_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statutory_rules" (
    "id" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'LK',
    "ruleCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ruleType" "StatutoryRuleType" NOT NULL,
    "isPayrollMapped" BOOLEAN NOT NULL DEFAULT true,
    "ratePercent" DECIMAL(6,3),
    "taxSlabSetId" TEXT,
    "calculationBase" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "roundingMode" "StatutoryRoundingMode" NOT NULL DEFAULT 'TWO_DECIMALS',
    "debitAccountId" TEXT,
    "creditAccountId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "isCustomized" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "lockedAt" TIMESTAMP(3),
    "defaultSnapshotJson" JSONB,
    "disclaimerNote" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statutory_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statutory_rule_audit_logs" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "changedById" TEXT,
    "action" TEXT NOT NULL,
    "previousValuesJson" JSONB,
    "newValuesJson" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statutory_rule_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fiscal_periods" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "FiscalPeriodStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fiscal_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_centers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "projectId" TEXT,
    "branchLocation" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cost_centers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" TEXT NOT NULL,
    "entryNumber" TEXT NOT NULL,
    "fiscalPeriodId" TEXT NOT NULL,
    "entryDate" DATE NOT NULL,
    "sourceModule" TEXT NOT NULL,
    "sourceId" TEXT,
    "description" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "status" "JournalEntryStatus" NOT NULL DEFAULT 'POSTED',
    "postedById" TEXT,
    "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_lines" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "costCenterId" TEXT,
    "departmentId" TEXT,
    "projectId" TEXT,
    "debit" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "memo" TEXT,

    CONSTRAINT "journal_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "periodType" "BudgetPeriodType" NOT NULL DEFAULT 'ANNUAL',
    "scopeType" "BudgetScopeType" NOT NULL DEFAULT 'DEPARTMENT',
    "departmentId" TEXT,
    "projectId" TEXT,
    "costCenterId" TEXT,
    "expenseCategory" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "approvedAmount" DECIMAL(16,2) NOT NULL,
    "actualAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "committedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" "BudgetStatus" NOT NULL DEFAULT 'APPROVED',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_reservations" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_categories" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "glAccountCode" TEXT NOT NULL DEFAULT '6100',
    "requiresItApproval" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_matrix_rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "maxAmount" DECIMAL(14,2),
    "categoryId" TEXT,
    "departmentId" TEXT,
    "requiredStages" TEXT[] DEFAULT ARRAY['MANAGER_REVIEW', 'FINANCE_REVIEW']::TEXT[],
    "priority" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_matrix_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_claims" (
    "id" TEXT NOT NULL,
    "claimNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT,
    "costCenterId" TEXT,
    "projectId" TEXT,
    "tripReference" TEXT,
    "purpose" TEXT NOT NULL,
    "justification" TEXT,
    "expensePeriodStart" DATE NOT NULL,
    "expensePeriodEnd" DATE NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "exchangeRate" DECIMAL(12,6) NOT NULL DEFAULT 1,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "baseAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "ExpenseClaimStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "paidById" TEXT,
    "paymentReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_claim_items" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "transactionDate" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "merchant" TEXT,
    "paymentMethod" TEXT NOT NULL DEFAULT 'PERSONAL_CASH',
    "receiptUrl" TEXT,
    "receiptHash" TEXT,
    "costCenterId" TEXT,
    "projectId" TEXT,
    "policyCompliant" BOOLEAN NOT NULL DEFAULT true,
    "policyNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_claim_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_approval_logs" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" "ExpenseClaimStatus" NOT NULL,
    "toStatus" "ExpenseClaimStatus" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_approval_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendors" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "contactPerson" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "taxId" TEXT,
    "bankDetailsEncrypted" TEXT,
    "paymentTermsDays" INTEGER NOT NULL DEFAULT 30,
    "category" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "departmentId" TEXT,
    "costCenterId" TEXT,
    "projectId" TEXT,
    "description" TEXT NOT NULL,
    "totalAmount" DECIMAL(16,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_received_notes" (
    "id" TEXT NOT NULL,
    "grnNumber" TEXT NOT NULL,
    "poId" TEXT NOT NULL,
    "receivedDate" DATE NOT NULL,
    "receivedAmount" DECIMAL(16,2) NOT NULL,
    "receivedById" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goods_received_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendor_invoices" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "poId" TEXT,
    "grnId" TEXT,
    "description" TEXT NOT NULL,
    "invoiceDate" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "paymentDate" DATE,
    "subtotalAmount" DECIMAL(16,2) NOT NULL,
    "taxAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(16,2) NOT NULL,
    "paidAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "departmentId" TEXT,
    "costCenterId" TEXT,
    "projectId" TEXT,
    "expenseAccountCode" TEXT NOT NULL DEFAULT '6100',
    "threeWayMatchStatus" "ThreeWayMatchStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "status" "VendorInvoiceStatus" NOT NULL DEFAULT 'RECEIVED',
    "attachmentUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendor_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_expenses" (
    "id" TEXT NOT NULL,
    "expenseCode" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "vendorId" TEXT,
    "description" TEXT NOT NULL,
    "invoiceNumber" TEXT,
    "invoiceDate" DATE NOT NULL,
    "dueDate" DATE,
    "paymentDate" DATE,
    "amount" DECIMAL(16,2) NOT NULL,
    "taxAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "departmentId" TEXT,
    "branchLocation" TEXT,
    "costCenterId" TEXT,
    "projectId" TEXT,
    "paymentMethod" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "recurringExpenseId" TEXT,
    "approvalStatus" TEXT NOT NULL DEFAULT 'APPROVED',
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_expenses" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vendorId" TEXT,
    "category" TEXT NOT NULL,
    "departmentId" TEXT,
    "costCenterId" TEXT,
    "frequency" "RecurringFrequency" NOT NULL DEFAULT 'MONTHLY',
    "expectedAmount" DECIMAL(16,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "startDate" DATE NOT NULL,
    "nextRenewalDate" DATE NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'COMPANY_CARD',
    "ownerName" TEXT,
    "unusedLicenseCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corporate_cards" (
    "id" TEXT NOT NULL,
    "cardholderId" TEXT NOT NULL,
    "cardholderName" TEXT NOT NULL,
    "maskedLast4" TEXT NOT NULL,
    "spendingLimit" DECIMAL(16,2) NOT NULL,
    "approvedCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corporate_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corporate_card_transactions" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "merchant" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "transactionDate" DATE NOT NULL,
    "receiptUrl" TEXT,
    "reconciled" BOOLEAN NOT NULL DEFAULT false,
    "suspiciousFlag" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corporate_card_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_advances" (
    "id" TEXT NOT NULL,
    "advanceNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "employeeName" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "requestedAmount" DECIMAL(16,2) NOT NULL,
    "issuedAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "settledAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_advances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "petty_cash_accounts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "custodianName" TEXT NOT NULL,
    "openingBalance" DECIMAL(16,2) NOT NULL,
    "currentBalance" DECIMAL(16,2) NOT NULL,
    "floatLimit" DECIMAL(16,2) NOT NULL,
    "lastReconciledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "petty_cash_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "petty_cash_vouchers" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "description" TEXT NOT NULL,
    "receiptUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "petty_cash_vouchers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_accounts" (
    "id" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumberMasked" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "currentBalance" DECIMAL(16,2) NOT NULL,
    "glAccountCode" TEXT NOT NULL DEFAULT '1100',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_transactions" (
    "id" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "txDate" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "reconciled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "taxId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_invoices" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "revenueType" TEXT NOT NULL DEFAULT 'SERVICE',
    "issueDate" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "subtotalAmount" DECIMAL(16,2) NOT NULL,
    "taxAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(16,2) NOT NULL,
    "paidAmount" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "status" "CustomerInvoiceStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_profiles" (
    "id" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "registrationNo" TEXT,
    "taxId" TEXT,
    "industry" TEXT,
    "website" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "logoUrl" TEXT,
    "address" TEXT,
    "city" TEXT,
    "country" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "dateFormat" TEXT NOT NULL DEFAULT 'YYYY-MM-DD',
    "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_locations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "country" TEXT,
    "timezone" TEXT,
    "phone" TEXT,
    "isHeadquarters" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "level" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "user_role_assignments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_groups" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_group_members" (
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "user_group_members_pkey" PRIMARY KEY ("groupId","userId")
);

-- CreateTable
CREATE TABLE "user_invites" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "roleCode" "UserRole" NOT NULL DEFAULT 'EMPLOYEE',
    "departmentId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'COMPANY',
    "actorId" TEXT,
    "actorEmail" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "beforeJson" JSONB,
    "afterJson" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'COMPANY',
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "numbering_sequences" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "suffix" TEXT,
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "padding" INTEGER NOT NULL DEFAULT 4,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "numbering_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_field_definitions" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fieldType" TEXT NOT NULL DEFAULT 'TEXT',
    "optionsJson" JSONB,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "custom_field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ip_rules" (
    "id" TEXT NOT NULL,
    "cidrOrIp" TEXT NOT NULL,
    "ruleType" TEXT NOT NULL DEFAULT 'ALLOW',
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ip_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_events" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT,
    "eventType" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_workflows" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "approval_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_levels" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "levelOrder" INTEGER NOT NULL,
    "approverType" TEXT NOT NULL DEFAULT 'ROLE',
    "approverRoleCode" TEXT,
    "approverUserId" TEXT,
    "minAmount" DECIMAL(16,2),
    "maxAmount" DECIMAL(16,2),

    CONSTRAINT "approval_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_delegations" (
    "id" TEXT NOT NULL,
    "delegatorId" TEXT NOT NULL,
    "delegateId" TEXT NOT NULL,
    "module" TEXT NOT NULL DEFAULT 'ALL',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_delegations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_credentials" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "scopes" TEXT[],
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_endpoints" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "events" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_delivery_logs" (
    "id" TEXT NOT NULL,
    "webhookId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "statusCode" INTEGER,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "payloadJson" JSONB,
    "responseText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_delivery_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_jobs" (
    "id" TEXT NOT NULL,
    "jobType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "fileName" TEXT,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "summaryJson" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_logs" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'INFO',
    "source" TEXT NOT NULL DEFAULT 'API',
    "message" TEXT NOT NULL,
    "stackOrMetaJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "background_jobs" (
    "id" TEXT NOT NULL,
    "jobName" TEXT NOT NULL,
    "queueName" TEXT NOT NULL DEFAULT 'default',
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "payloadJson" JSONB,
    "lastError" TEXT,
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CONFIG',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdById" TEXT,
    "createdByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leave_year_configs_year_key" ON "leave_year_configs"("year");

-- CreateIndex
CREATE UNIQUE INDEX "work_schedules_name_key" ON "work_schedules"("name");

-- CreateIndex
CREATE INDEX "holidays_year_idx" ON "holidays"("year");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_date_name_key" ON "holidays"("date", "name");

-- CreateIndex
CREATE UNIQUE INDEX "leave_types_code_key" ON "leave_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "leave_types_name_key" ON "leave_types"("name");

-- CreateIndex
CREATE INDEX "leave_policies_leaveTypeId_idx" ON "leave_policies"("leaveTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_policies_leaveTypeId_employmentType_designationId_key" ON "leave_policies"("leaveTypeId", "employmentType", "designationId");

-- CreateIndex
CREATE INDEX "approval_threshold_rules_leaveTypeId_idx" ON "approval_threshold_rules"("leaveTypeId");

-- CreateIndex
CREATE INDEX "approval_threshold_rules_departmentId_idx" ON "approval_threshold_rules"("departmentId");

-- CreateIndex
CREATE INDEX "leave_balances_employeeId_year_idx" ON "leave_balances"("employeeId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "leave_balances_employeeId_leaveTypeId_year_key" ON "leave_balances"("employeeId", "leaveTypeId", "year");

-- CreateIndex
CREATE INDEX "leave_balance_ledger_balanceId_idx" ON "leave_balance_ledger"("balanceId");

-- CreateIndex
CREATE INDEX "leave_balance_ledger_requestId_idx" ON "leave_balance_ledger"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_requestNumber_key" ON "leave_requests"("requestNumber");

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_idempotencyKey_key" ON "leave_requests"("idempotencyKey");

-- CreateIndex
CREATE INDEX "leave_requests_employeeId_status_idx" ON "leave_requests"("employeeId", "status");

-- CreateIndex
CREATE INDEX "leave_requests_employeeId_startDate_endDate_idx" ON "leave_requests"("employeeId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "leave_requests_year_idx" ON "leave_requests"("year");

-- CreateIndex
CREATE INDEX "leave_approval_steps_approverId_status_idx" ON "leave_approval_steps"("approverId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "leave_approval_steps_requestId_stage_key" ON "leave_approval_steps"("requestId", "stage");

-- CreateIndex
CREATE INDEX "leave_request_revisions_requestId_idx" ON "leave_request_revisions"("requestId");

-- CreateIndex
CREATE INDEX "leave_notifications_userId_isRead_idx" ON "leave_notifications"("userId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "shift_configs_name_key" ON "shift_configs"("name");

-- CreateIndex
CREATE INDEX "attendance_records_userId_workDate_idx" ON "attendance_records"("userId", "workDate");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_userId_workDate_key" ON "attendance_records"("userId", "workDate");

-- CreateIndex
CREATE INDEX "attendance_corrections_userId_status_idx" ON "attendance_corrections"("userId", "status");

-- CreateIndex
CREATE INDEX "attendance_corrections_status_workDate_idx" ON "attendance_corrections"("status", "workDate");

-- CreateIndex
CREATE INDEX "attendance_breaks_attendanceId_idx" ON "attendance_breaks"("attendanceId");

-- CreateIndex
CREATE UNIQUE INDEX "projects_code_key" ON "projects"("code");

-- CreateIndex
CREATE INDEX "projects_owningDepartmentId_idx" ON "projects"("owningDepartmentId");

-- CreateIndex
CREATE INDEX "projects_projectManagerId_idx" ON "projects"("projectManagerId");

-- CreateIndex
CREATE INDEX "projects_sponsorId_idx" ON "projects"("sponsorId");

-- CreateIndex
CREATE INDEX "projects_status_idx" ON "projects"("status");

-- CreateIndex
CREATE INDEX "project_tasks_projectId_idx" ON "project_tasks"("projectId");

-- CreateIndex
CREATE INDEX "project_tasks_teamId_idx" ON "project_tasks"("teamId");

-- CreateIndex
CREATE INDEX "project_tasks_parentTaskId_idx" ON "project_tasks"("parentTaskId");

-- CreateIndex
CREATE INDEX "project_tasks_assigneeId_status_idx" ON "project_tasks"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "project_tasks_reviewerId_status_idx" ON "project_tasks"("reviewerId", "status");

-- CreateIndex
CREATE INDEX "project_tasks_dueDate_idx" ON "project_tasks"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "project_tasks_projectId_taskCode_key" ON "project_tasks"("projectId", "taskCode");

-- CreateIndex
CREATE UNIQUE INDEX "project_tasks_recurrenceRuleId_occurrenceIndex_key" ON "project_tasks"("recurrenceRuleId", "occurrenceIndex");

-- CreateIndex
CREATE INDEX "project_members_userId_idx" ON "project_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "project_members_projectId_userId_key" ON "project_members"("projectId", "userId");

-- CreateIndex
CREATE INDEX "timesheets_userId_status_idx" ON "timesheets"("userId", "status");

-- CreateIndex
CREATE INDEX "timesheets_approverId_status_idx" ON "timesheets"("approverId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "timesheets_userId_periodStart_periodEnd_key" ON "timesheets"("userId", "periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "time_entries_timesheetId_idx" ON "time_entries"("timesheetId");

-- CreateIndex
CREATE INDEX "time_entries_userId_workDate_idx" ON "time_entries"("userId", "workDate");

-- CreateIndex
CREATE INDEX "timesheet_approval_logs_timesheetId_idx" ON "timesheet_approval_logs"("timesheetId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_payroll_profiles_userId_key" ON "employee_payroll_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "salary_grades_code_key" ON "salary_grades"("code");

-- CreateIndex
CREATE UNIQUE INDEX "salary_grades_name_key" ON "salary_grades"("name");

-- CreateIndex
CREATE INDEX "salary_grades_designationId_idx" ON "salary_grades"("designationId");

-- CreateIndex
CREATE INDEX "salary_bands_gradeId_idx" ON "salary_bands"("gradeId");

-- CreateIndex
CREATE UNIQUE INDEX "salary_bands_gradeId_name_key" ON "salary_bands"("gradeId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "salary_components_code_key" ON "salary_components"("code");

-- CreateIndex
CREATE UNIQUE INDEX "salary_components_name_key" ON "salary_components"("name");

-- CreateIndex
CREATE INDEX "employee_salary_structures_userId_status_idx" ON "employee_salary_structures"("userId", "status");

-- CreateIndex
CREATE INDEX "employee_salary_structures_userId_effectiveFrom_idx" ON "employee_salary_structures"("userId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "employee_salary_component_items_structureId_idx" ON "employee_salary_component_items"("structureId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_salary_component_items_structureId_componentId_key" ON "employee_salary_component_items"("structureId", "componentId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_configs_code_key" ON "payroll_configs"("code");

-- CreateIndex
CREATE UNIQUE INDEX "tax_slab_sets_name_key" ON "tax_slab_sets"("name");

-- CreateIndex
CREATE INDEX "tax_slab_sets_taxTableType_isActive_idx" ON "tax_slab_sets"("taxTableType", "isActive");

-- CreateIndex
CREATE INDEX "tax_slabs_slabSetId_sortOrder_idx" ON "tax_slabs"("slabSetId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_runs_runCode_key" ON "payroll_runs"("runCode");

-- CreateIndex
CREATE INDEX "payroll_runs_status_idx" ON "payroll_runs"("status");

-- CreateIndex
CREATE INDEX "payroll_runs_periodStart_periodEnd_idx" ON "payroll_runs"("periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "payroll_approval_logs_payrollRunId_idx" ON "payroll_approval_logs"("payrollRunId");

-- CreateIndex
CREATE INDEX "payslips_payrollRunId_idx" ON "payslips"("payrollRunId");

-- CreateIndex
CREATE INDEX "payslips_userId_isLatestVersion_idx" ON "payslips"("userId", "isLatestVersion");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_payslipNumber_version_key" ON "payslips"("payslipNumber", "version");

-- CreateIndex
CREATE INDEX "payslip_line_items_payslipId_idx" ON "payslip_line_items"("payslipId");

-- CreateIndex
CREATE INDEX "payroll_adjustments_userId_status_idx" ON "payroll_adjustments"("userId", "status");

-- CreateIndex
CREATE INDEX "payroll_adjustments_payrollRunId_idx" ON "payroll_adjustments"("payrollRunId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_payment_batches_batchCode_key" ON "payroll_payment_batches"("batchCode");

-- CreateIndex
CREATE INDEX "payroll_payment_batches_payrollRunId_idx" ON "payroll_payment_batches"("payrollRunId");

-- CreateIndex
CREATE INDEX "payroll_payment_items_batchId_idx" ON "payroll_payment_items"("batchId");

-- CreateIndex
CREATE INDEX "payroll_payment_items_payslipId_idx" ON "payroll_payment_items"("payslipId");

-- CreateIndex
CREATE INDEX "department_objectives_departmentId_idx" ON "department_objectives"("departmentId");

-- CreateIndex
CREATE INDEX "department_objectives_ownerId_idx" ON "department_objectives"("ownerId");

-- CreateIndex
CREATE INDEX "department_requests_departmentId_status_idx" ON "department_requests"("departmentId", "status");

-- CreateIndex
CREATE INDEX "department_requests_projectId_idx" ON "department_requests"("projectId");

-- CreateIndex
CREATE INDEX "department_requests_requestedById_idx" ON "department_requests"("requestedById");

-- CreateIndex
CREATE INDEX "project_departments_departmentId_idx" ON "project_departments"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "project_departments_projectId_departmentId_key" ON "project_departments"("projectId", "departmentId");

-- CreateIndex
CREATE INDEX "project_milestones_projectId_idx" ON "project_milestones"("projectId");

-- CreateIndex
CREATE INDEX "project_documents_projectId_idx" ON "project_documents"("projectId");

-- CreateIndex
CREATE INDEX "project_audit_logs_projectId_createdAt_idx" ON "project_audit_logs"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "project_teams_projectId_idx" ON "project_teams"("projectId");

-- CreateIndex
CREATE INDEX "project_teams_headId_idx" ON "project_teams"("headId");

-- CreateIndex
CREATE UNIQUE INDEX "project_teams_projectId_code_key" ON "project_teams"("projectId", "code");

-- CreateIndex
CREATE INDEX "project_team_members_userId_isActive_idx" ON "project_team_members"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "project_team_members_teamId_userId_key" ON "project_team_members"("teamId", "userId");

-- CreateIndex
CREATE INDEX "team_progress_reports_teamId_createdAt_idx" ON "team_progress_reports"("teamId", "createdAt");

-- CreateIndex
CREATE INDEX "team_progress_reports_projectId_createdAt_idx" ON "team_progress_reports"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "team_activity_logs_teamId_createdAt_idx" ON "team_activity_logs"("teamId", "createdAt");

-- CreateIndex
CREATE INDEX "task_participants_userId_idx" ON "task_participants"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "task_participants_taskId_userId_role_key" ON "task_participants"("taskId", "userId", "role");

-- CreateIndex
CREATE INDEX "work_labels_projectId_idx" ON "work_labels"("projectId");

-- CreateIndex
CREATE INDEX "task_attachments_taskId_idx" ON "task_attachments"("taskId");

-- CreateIndex
CREATE INDEX "task_dependencies_dependsOnTaskId_idx" ON "task_dependencies"("dependsOnTaskId");

-- CreateIndex
CREATE UNIQUE INDEX "task_dependencies_taskId_dependsOnTaskId_key" ON "task_dependencies"("taskId", "dependsOnTaskId");

-- CreateIndex
CREATE UNIQUE INDEX "task_recurrence_rules_templateTaskId_key" ON "task_recurrence_rules"("templateTaskId");

-- CreateIndex
CREATE INDEX "task_comments_taskId_createdAt_idx" ON "task_comments"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "task_audit_logs_taskId_createdAt_idx" ON "task_audit_logs"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "workflow_transition_rules_scope_scopeId_fromStatus_idx" ON "workflow_transition_rules"("scope", "scopeId", "fromStatus");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_transition_rules_scope_scopeId_fromStatus_toStatus_key" ON "workflow_transition_rules"("scope", "scopeId", "fromStatus", "toStatus");

-- CreateIndex
CREATE INDEX "performance_cycles_status_idx" ON "performance_cycles"("status");

-- CreateIndex
CREATE INDEX "performance_cycles_cycleType_idx" ON "performance_cycles"("cycleType");

-- CreateIndex
CREATE INDEX "performance_cycles_projectId_idx" ON "performance_cycles"("projectId");

-- CreateIndex
CREATE INDEX "performance_goals_level_idx" ON "performance_goals"("level");

-- CreateIndex
CREATE INDEX "performance_goals_cycleId_idx" ON "performance_goals"("cycleId");

-- CreateIndex
CREATE INDEX "performance_goals_parentGoalId_idx" ON "performance_goals"("parentGoalId");

-- CreateIndex
CREATE INDEX "performance_goals_ownerId_idx" ON "performance_goals"("ownerId");

-- CreateIndex
CREATE INDEX "performance_goals_employeeId_idx" ON "performance_goals"("employeeId");

-- CreateIndex
CREATE INDEX "performance_goals_teamId_idx" ON "performance_goals"("teamId");

-- CreateIndex
CREATE INDEX "performance_goals_projectId_idx" ON "performance_goals"("projectId");

-- CreateIndex
CREATE INDEX "performance_goals_departmentId_idx" ON "performance_goals"("departmentId");

-- CreateIndex
CREATE INDEX "kpi_definitions_goalId_idx" ON "kpi_definitions"("goalId");

-- CreateIndex
CREATE INDEX "kpi_definitions_ownerId_idx" ON "kpi_definitions"("ownerId");

-- CreateIndex
CREATE INDEX "kpi_definitions_status_idx" ON "kpi_definitions"("status");

-- CreateIndex
CREATE INDEX "kpi_entries_kpiId_recordedAt_idx" ON "kpi_entries"("kpiId", "recordedAt");

-- CreateIndex
CREATE INDEX "kpi_role_templates_designationId_idx" ON "kpi_role_templates"("designationId");

-- CreateIndex
CREATE INDEX "performance_reviews_revieweeId_idx" ON "performance_reviews"("revieweeId");

-- CreateIndex
CREATE INDEX "performance_reviews_reviewerId_idx" ON "performance_reviews"("reviewerId");

-- CreateIndex
CREATE INDEX "performance_reviews_status_idx" ON "performance_reviews"("status");

-- CreateIndex
CREATE UNIQUE INDEX "performance_reviews_cycleId_revieweeId_key" ON "performance_reviews"("cycleId", "revieweeId");

-- CreateIndex
CREATE UNIQUE INDEX "performance_dimension_scores_reviewId_dimension_key" ON "performance_dimension_scores"("reviewId", "dimension");

-- CreateIndex
CREATE INDEX "feedback_requests_subjectUserId_idx" ON "feedback_requests"("subjectUserId");

-- CreateIndex
CREATE INDEX "feedback_requests_reviewerId_idx" ON "feedback_requests"("reviewerId");

-- CreateIndex
CREATE INDEX "feedback_requests_status_idx" ON "feedback_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_responses_requestId_key" ON "feedback_responses"("requestId");

-- CreateIndex
CREATE INDEX "performance_recognitions_recipientId_idx" ON "performance_recognitions"("recipientId");

-- CreateIndex
CREATE INDEX "performance_recognitions_createdAt_idx" ON "performance_recognitions"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "competencies_name_key" ON "competencies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "role_competency_targets_competencyId_designationId_key" ON "role_competency_targets"("competencyId", "designationId");

-- CreateIndex
CREATE INDEX "employee_competency_scores_userId_idx" ON "employee_competency_scores"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_competency_scores_competencyId_userId_key" ON "employee_competency_scores"("competencyId", "userId");

-- CreateIndex
CREATE INDEX "development_plans_userId_idx" ON "development_plans"("userId");

-- CreateIndex
CREATE INDEX "development_actions_planId_idx" ON "development_actions"("planId");

-- CreateIndex
CREATE INDEX "performance_improvement_plans_employeeId_idx" ON "performance_improvement_plans"("employeeId");

-- CreateIndex
CREATE INDEX "performance_improvement_plans_managerId_idx" ON "performance_improvement_plans"("managerId");

-- CreateIndex
CREATE INDEX "performance_improvement_plans_status_idx" ON "performance_improvement_plans"("status");

-- CreateIndex
CREATE INDEX "pip_check_ins_pipId_idx" ON "pip_check_ins"("pipId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_positions_code_key" ON "recruitment_positions"("code");

-- CreateIndex
CREATE INDEX "recruitment_positions_departmentId_idx" ON "recruitment_positions"("departmentId");

-- CreateIndex
CREATE INDEX "recruitment_positions_designationId_idx" ON "recruitment_positions"("designationId");

-- CreateIndex
CREATE INDEX "recruitment_positions_status_idx" ON "recruitment_positions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_hiring_requisitions_requisitionNumber_key" ON "recruitment_hiring_requisitions"("requisitionNumber");

-- CreateIndex
CREATE INDEX "recruitment_hiring_requisitions_positionId_idx" ON "recruitment_hiring_requisitions"("positionId");

-- CreateIndex
CREATE INDEX "recruitment_hiring_requisitions_departmentId_idx" ON "recruitment_hiring_requisitions"("departmentId");

-- CreateIndex
CREATE INDEX "recruitment_hiring_requisitions_requestedById_idx" ON "recruitment_hiring_requisitions"("requestedById");

-- CreateIndex
CREATE INDEX "recruitment_hiring_requisitions_status_idx" ON "recruitment_hiring_requisitions"("status");

-- CreateIndex
CREATE INDEX "recruitment_requisition_approval_steps_status_idx" ON "recruitment_requisition_approval_steps"("status");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_requisition_approval_steps_requisitionId_stepOr_key" ON "recruitment_requisition_approval_steps"("requisitionId", "stepOrder");

-- CreateIndex
CREATE INDEX "recruitment_requisition_revisions_requisitionId_idx" ON "recruitment_requisition_revisions"("requisitionId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_job_vacancies_vacancyCode_key" ON "recruitment_job_vacancies"("vacancyCode");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_job_vacancies_slug_key" ON "recruitment_job_vacancies"("slug");

-- CreateIndex
CREATE INDEX "recruitment_job_vacancies_positionId_idx" ON "recruitment_job_vacancies"("positionId");

-- CreateIndex
CREATE INDEX "recruitment_job_vacancies_departmentId_idx" ON "recruitment_job_vacancies"("departmentId");

-- CreateIndex
CREATE INDEX "recruitment_job_vacancies_requisitionId_idx" ON "recruitment_job_vacancies"("requisitionId");

-- CreateIndex
CREATE INDEX "recruitment_job_vacancies_status_idx" ON "recruitment_job_vacancies"("status");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_vacancy_channels_vacancyId_channel_key" ON "recruitment_vacancy_channels"("vacancyId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_approval_configs_name_key" ON "recruitment_approval_configs"("name");

-- CreateIndex
CREATE INDEX "recruitment_audit_logs_entityType_entityId_idx" ON "recruitment_audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "recruitment_audit_logs_createdAt_idx" ON "recruitment_audit_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_candidates_candidateCode_key" ON "recruitment_candidates"("candidateCode");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_candidates_normalizedEmail_key" ON "recruitment_candidates"("normalizedEmail");

-- CreateIndex
CREATE INDEX "recruitment_candidates_fullName_idx" ON "recruitment_candidates"("fullName");

-- CreateIndex
CREATE INDEX "recruitment_candidates_assignedRecruiterId_idx" ON "recruitment_candidates"("assignedRecruiterId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_candidate_access_tokens_tokenHash_key" ON "recruitment_candidate_access_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "recruitment_candidate_access_tokens_candidateId_idx" ON "recruitment_candidate_access_tokens"("candidateId");

-- CreateIndex
CREATE INDEX "recruitment_candidate_documents_candidateId_idx" ON "recruitment_candidate_documents"("candidateId");

-- CreateIndex
CREATE INDEX "recruitment_candidate_documents_applicationId_idx" ON "recruitment_candidate_documents"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_pipeline_templates_name_key" ON "recruitment_pipeline_templates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_pipeline_stages_templateId_stageOrder_key" ON "recruitment_pipeline_stages"("templateId", "stageOrder");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_applications_applicationCode_key" ON "recruitment_applications"("applicationCode");

-- CreateIndex
CREATE INDEX "recruitment_applications_vacancyId_idx" ON "recruitment_applications"("vacancyId");

-- CreateIndex
CREATE INDEX "recruitment_applications_status_idx" ON "recruitment_applications"("status");

-- CreateIndex
CREATE INDEX "recruitment_applications_currentStageId_idx" ON "recruitment_applications"("currentStageId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_applications_candidateId_vacancyId_key" ON "recruitment_applications"("candidateId", "vacancyId");

-- CreateIndex
CREATE INDEX "recruitment_application_stage_history_applicationId_idx" ON "recruitment_application_stage_history"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_communication_templates_code_key" ON "recruitment_communication_templates"("code");

-- CreateIndex
CREATE INDEX "recruitment_communication_logs_candidateId_idx" ON "recruitment_communication_logs"("candidateId");

-- CreateIndex
CREATE INDEX "recruitment_communication_logs_applicationId_idx" ON "recruitment_communication_logs"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interviewer_profiles_userId_key" ON "recruitment_interviewer_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interview_platform_configs_platformType_key" ON "recruitment_interview_platform_configs"("platformType");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_evaluation_templates_name_key" ON "recruitment_evaluation_templates"("name");

-- CreateIndex
CREATE INDEX "recruitment_evaluation_criteria_templateId_idx" ON "recruitment_evaluation_criteria"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interview_rounds_applicationId_roundNumber_key" ON "recruitment_interview_rounds"("applicationId", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interviews_interviewCode_key" ON "recruitment_interviews"("interviewCode");

-- CreateIndex
CREATE INDEX "recruitment_interviews_applicationId_idx" ON "recruitment_interviews"("applicationId");

-- CreateIndex
CREATE INDEX "recruitment_interviews_scheduledStartUtc_idx" ON "recruitment_interviews"("scheduledStartUtc");

-- CreateIndex
CREATE INDEX "recruitment_interviews_status_idx" ON "recruitment_interviews"("status");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interview_assignments_externalTokenHash_key" ON "recruitment_interview_assignments"("externalTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interview_assignments_interviewId_interviewerId_key" ON "recruitment_interview_assignments"("interviewId", "interviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_interview_evaluations_assignmentId_key" ON "recruitment_interview_evaluations"("assignmentId");

-- CreateIndex
CREATE INDEX "recruitment_interview_evaluations_interviewId_idx" ON "recruitment_interview_evaluations"("interviewId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_question_bank_questionCode_key" ON "recruitment_question_bank"("questionCode");

-- CreateIndex
CREATE INDEX "recruitment_question_bank_category_idx" ON "recruitment_question_bank"("category");

-- CreateIndex
CREATE INDEX "recruitment_question_bank_skill_idx" ON "recruitment_question_bank"("skill");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_selection_decisions_applicationId_key" ON "recruitment_selection_decisions"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_offers_offerNumber_key" ON "recruitment_offers"("offerNumber");

-- CreateIndex
CREATE INDEX "recruitment_offers_applicationId_idx" ON "recruitment_offers"("applicationId");

-- CreateIndex
CREATE INDEX "recruitment_offers_status_idx" ON "recruitment_offers"("status");

-- CreateIndex
CREATE INDEX "recruitment_offer_negotiation_logs_offerId_idx" ON "recruitment_offer_negotiation_logs"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_pre_employment_checks_applicationId_checkType_key" ON "recruitment_pre_employment_checks"("applicationId", "checkType");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_onboarding_handovers_applicationId_key" ON "recruitment_onboarding_handovers"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_onboarding_handovers_offerId_key" ON "recruitment_onboarding_handovers"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_expenses_expenseCode_key" ON "recruitment_expenses"("expenseCode");

-- CreateIndex
CREATE INDEX "recruitment_expenses_category_idx" ON "recruitment_expenses"("category");

-- CreateIndex
CREATE INDEX "recruitment_expenses_incurredAt_idx" ON "recruitment_expenses"("incurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_retention_configs_name_key" ON "recruitment_retention_configs"("name");

-- CreateIndex
CREATE UNIQUE INDEX "finance_settings_code_key" ON "finance_settings"("code");

-- CreateIndex
CREATE UNIQUE INDEX "gl_accounts_code_key" ON "gl_accounts"("code");

-- CreateIndex
CREATE UNIQUE INDEX "gl_accounts_name_key" ON "gl_accounts"("name");

-- CreateIndex
CREATE INDEX "gl_accounts_accountType_subType_idx" ON "gl_accounts"("accountType", "subType");

-- CreateIndex
CREATE INDEX "gl_accounts_countryPackCode_idx" ON "gl_accounts"("countryPackCode");

-- CreateIndex
CREATE UNIQUE INDEX "statutory_rules_ruleCode_key" ON "statutory_rules"("ruleCode");

-- CreateIndex
CREATE INDEX "statutory_rules_countryCode_ruleType_isActive_idx" ON "statutory_rules"("countryCode", "ruleType", "isActive");

-- CreateIndex
CREATE INDEX "statutory_rules_effectiveFrom_effectiveTo_idx" ON "statutory_rules"("effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "statutory_rule_audit_logs_ruleId_createdAt_idx" ON "statutory_rule_audit_logs"("ruleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_periods_code_key" ON "fiscal_periods"("code");

-- CreateIndex
CREATE INDEX "fiscal_periods_startDate_endDate_idx" ON "fiscal_periods"("startDate", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "cost_centers_code_key" ON "cost_centers"("code");

-- CreateIndex
CREATE INDEX "cost_centers_departmentId_idx" ON "cost_centers"("departmentId");

-- CreateIndex
CREATE INDEX "cost_centers_projectId_idx" ON "cost_centers"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_entryNumber_key" ON "journal_entries"("entryNumber");

-- CreateIndex
CREATE INDEX "journal_entries_sourceModule_sourceId_idx" ON "journal_entries"("sourceModule", "sourceId");

-- CreateIndex
CREATE INDEX "journal_entries_entryDate_idx" ON "journal_entries"("entryDate");

-- CreateIndex
CREATE INDEX "journal_lines_entryId_idx" ON "journal_lines"("entryId");

-- CreateIndex
CREATE INDEX "journal_lines_accountCode_idx" ON "journal_lines"("accountCode");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_code_key" ON "budgets"("code");

-- CreateIndex
CREATE INDEX "budgets_fiscalYear_scopeType_idx" ON "budgets"("fiscalYear", "scopeType");

-- CreateIndex
CREATE INDEX "budgets_departmentId_idx" ON "budgets"("departmentId");

-- CreateIndex
CREATE INDEX "budget_reservations_budgetId_status_idx" ON "budget_reservations"("budgetId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "budget_reservations_sourceType_sourceId_key" ON "budget_reservations"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "expense_categories_code_key" ON "expense_categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "expense_categories_name_key" ON "expense_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "approval_matrix_rules_name_key" ON "approval_matrix_rules"("name");

-- CreateIndex
CREATE INDEX "approval_matrix_rules_isActive_priority_idx" ON "approval_matrix_rules"("isActive", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "expense_claims_claimNumber_key" ON "expense_claims"("claimNumber");

-- CreateIndex
CREATE INDEX "expense_claims_employeeId_status_idx" ON "expense_claims"("employeeId", "status");

-- CreateIndex
CREATE INDEX "expense_claims_status_idx" ON "expense_claims"("status");

-- CreateIndex
CREATE INDEX "expense_claim_items_claimId_idx" ON "expense_claim_items"("claimId");

-- CreateIndex
CREATE INDEX "expense_claim_items_receiptHash_idx" ON "expense_claim_items"("receiptHash");

-- CreateIndex
CREATE INDEX "expense_approval_logs_claimId_createdAt_idx" ON "expense_approval_logs"("claimId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_code_key" ON "vendors"("code");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_poNumber_key" ON "purchase_orders"("poNumber");

-- CreateIndex
CREATE INDEX "purchase_orders_vendorId_status_idx" ON "purchase_orders"("vendorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "goods_received_notes_grnNumber_key" ON "goods_received_notes"("grnNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vendor_invoices_invoiceNumber_key" ON "vendor_invoices"("invoiceNumber");

-- CreateIndex
CREATE INDEX "vendor_invoices_vendorId_status_idx" ON "vendor_invoices"("vendorId", "status");

-- CreateIndex
CREATE INDEX "vendor_invoices_dueDate_idx" ON "vendor_invoices"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "company_expenses_expenseCode_key" ON "company_expenses"("expenseCode");

-- CreateIndex
CREATE INDEX "company_expenses_invoiceDate_idx" ON "company_expenses"("invoiceDate");

-- CreateIndex
CREATE INDEX "company_expenses_paymentStatus_idx" ON "company_expenses"("paymentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "cash_advances_advanceNumber_key" ON "cash_advances"("advanceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "petty_cash_accounts_name_key" ON "petty_cash_accounts"("name");

-- CreateIndex
CREATE UNIQUE INDEX "petty_cash_vouchers_voucherNumber_key" ON "petty_cash_vouchers"("voucherNumber");

-- CreateIndex
CREATE UNIQUE INDEX "bank_accounts_accountName_key" ON "bank_accounts"("accountName");

-- CreateIndex
CREATE UNIQUE INDEX "customers_code_key" ON "customers"("code");

-- CreateIndex
CREATE UNIQUE INDEX "customer_invoices_invoiceNumber_key" ON "customer_invoices"("invoiceNumber");

-- CreateIndex
CREATE INDEX "customer_invoices_status_dueDate_idx" ON "customer_invoices"("status", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "branch_locations_code_key" ON "branch_locations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE UNIQUE INDEX "user_role_assignments_userId_roleId_key" ON "user_role_assignments"("userId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "user_groups_name_key" ON "user_groups"("name");

-- CreateIndex
CREATE UNIQUE INDEX "user_invites_tokenHash_key" ON "user_invites"("tokenHash");

-- CreateIndex
CREATE INDEX "user_invites_email_idx" ON "user_invites"("email");

-- CreateIndex
CREATE INDEX "audit_logs_scope_createdAt_idx" ON "audit_logs"("scope", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "system_settings_scope_idx" ON "system_settings"("scope");

-- CreateIndex
CREATE UNIQUE INDEX "numbering_sequences_entityType_key" ON "numbering_sequences"("entityType");

-- CreateIndex
CREATE INDEX "custom_field_definitions_entityType_idx" ON "custom_field_definitions"("entityType");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_definitions_entityType_fieldKey_key" ON "custom_field_definitions"("entityType", "fieldKey");

-- CreateIndex
CREATE UNIQUE INDEX "ip_rules_cidrOrIp_key" ON "ip_rules"("cidrOrIp");

-- CreateIndex
CREATE INDEX "security_events_eventType_createdAt_idx" ON "security_events"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "security_events_userId_createdAt_idx" ON "security_events"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "approval_workflows_module_idx" ON "approval_workflows"("module");

-- CreateIndex
CREATE INDEX "approval_levels_workflowId_levelOrder_idx" ON "approval_levels"("workflowId", "levelOrder");

-- CreateIndex
CREATE INDEX "approval_delegations_delegatorId_isActive_idx" ON "approval_delegations"("delegatorId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "api_credentials_keyHash_key" ON "api_credentials"("keyHash");

-- CreateIndex
CREATE INDEX "webhook_delivery_logs_webhookId_createdAt_idx" ON "webhook_delivery_logs"("webhookId", "createdAt");

-- CreateIndex
CREATE INDEX "data_jobs_jobType_createdAt_idx" ON "data_jobs"("jobType", "createdAt");

-- CreateIndex
CREATE INDEX "system_logs_level_createdAt_idx" ON "system_logs"("level", "createdAt");

-- CreateIndex
CREATE INDEX "system_logs_source_createdAt_idx" ON "system_logs"("source", "createdAt");

-- CreateIndex
CREATE INDEX "background_jobs_status_createdAt_idx" ON "background_jobs"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_ticketNumber_key" ON "support_tickets"("ticketNumber");

-- CreateIndex
CREATE INDEX "support_tickets_status_createdAt_idx" ON "support_tickets"("status", "createdAt");

-- CreateIndex
CREATE INDEX "departments_parentDepartmentId_idx" ON "departments"("parentDepartmentId");

-- CreateIndex
CREATE INDEX "users_shiftConfigId_idx" ON "users"("shiftConfigId");

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_parentDepartmentId_fkey" FOREIGN KEY ("parentDepartmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_shiftConfigId_fkey" FOREIGN KEY ("shiftConfigId") REFERENCES "shift_configs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_policies" ADD CONSTRAINT "leave_policies_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_policies" ADD CONSTRAINT "leave_policies_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "designations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_threshold_rules" ADD CONSTRAINT "approval_threshold_rules_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_threshold_rules" ADD CONSTRAINT "approval_threshold_rules_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balances" ADD CONSTRAINT "leave_balances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balances" ADD CONSTRAINT "leave_balances_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance_ledger" ADD CONSTRAINT "leave_balance_ledger_balanceId_fkey" FOREIGN KEY ("balanceId") REFERENCES "leave_balances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance_ledger" ADD CONSTRAINT "leave_balance_ledger_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "leave_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance_ledger" ADD CONSTRAINT "leave_balance_ledger_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_handoverEmployeeId_fkey" FOREIGN KEY ("handoverEmployeeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_approval_steps" ADD CONSTRAINT "leave_approval_steps_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "leave_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_approval_steps" ADD CONSTRAINT "leave_approval_steps_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_revisions" ADD CONSTRAINT "leave_request_revisions_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "leave_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_request_revisions" ADD CONSTRAINT "leave_request_revisions_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_notifications" ADD CONSTRAINT "leave_notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_notifications" ADD CONSTRAINT "leave_notifications_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "leave_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendance_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_breaks" ADD CONSTRAINT "attendance_breaks_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendance_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_owningDepartmentId_fkey" FOREIGN KEY ("owningDepartmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_projectManagerId_fkey" FOREIGN KEY ("projectManagerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_sponsorId_fkey" FOREIGN KEY ("sponsorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_parentTaskId_fkey" FOREIGN KEY ("parentTaskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_tasks" ADD CONSTRAINT "project_tasks_recurrenceRuleId_fkey" FOREIGN KEY ("recurrenceRuleId") REFERENCES "task_recurrence_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_timesheetId_fkey" FOREIGN KEY ("timesheetId") REFERENCES "timesheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheet_approval_logs" ADD CONSTRAINT "timesheet_approval_logs_timesheetId_fkey" FOREIGN KEY ("timesheetId") REFERENCES "timesheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheet_approval_logs" ADD CONSTRAINT "timesheet_approval_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_payroll_profiles" ADD CONSTRAINT "employee_payroll_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_grades" ADD CONSTRAINT "salary_grades_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "designations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_bands" ADD CONSTRAINT "salary_bands_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "salary_grades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_structures" ADD CONSTRAINT "employee_salary_structures_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_structures" ADD CONSTRAINT "employee_salary_structures_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "salary_grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_structures" ADD CONSTRAINT "employee_salary_structures_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "salary_bands"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_structures" ADD CONSTRAINT "employee_salary_structures_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_structures" ADD CONSTRAINT "employee_salary_structures_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_component_items" ADD CONSTRAINT "employee_salary_component_items_structureId_fkey" FOREIGN KEY ("structureId") REFERENCES "employee_salary_structures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_salary_component_items" ADD CONSTRAINT "employee_salary_component_items_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "salary_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_slabs" ADD CONSTRAINT "tax_slabs_slabSetId_fkey" FOREIGN KEY ("slabSetId") REFERENCES "tax_slab_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_approval_logs" ADD CONSTRAINT "payroll_approval_logs_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_approval_logs" ADD CONSTRAINT "payroll_approval_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_parentPayslipId_fkey" FOREIGN KEY ("parentPayslipId") REFERENCES "payslips"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip_line_items" ADD CONSTRAINT "payslip_line_items_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "payslips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslip_line_items" ADD CONSTRAINT "payslip_line_items_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "salary_components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "payroll_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payment_batches" ADD CONSTRAINT "payroll_payment_batches_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payment_items" ADD CONSTRAINT "payroll_payment_items_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "payroll_payment_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payment_items" ADD CONSTRAINT "payroll_payment_items_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "payslips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payment_items" ADD CONSTRAINT "payroll_payment_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_objectives" ADD CONSTRAINT "department_objectives_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_objectives" ADD CONSTRAINT "department_objectives_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_requests" ADD CONSTRAINT "department_requests_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_requests" ADD CONSTRAINT "department_requests_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_requests" ADD CONSTRAINT "department_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_requests" ADD CONSTRAINT "department_requests_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_documents" ADD CONSTRAINT "project_documents_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_documents" ADD CONSTRAINT "project_documents_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_audit_logs" ADD CONSTRAINT "project_audit_logs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_audit_logs" ADD CONSTRAINT "project_audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_teams" ADD CONSTRAINT "project_teams_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_teams" ADD CONSTRAINT "project_teams_headId_fkey" FOREIGN KEY ("headId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_team_members" ADD CONSTRAINT "project_team_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_team_members" ADD CONSTRAINT "project_team_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_progress_reports" ADD CONSTRAINT "team_progress_reports_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_progress_reports" ADD CONSTRAINT "team_progress_reports_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_progress_reports" ADD CONSTRAINT "team_progress_reports_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_progress_reports" ADD CONSTRAINT "team_progress_reports_acknowledgedById_fkey" FOREIGN KEY ("acknowledgedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_activity_logs" ADD CONSTRAINT "team_activity_logs_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_activity_logs" ADD CONSTRAINT "team_activity_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_participants" ADD CONSTRAINT "task_participants_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_participants" ADD CONSTRAINT "task_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_participants" ADD CONSTRAINT "task_participants_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_labels" ADD CONSTRAINT "work_labels_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_labels" ADD CONSTRAINT "task_labels_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_labels" ADD CONSTRAINT "task_labels_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "work_labels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_attachments" ADD CONSTRAINT "task_attachments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_attachments" ADD CONSTRAINT "task_attachments_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_dependsOnTaskId_fkey" FOREIGN KEY ("dependsOnTaskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_recurrence_rules" ADD CONSTRAINT "task_recurrence_rules_templateTaskId_fkey" FOREIGN KEY ("templateTaskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_audit_logs" ADD CONSTRAINT "task_audit_logs_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_audit_logs" ADD CONSTRAINT "task_audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_cycles" ADD CONSTRAINT "performance_cycles_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_cycles" ADD CONSTRAINT "performance_cycles_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_parentGoalId_fkey" FOREIGN KEY ("parentGoalId") REFERENCES "performance_goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_definitions" ADD CONSTRAINT "kpi_definitions_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "performance_goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_definitions" ADD CONSTRAINT "kpi_definitions_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_entries" ADD CONSTRAINT "kpi_entries_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_entries" ADD CONSTRAINT "kpi_entries_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_role_templates" ADD CONSTRAINT "kpi_role_templates_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "designations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_revieweeId_fkey" FOREIGN KEY ("revieweeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_dimension_scores" ADD CONSTRAINT "performance_dimension_scores_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "performance_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_subjectUserId_fkey" FOREIGN KEY ("subjectUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_responses" ADD CONSTRAINT "feedback_responses_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "feedback_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_recognitions" ADD CONSTRAINT "performance_recognitions_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_recognitions" ADD CONSTRAINT "performance_recognitions_givenById_fkey" FOREIGN KEY ("givenById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_recognitions" ADD CONSTRAINT "performance_recognitions_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "performance_goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_competency_targets" ADD CONSTRAINT "role_competency_targets_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "competencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_competency_targets" ADD CONSTRAINT "role_competency_targets_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "designations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_competency_scores" ADD CONSTRAINT "employee_competency_scores_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "competencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_competency_scores" ADD CONSTRAINT "employee_competency_scores_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_competency_scores" ADD CONSTRAINT "employee_competency_scores_assessedById_fkey" FOREIGN KEY ("assessedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "development_plans" ADD CONSTRAINT "development_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "development_actions" ADD CONSTRAINT "development_actions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "development_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_improvement_plans" ADD CONSTRAINT "performance_improvement_plans_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_improvement_plans" ADD CONSTRAINT "performance_improvement_plans_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_improvement_plans" ADD CONSTRAINT "performance_improvement_plans_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pip_check_ins" ADD CONSTRAINT "pip_check_ins_pipId_fkey" FOREIGN KEY ("pipId") REFERENCES "performance_improvement_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pip_check_ins" ADD CONSTRAINT "pip_check_ins_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_positions" ADD CONSTRAINT "recruitment_positions_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_positions" ADD CONSTRAINT "recruitment_positions_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "designations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_positions" ADD CONSTRAINT "recruitment_positions_salaryGradeId_fkey" FOREIGN KEY ("salaryGradeId") REFERENCES "salary_grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_positions" ADD CONSTRAINT "recruitment_positions_reportingManagerId_fkey" FOREIGN KEY ("reportingManagerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_positions" ADD CONSTRAINT "recruitment_positions_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_hiring_requisitions" ADD CONSTRAINT "recruitment_hiring_requisitions_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "recruitment_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_hiring_requisitions" ADD CONSTRAINT "recruitment_hiring_requisitions_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_hiring_requisitions" ADD CONSTRAINT "recruitment_hiring_requisitions_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_approval_steps" ADD CONSTRAINT "recruitment_requisition_approval_steps_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "recruitment_hiring_requisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_approval_steps" ADD CONSTRAINT "recruitment_requisition_approval_steps_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_approval_steps" ADD CONSTRAINT "recruitment_requisition_approval_steps_delegatedToId_fkey" FOREIGN KEY ("delegatedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_approval_steps" ADD CONSTRAINT "recruitment_requisition_approval_steps_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_revisions" ADD CONSTRAINT "recruitment_requisition_revisions_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "recruitment_hiring_requisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_requisition_revisions" ADD CONSTRAINT "recruitment_requisition_revisions_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "recruitment_hiring_requisitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "recruitment_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_hiringManagerId_fkey" FOREIGN KEY ("hiringManagerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_job_vacancies" ADD CONSTRAINT "recruitment_job_vacancies_pipelineTemplateId_fkey" FOREIGN KEY ("pipelineTemplateId") REFERENCES "recruitment_pipeline_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_vacancy_channels" ADD CONSTRAINT "recruitment_vacancy_channels_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "recruitment_job_vacancies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_referralEmployeeId_fkey" FOREIGN KEY ("referralEmployeeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_assignedRecruiterId_fkey" FOREIGN KEY ("assignedRecruiterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidate_access_tokens" ADD CONSTRAINT "recruitment_candidate_access_tokens_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidate_documents" ADD CONSTRAINT "recruitment_candidate_documents_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidate_documents" ADD CONSTRAINT "recruitment_candidate_documents_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_pipeline_stages" ADD CONSTRAINT "recruitment_pipeline_stages_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "recruitment_pipeline_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "recruitment_job_vacancies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_referralEmployeeId_fkey" FOREIGN KEY ("referralEmployeeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_assignedRecruiterId_fkey" FOREIGN KEY ("assignedRecruiterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_currentStageId_fkey" FOREIGN KEY ("currentStageId") REFERENCES "recruitment_pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_application_stage_history" ADD CONSTRAINT "recruitment_application_stage_history_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_application_stage_history" ADD CONSTRAINT "recruitment_application_stage_history_fromStageId_fkey" FOREIGN KEY ("fromStageId") REFERENCES "recruitment_pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_application_stage_history" ADD CONSTRAINT "recruitment_application_stage_history_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "recruitment_pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_application_stage_history" ADD CONSTRAINT "recruitment_application_stage_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_communication_logs" ADD CONSTRAINT "recruitment_communication_logs_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "recruitment_candidates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_communication_logs" ADD CONSTRAINT "recruitment_communication_logs_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_communication_logs" ADD CONSTRAINT "recruitment_communication_logs_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "recruitment_communication_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_communication_logs" ADD CONSTRAINT "recruitment_communication_logs_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interviewer_profiles" ADD CONSTRAINT "recruitment_interviewer_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_evaluation_criteria" ADD CONSTRAINT "recruitment_evaluation_criteria_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "recruitment_evaluation_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_rounds" ADD CONSTRAINT "recruitment_interview_rounds_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_rounds" ADD CONSTRAINT "recruitment_interview_rounds_evaluationTemplateId_fkey" FOREIGN KEY ("evaluationTemplateId") REFERENCES "recruitment_evaluation_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interviews" ADD CONSTRAINT "recruitment_interviews_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interviews" ADD CONSTRAINT "recruitment_interviews_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "recruitment_interview_rounds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interviews" ADD CONSTRAINT "recruitment_interviews_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_assignments" ADD CONSTRAINT "recruitment_interview_assignments_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "recruitment_interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_assignments" ADD CONSTRAINT "recruitment_interview_assignments_interviewerId_fkey" FOREIGN KEY ("interviewerId") REFERENCES "recruitment_interviewer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_evaluations" ADD CONSTRAINT "recruitment_interview_evaluations_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "recruitment_interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_interview_evaluations" ADD CONSTRAINT "recruitment_interview_evaluations_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "recruitment_interview_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_question_bank" ADD CONSTRAINT "recruitment_question_bank_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_selection_decisions" ADD CONSTRAINT "recruitment_selection_decisions_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_selection_decisions" ADD CONSTRAINT "recruitment_selection_decisions_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_offers" ADD CONSTRAINT "recruitment_offers_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_offers" ADD CONSTRAINT "recruitment_offers_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_offer_negotiation_logs" ADD CONSTRAINT "recruitment_offer_negotiation_logs_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "recruitment_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_pre_employment_checks" ADD CONSTRAINT "recruitment_pre_employment_checks_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_pre_employment_checks" ADD CONSTRAINT "recruitment_pre_employment_checks_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_onboarding_handovers" ADD CONSTRAINT "recruitment_onboarding_handovers_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "recruitment_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_onboarding_handovers" ADD CONSTRAINT "recruitment_onboarding_handovers_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "recruitment_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_onboarding_handovers" ADD CONSTRAINT "recruitment_onboarding_handovers_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_expenses" ADD CONSTRAINT "recruitment_expenses_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statutory_rules" ADD CONSTRAINT "statutory_rules_taxSlabSetId_fkey" FOREIGN KEY ("taxSlabSetId") REFERENCES "tax_slab_sets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statutory_rules" ADD CONSTRAINT "statutory_rules_debitAccountId_fkey" FOREIGN KEY ("debitAccountId") REFERENCES "gl_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statutory_rules" ADD CONSTRAINT "statutory_rules_creditAccountId_fkey" FOREIGN KEY ("creditAccountId") REFERENCES "gl_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statutory_rule_audit_logs" ADD CONSTRAINT "statutory_rule_audit_logs_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "statutory_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_fiscalPeriodId_fkey" FOREIGN KEY ("fiscalPeriodId") REFERENCES "fiscal_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "cost_centers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_reservations" ADD CONSTRAINT "budget_reservations_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_matrix_rules" ADD CONSTRAINT "approval_matrix_rules_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "expense_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claims" ADD CONSTRAINT "expense_claims_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "cost_centers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claim_items" ADD CONSTRAINT "expense_claim_items_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "expense_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claim_items" ADD CONSTRAINT "expense_claim_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_claim_items" ADD CONSTRAINT "expense_claim_items_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "cost_centers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_approval_logs" ADD CONSTRAINT "expense_approval_logs_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "expense_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_received_notes" ADD CONSTRAINT "goods_received_notes_poId_fkey" FOREIGN KEY ("poId") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_invoices" ADD CONSTRAINT "vendor_invoices_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_invoices" ADD CONSTRAINT "vendor_invoices_poId_fkey" FOREIGN KEY ("poId") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_invoices" ADD CONSTRAINT "vendor_invoices_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "goods_received_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_expenses" ADD CONSTRAINT "company_expenses_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_card_transactions" ADD CONSTRAINT "corporate_card_transactions_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "corporate_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petty_cash_vouchers" ADD CONSTRAINT "petty_cash_vouchers_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "petty_cash_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_invoices" ADD CONSTRAINT "customer_invoices_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_group_members" ADD CONSTRAINT "user_group_members_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "user_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_group_members" ADD CONSTRAINT "user_group_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_levels" ADD CONSTRAINT "approval_levels_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "approval_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_delivery_logs" ADD CONSTRAINT "webhook_delivery_logs_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "webhook_endpoints"("id") ON DELETE CASCADE ON UPDATE CASCADE;
