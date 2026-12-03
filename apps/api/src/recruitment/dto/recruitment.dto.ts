import { z } from 'zod';

const employmentTypeEnum = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']);
const positionStatusEnum = z.enum(['DRAFT', 'ACTIVE', 'FROZEN', 'CLOSED']);
const hiringTypeEnum = z.enum([
  'NEW_HEADCOUNT',
  'REPLACEMENT',
  'INTERNAL_TRANSFER',
  'TEMPORARY',
  'CONTRACT',
  'URGENT',
]);
const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
const requisitionStatusEnum = z.enum([
  'DRAFT',
  'SUBMITTED',
  'IN_APPROVAL',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
]);
const approvalStepRoleEnum = z.enum([
  'DEPARTMENT_HEAD',
  'FINANCE_MANAGER',
  'HR_MANAGER',
  'SENIOR_MANAGEMENT',
]);
const workArrangementEnum = z.enum(['OFFICE', 'HYBRID', 'REMOTE']);
const vacancyStatusEnum = z.enum(['DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSED']);
const publicationChannelEnum = z.enum([
  'CAREER_PORTAL',
  'INTERNAL_BOARD',
  'LINKEDIN',
  'FACEBOOK',
  'JOB_SITE',
  'AGENCY',
  'REFERRAL',
]);

// ─── Positions ────────────────────────────────────────────────────────────────

export const listPositionsQuerySchema = z.object({
  departmentId: z.string().uuid().optional(),
  status: positionStatusEnum.optional(),
  search: z.string().trim().optional(),
});

export const createPositionSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  title: z.string().trim().min(2).max(160),
  departmentId: z.string().uuid(),
  designationId: z.string().uuid().nullable().optional(),
  jobGrade: z.string().trim().max(40).nullable().optional(),
  reportingManagerId: z.string().uuid().nullable().optional(),
  employmentType: employmentTypeEnum.default('FULL_TIME'),
  workLocation: z.string().trim().max(120).nullable().optional(),
  approvedHeadcount: z.coerce.number().int().min(1).max(1000).default(1),
  salaryGradeId: z.string().uuid().nullable().optional(),
  minSalary: z.coerce.number().nonnegative().nullable().optional(),
  maxSalary: z.coerce.number().nonnegative().nullable().optional(),
  currency: z.string().trim().min(3).max(6).default('LKR'),
  requiredQualifications: z.string().trim().max(4000).nullable().optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(80)).default([]),
  minExperienceYears: z.coerce.number().int().min(0).max(50).default(0),
  maxExperienceYears: z.coerce.number().int().min(0).max(50).nullable().optional(),
  status: positionStatusEnum.default('ACTIVE'),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updatePositionSchema = createPositionSchema.partial();

// ─── Hiring Requisitions ──────────────────────────────────────────────────────

export const listRequisitionsQuerySchema = z.object({
  departmentId: z.string().uuid().optional(),
  positionId: z.string().uuid().optional(),
  status: requisitionStatusEnum.optional(),
  priority: priorityEnum.optional(),
  search: z.string().trim().optional(),
});

export const createRequisitionSchema = z.object({
  positionId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  openings: z.coerce.number().int().min(1).max(500).default(1),
  employmentType: employmentTypeEnum.default('FULL_TIME'),
  hiringType: hiringTypeEnum.default('NEW_HEADCOUNT'),
  priority: priorityEnum.default('MEDIUM'),
  reason: z.string().trim().min(3).max(2000),
  targetJoiningDate: z.string().nullable().optional(),
  budgetMin: z.coerce.number().nonnegative().nullable().optional(),
  budgetMax: z.coerce.number().nonnegative().nullable().optional(),
  currency: z.string().trim().min(3).max(6).default('LKR'),
  submitImmediately: z.boolean().optional(),
});

export const updateRequisitionSchema = createRequisitionSchema
  .omit({ submitImmediately: true })
  .partial()
  .extend({
    changeSummary: z.string().trim().max(500).optional(),
  });

export const decideRequisitionStepSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().trim().max(1000).optional(),
});

export const cancelRequisitionSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
});

// ─── Job Vacancies ────────────────────────────────────────────────────────────

export const listVacanciesQuerySchema = z.object({
  departmentId: z.string().uuid().optional(),
  positionId: z.string().uuid().optional(),
  status: vacancyStatusEnum.optional(),
  search: z.string().trim().optional(),
});

export const createVacancySchema = z.object({
  vacancyCode: z.string().trim().min(2).max(40).optional(),
  title: z.string().trim().min(2).max(180),
  requisitionId: z.string().uuid().nullable().optional(),
  positionId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  openings: z.coerce.number().int().min(1).max(500).default(1),
  workArrangement: workArrangementEnum.default('OFFICE'),
  employmentType: employmentTypeEnum.default('FULL_TIME'),
  location: z.string().trim().max(160).nullable().optional(),
  minExperienceYears: z.coerce.number().int().min(0).max(50).default(0),
  maxExperienceYears: z.coerce.number().int().min(0).max(50).nullable().optional(),
  salaryMin: z.coerce.number().nonnegative().nullable().optional(),
  salaryMax: z.coerce.number().nonnegative().nullable().optional(),
  currency: z.string().trim().min(3).max(6).default('LKR'),
  isSalaryConfidential: z.boolean().default(false),
  applicationDeadline: z.string().nullable().optional(),
  hiringManagerId: z.string().uuid().nullable().optional(),
  recruiterId: z.string().uuid().nullable().optional(),
  jdOverview: z.string().trim().max(5000).nullable().optional(),
  jdAboutCompany: z.string().trim().max(5000).nullable().optional(),
  jdResponsibilities: z.string().trim().max(8000).nullable().optional(),
  jdRequiredQualifications: z.string().trim().max(5000).nullable().optional(),
  jdTechnicalSkills: z.array(z.string().trim().min(1).max(80)).default([]),
  jdSoftSkills: z.array(z.string().trim().min(1).max(80)).default([]),
  jdExperienceText: z.string().trim().max(1000).nullable().optional(),
  jdPreferredQualifications: z.string().trim().max(5000).nullable().optional(),
  jdSalaryAndBenefits: z.string().trim().max(4000).nullable().optional(),
  jdWorkLocation: z.string().trim().max(1000).nullable().optional(),
  jdApplicationInstructions: z.string().trim().max(4000).nullable().optional(),
});

export const updateVacancySchema = createVacancySchema.partial();

export const publishVacancySchema = z.object({
  channels: z
    .array(
      z.object({
        channel: publicationChannelEnum,
        externalUrl: z.string().trim().url().nullable().optional(),
      }),
    )
    .min(1),
});

// ─── Approval Workflow Config ─────────────────────────────────────────────────

export const updateApprovalConfigSchema = z.object({
  steps: z
    .array(
      z.object({
        stepOrder: z.coerce.number().int().min(1).max(10),
        stepRole: approvalStepRoleEnum,
        label: z.string().trim().min(2).max(80),
        required: z.boolean().default(true),
      }),
    )
    .min(1)
    .max(6),
});

export type ListPositionsQueryDto = z.infer<typeof listPositionsQuerySchema>;
export type CreatePositionDto = z.infer<typeof createPositionSchema>;
export type UpdatePositionDto = z.infer<typeof updatePositionSchema>;
export type ListRequisitionsQueryDto = z.infer<typeof listRequisitionsQuerySchema>;
export type CreateRequisitionDto = z.infer<typeof createRequisitionSchema>;
export type UpdateRequisitionDto = z.infer<typeof updateRequisitionSchema>;
export type DecideRequisitionStepDto = z.infer<typeof decideRequisitionStepSchema>;
export type CancelRequisitionDto = z.infer<typeof cancelRequisitionSchema>;
export type ListVacanciesQueryDto = z.infer<typeof listVacanciesQuerySchema>;
export type CreateVacancyDto = z.infer<typeof createVacancySchema>;
export type UpdateVacancyDto = z.infer<typeof updateVacancySchema>;
export type PublishVacancyDto = z.infer<typeof publishVacancySchema>;
export type UpdateApprovalConfigDto = z.infer<typeof updateApprovalConfigSchema>;
