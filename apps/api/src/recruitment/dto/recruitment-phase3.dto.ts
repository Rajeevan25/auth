import { z } from 'zod';

const interviewFormatEnum = z.enum([
  'ONLINE',
  'IN_PERSON',
  'PHONE',
  'TECHNICAL_ASSESSMENT',
  'GROUP',
  'PANEL',
  'PRACTICAL_TEST',
  'ASSESSMENT_CENTRE',
]);

const interviewPlatformEnum = z.enum([
  'MS_TEAMS',
  'ZOOM',
  'GOOGLE_MEET',
  'WEBEX',
  'CUSTOM_URL',
  'PHYSICAL_LOCATION',
  'TELEPHONE',
]);

const interviewerRoleEnum = z.enum(['ORGANIZER', 'LEAD', 'PANEL', 'OBSERVER']);

const recommendationEnum = z.enum([
  'STRONG_HIRE',
  'HIRE',
  'HOLD',
  'NO_HIRE',
  'STRONG_NO_HIRE',
]);

const difficultyEnum = z.enum([
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
]);

// ─── Interviewer Profiles ─────────────────────────────────────────────────────

export const createInterviewerSchema = z.object({
  userId: z.string().uuid().nullable().optional(),
  externalName: z.string().trim().min(2).max(140).nullable().optional(),
  externalEmail: z.string().trim().email().nullable().optional(),
  departmentName: z.string().trim().max(120).nullable().optional(),
  designationTitle: z.string().trim().max(120).nullable().optional(),
  expertise: z.array(z.string().trim().min(1).max(80)).default([]),
  skillCategories: z.array(z.string().trim().min(1).max(80)).default([]),
  weeklyCapacity: z.coerce.number().int().min(1).max(40).default(5),
  isExternal: z.boolean().default(false),
});

// ─── Platform Configs ─────────────────────────────────────────────────────────

export const upsertPlatformConfigSchema = z.object({
  platformType: interviewPlatformEnum,
  displayName: z.string().trim().min(2).max(100),
  connectedAccount: z.string().trim().max(160).nullable().optional(),
  isConnected: z.boolean().default(true),
  defaultDurationMinutes: z.coerce.number().int().min(15).max(480).default(60),
  autoCreateMeetings: z.boolean().default(false),
  instructionsTemplate: z.string().trim().max(2000).nullable().optional(),
});

// ─── Evaluation Templates ─────────────────────────────────────────────────────

export const createEvaluationTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  interviewType: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  passingScore: z.coerce.number().min(1).max(5).default(3.0),
  criteria: z
    .array(
      z.object({
        area: z.string().trim().min(2).max(120),
        weightPercent: z.coerce.number().int().min(1).max(100),
        description: z.string().trim().max(300).nullable().optional(),
      }),
    )
    .min(1),
});

// ─── Interviews & Scheduling ──────────────────────────────────────────────────

export const listInterviewsQuerySchema = z.object({
  applicationId: z.string().uuid().optional(),
  status: z.enum(['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
});

export const scheduleInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  roundNumber: z.coerce.number().int().min(1).max(20).optional(),
  roundName: z.string().trim().min(2).max(120).optional(),
  interviewType: z.string().trim().min(2).max(80).optional(),
  scheduledStartUtc: z.string().datetime(),
  scheduledEndUtc: z.string().datetime(),
  candidateTimeZone: z.string().trim().min(2).max(80).default('Asia/Colombo'),
  format: interviewFormatEnum.default('ONLINE'),
  platformType: interviewPlatformEnum.default('MS_TEAMS'),
  meetingLink: z.string().trim().url().nullable().optional(),
  location: z.string().trim().max(255).nullable().optional(),
  instructions: z.string().trim().max(4000).nullable().optional(),
  feedbackDeadlineUtc: z.string().datetime().nullable().optional(),
  assignments: z
    .array(
      z.object({
        interviewerId: z.string().uuid(),
        role: interviewerRoleEnum.default('PANEL'),
      }),
    )
    .min(1),
});

export const rescheduleInterviewSchema = z.object({
  scheduledStartUtc: z.string().datetime(),
  scheduledEndUtc: z.string().datetime(),
  meetingLink: z.string().trim().url().nullable().optional(),
  location: z.string().trim().max(255).nullable().optional(),
  instructions: z.string().trim().max(4000).nullable().optional(),
});

export const cancelInterviewSchema = z.object({
  reason: z.string().trim().min(2).max(1000),
});

// ─── Evaluations ──────────────────────────────────────────────────────────────

export const submitEvaluationSchema = z.object({
  ratings: z
    .array(
      z.object({
        area: z.string().trim().min(1).max(120),
        weightPercent: z.coerce.number().min(1).max(100),
        score: z.coerce.number().int().min(1).max(5),
      }),
    )
    .min(1),
  strengths: z.string().trim().max(4000).nullable().optional(),
  improvements: z.string().trim().max(4000).nullable().optional(),
  evidence: z.string().trim().max(4000).nullable().optional(),
  recommendation: recommendationEnum,
  comments: z.string().trim().max(4000).nullable().optional(),
});

// ─── Question Bank ────────────────────────────────────────────────────────────

export const listQuestionsQuerySchema = z.object({
  category: z.string().trim().optional(),
  skill: z.string().trim().optional(),
  difficulty: difficultyEnum.optional(),
  search: z.string().trim().optional(),
});

export const createQuestionSchema = z.object({
  question: z.string().trim().min(5).max(2000),
  category: z.string().trim().min(2).max(80),
  skill: z.string().trim().min(1).max(80),
  difficulty: difficultyEnum.default('INTERMEDIATE'),
  expectedAnswer: z.string().trim().max(4000).nullable().optional(),
  evaluationCriteria: z.string().trim().max(2000).nullable().optional(),
  suggestedMinutes: z.coerce.number().int().min(1).max(120).default(5),
  departmentId: z.string().uuid().nullable().optional(),
  designationId: z.string().uuid().nullable().optional(),
});

export type CreateInterviewerDto = z.infer<typeof createInterviewerSchema>;
export type UpsertPlatformConfigDto = z.infer<typeof upsertPlatformConfigSchema>;
export type CreateEvaluationTemplateDto = z.infer<typeof createEvaluationTemplateSchema>;
export type ListInterviewsQueryDto = z.infer<typeof listInterviewsQuerySchema>;
export type ScheduleInterviewDto = z.infer<typeof scheduleInterviewSchema>;
export type RescheduleInterviewDto = z.infer<typeof rescheduleInterviewSchema>;
export type CancelInterviewDto = z.infer<typeof cancelInterviewSchema>;
export type SubmitEvaluationDto = z.infer<typeof submitEvaluationSchema>;
export type ListQuestionsQueryDto = z.infer<typeof listQuestionsQuerySchema>;
export type CreateQuestionDto = z.infer<typeof createQuestionSchema>;
