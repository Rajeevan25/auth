import { z } from 'zod';

const candidateSourceEnum = z.enum([
  'CAREER_PORTAL',
  'INTERNAL_BOARD',
  'LINKEDIN',
  'FACEBOOK',
  'JOB_SITE',
  'AGENCY',
  'REFERRAL',
  'DIRECT',
]);

const applicationStatusEnum = z.enum([
  'NEW',
  'SCREENING',
  'SHORTLISTED',
  'ASSESSMENT_PENDING',
  'ASSESSMENT_COMPLETED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_IN_PROGRESS',
  'INTERVIEW_PASSED',
  'INTERVIEW_FAILED',
  'FINAL_REVIEW',
  'SELECTED',
  'OFFER_PREPARATION',
  'OFFER_SENT',
  'OFFER_ACCEPTED',
  'OFFER_DECLINED',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
  'ON_HOLD',
]);

const communicationChannelEnum = z.enum([
  'EMAIL',
  'SMS',
  'WHATSAPP',
  'IN_APP',
  'PORTAL',
]);

const workArrangementEnum = z.enum(['OFFICE', 'HYBRID', 'REMOTE']);

// ─── Candidates ───────────────────────────────────────────────────────────────

export const listCandidatesQuerySchema = z.object({
  search: z.string().trim().optional(),
  source: candidateSourceEnum.optional(),
  tag: z.string().trim().optional(),
});

export const createCandidateSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  preferredChannel: communicationChannelEnum.default('EMAIL'),
  currentTitle: z.string().trim().max(160).nullable().optional(),
  currentCompany: z.string().trim().max(160).nullable().optional(),
  totalExperienceYears: z.coerce.number().min(0).max(60).nullable().optional(),
  expectedSalary: z.coerce.number().nonnegative().nullable().optional(),
  expectedCurrency: z.string().trim().min(3).max(6).default('LKR'),
  currentSalary: z.coerce.number().nonnegative().nullable().optional(),
  noticePeriodDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  preferredWorkArrangement: workArrangementEnum.nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).default([]),
  source: candidateSourceEnum.default('DIRECT'),
  referralEmployeeId: z.string().uuid().nullable().optional(),
  assignedRecruiterId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).default([]),
});

export const updateCandidateSchema = createCandidateSchema.partial();

// ─── Applications & Pipeline ──────────────────────────────────────────────────

export const listApplicationsQuerySchema = z.object({
  vacancyId: z.string().uuid().optional(),
  candidateId: z.string().uuid().optional(),
  status: applicationStatusEnum.optional(),
  search: z.string().trim().optional(),
});

export const createApplicationSchema = z.object({
  candidateId: z.string().uuid(),
  vacancyId: z.string().uuid(),
  source: candidateSourceEnum.default('DIRECT'),
  agencyName: z.string().trim().max(120).nullable().optional(),
  referralEmployeeId: z.string().uuid().nullable().optional(),
  assignedRecruiterId: z.string().uuid().nullable().optional(),
  recruiterNotes: z.string().trim().max(2000).nullable().optional(),
});

export const moveApplicationStageSchema = z.object({
  toStageId: z.string().uuid().optional(),
  toStatus: applicationStatusEnum.optional(),
  note: z.string().trim().max(1000).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
  withdrawalReason: z.string().trim().max(1000).optional(),
});

export const updateApplicationScreeningSchema = z.object({
  score: z.coerce.number().min(0).max(100).nullable().optional(),
  recruiterNotes: z.string().trim().max(4000).nullable().optional(),
  screeningChecklist: z.record(z.boolean()).optional(),
});

export const createPipelineTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  isDefault: z.boolean().default(false),
  stages: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(80),
        stageOrder: z.coerce.number().int().min(1).max(30),
        mappedStatus: applicationStatusEnum,
        color: z.string().trim().max(20).default('#6366f1'),
        isTerminal: z.boolean().default(false),
      }),
    )
    .min(2),
});

// ─── Communication ────────────────────────────────────────────────────────────

export const createCommunicationTemplateSchema = z.object({
  code: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(120),
  channel: communicationChannelEnum.default('EMAIL'),
  subject: z.string().trim().min(2).max(200),
  bodyTemplate: z.string().trim().min(5).max(10000),
});

export const sendCommunicationSchema = z.object({
  applicationId: z.string().uuid().optional(),
  candidateId: z.string().uuid(),
  templateId: z.string().uuid().optional(),
  channel: communicationChannelEnum.default('EMAIL'),
  subject: z.string().trim().min(2).max(200),
  body: z.string().trim().min(2).max(10000),
});

// ─── Public Career Portal & Candidate Portal ──────────────────────────────────

export const listPublicVacanciesQuerySchema = z.object({
  search: z.string().trim().optional(),
  departmentId: z.string().uuid().optional(),
  location: z.string().trim().optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']).optional(),
  workArrangement: workArrangementEnum.optional(),
});

export const base64FileSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  base64Content: z.string().min(4),
});

export const publicApplySchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  currentTitle: z.string().trim().max(160).nullable().optional(),
  totalExperienceYears: z.coerce.number().min(0).max(60).nullable().optional(),
  expectedSalary: z.coerce.number().nonnegative().nullable().optional(),
  noticePeriodDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).default([]),
  source: candidateSourceEnum.default('CAREER_PORTAL'),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Privacy and consent acknowledgement is required' }),
  }),
  captchaToken: z.string().optional(),
  cvFile: base64FileSchema,
});

export const requestMagicLinkSchema = z.object({
  email: z.string().trim().email(),
});

export const updateCandidatePortalProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  currentTitle: z.string().trim().max(160).nullable().optional(),
  currentCompany: z.string().trim().max(160).nullable().optional(),
  totalExperienceYears: z.coerce.number().min(0).max(60).nullable().optional(),
  expectedSalary: z.coerce.number().nonnegative().nullable().optional(),
  noticePeriodDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  preferredWorkArrangement: workArrangementEnum.nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).optional(),
});

export const withdrawPortalApplicationSchema = z.object({
  reason: z.string().trim().min(2).max(1000).optional(),
});

export type ListCandidatesQueryDto = z.infer<typeof listCandidatesQuerySchema>;
export type CreateCandidateDto = z.infer<typeof createCandidateSchema>;
export type UpdateCandidateDto = z.infer<typeof updateCandidateSchema>;
export type ListApplicationsQueryDto = z.infer<typeof listApplicationsQuerySchema>;
export type CreateApplicationDto = z.infer<typeof createApplicationSchema>;
export type MoveApplicationStageDto = z.infer<typeof moveApplicationStageSchema>;
export type UpdateApplicationScreeningDto = z.infer<typeof updateApplicationScreeningSchema>;
export type CreatePipelineTemplateDto = z.infer<typeof createPipelineTemplateSchema>;
export type CreateCommunicationTemplateDto = z.infer<typeof createCommunicationTemplateSchema>;
export type SendCommunicationDto = z.infer<typeof sendCommunicationSchema>;
export type ListPublicVacanciesQueryDto = z.infer<typeof listPublicVacanciesQuerySchema>;
export type PublicApplyDto = z.infer<typeof publicApplySchema>;
export type RequestMagicLinkDto = z.infer<typeof requestMagicLinkSchema>;
export type UpdateCandidatePortalProfileDto = z.infer<typeof updateCandidatePortalProfileSchema>;
export type WithdrawPortalApplicationDto = z.infer<typeof withdrawPortalApplicationSchema>;
