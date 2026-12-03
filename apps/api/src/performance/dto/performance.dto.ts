import { z } from 'zod';

export const performanceLevelSchema = z.enum([
  'COMPANY',
  'DEPARTMENT',
  'PROJECT',
  'TEAM',
  'EMPLOYEE',
]);

export const performanceCycleTypeSchema = z.enum([
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'ANNUALLY',
  'PROBATION',
  'PROJECT_BASED',
  'AD_HOC',
]);

export const performanceCycleStatusSchema = z.enum([
  'DRAFT',
  'ACTIVE',
  'CALIBRATION',
  'CLOSED',
]);

export const goalStatusSchema = z.enum([
  'NOT_STARTED',
  'ON_TRACK',
  'AT_RISK',
  'OFF_TRACK',
  'COMPLETED',
  'CANCELLED',
]);

export const kpiMeasurementTypeSchema = z.enum([
  'NUMBER',
  'PERCENTAGE',
  'CURRENCY',
  'DURATION',
  'RATING',
  'BOOLEAN',
  'MILESTONE',
]);

export const kpiDirectionSchema = z.enum([
  'HIGHER_IS_BETTER',
  'LOWER_IS_BETTER',
  'TARGET_EXACT',
]);

export const kpiFrequencySchema = z.enum([
  'WEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'ANNUALLY',
]);

export const kpiStatusSchema = z.enum([
  'ON_TRACK',
  'AT_RISK',
  'OFF_TRACK',
  'COMPLETED',
]);

export const kpiDataSourceSchema = z.enum([
  'MANUAL',
  'TASK_MANAGEMENT',
  'PROJECT_MILESTONES',
  'PROJECT_BUDGET',
  'TIMESHEET',
  'ATTENDANCE',
  'LEAVE',
  'PAYROLL',
  'FEEDBACK_360',
]);

export const createCycleSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  cycleType: performanceCycleTypeSchema.default('QUARTERLY'),
  status: performanceCycleStatusSchema.default('DRAFT'),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  selfReviewDeadline: z.string().optional().nullable(),
  managerReviewDeadline: z.string().optional().nullable(),
  calibrationDeadline: z.string().optional().nullable(),
  projectId: z.string().uuid().optional().nullable(),
});

export const updateCycleSchema = createCycleSchema.partial();

export const createGoalSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  level: performanceLevelSchema,
  status: goalStatusSchema.default('NOT_STARTED'),
  weight: z.number().min(0).max(100).default(100),
  targetDate: z.string().optional().nullable(),
  cycleId: z.string().uuid().optional().nullable(),
  parentGoalId: z.string().uuid().optional().nullable(),
  employeeId: z.string().uuid().optional().nullable(),
  teamId: z.string().uuid().optional().nullable(),
  projectId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
});

export const updateGoalSchema = createGoalSchema.partial().extend({
  progressPercent: z.number().min(0).max(100).optional(),
});

export const listGoalsQuerySchema = z.object({
  level: performanceLevelSchema.optional(),
  cycleId: z.string().uuid().optional(),
  status: goalStatusSchema.optional(),
  employeeId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  search: z.string().trim().optional(),
});

export const createKpiSchema = z.object({
  goalId: z.string().uuid(),
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  measurementType: kpiMeasurementTypeSchema.default('PERCENTAGE'),
  direction: kpiDirectionSchema.default('HIGHER_IS_BETTER'),
  unit: z.string().trim().max(32).optional().nullable(),
  targetValue: z.number(),
  actualValue: z.number().default(0),
  weight: z.number().min(0).max(100).default(20),
  frequency: kpiFrequencySchema.default('MONTHLY'),
  dataSource: kpiDataSourceSchema.default('MANUAL'),
  periodLabel: z.string().trim().max(60).optional().nullable(),
  ownerId: z.string().uuid().optional().nullable(),
});

export const updateKpiSchema = createKpiSchema.omit({ goalId: true }).partial();

export const listKpisQuerySchema = z.object({
  goalId: z.string().uuid().optional(),
  level: performanceLevelSchema.optional(),
  cycleId: z.string().uuid().optional(),
  status: kpiStatusSchema.optional(),
  ownerId: z.string().uuid().optional(),
  search: z.string().trim().optional(),
});

export const recordKpiEntrySchema = z.object({
  value: z.number(),
  note: z.string().trim().max(500).optional().nullable(),
});

export const createKpiTemplateSchema = z.object({
  designationId: z.string().uuid().optional().nullable(),
  roleName: z.string().trim().max(120).optional().nullable(),
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  measurementType: kpiMeasurementTypeSchema.default('PERCENTAGE'),
  direction: kpiDirectionSchema.default('HIGHER_IS_BETTER'),
  unit: z.string().trim().max(32).optional().nullable(),
  defaultTarget: z.number(),
  defaultWeight: z.number().min(0).max(100).default(20),
  frequency: kpiFrequencySchema.default('MONTHLY'),
  dataSource: kpiDataSourceSchema.default('MANUAL'),
});

export type CreateCycleDto = z.infer<typeof createCycleSchema>;
export type UpdateCycleDto = z.infer<typeof updateCycleSchema>;
export type CreateGoalDto = z.infer<typeof createGoalSchema>;
export type UpdateGoalDto = z.infer<typeof updateGoalSchema>;
export type ListGoalsQueryDto = z.infer<typeof listGoalsQuerySchema>;
export type CreateKpiDto = z.infer<typeof createKpiSchema>;
export type UpdateKpiDto = z.infer<typeof updateKpiSchema>;
export type ListKpisQueryDto = z.infer<typeof listKpisQuerySchema>;
export type RecordKpiEntryDto = z.infer<typeof recordKpiEntrySchema>;
export type CreateKpiTemplateDto = z.infer<typeof createKpiTemplateSchema>;

// ─── Phase 2: 8-Dimension Reviews, 360 Feedback & Recognition ─────────────────
export const assessmentDimensionSchema = z.enum([
  'GOALS_KPI',
  'QUALITY',
  'PRODUCTIVITY',
  'COMPETENCIES',
  'COLLABORATION',
  'OWNERSHIP',
  'DEVELOPMENT',
  'VALUES_CONDUCT',
]);

export const createReviewSchema = z.object({
  cycleId: z.string().uuid(),
  revieweeId: z.string().uuid().optional(),
  reviewerId: z.string().uuid().optional(),
});

export const dimensionInputSchema = z.object({
  dimension: assessmentDimensionSchema,
  score: z.number().min(1).max(5),
  comment: z.string().trim().max(1500).optional().nullable(),
});

export const submitSelfAssessmentSchema = z.object({
  selfSummary: z.string().trim().max(3000).optional().nullable(),
  dimensions: z.array(dimensionInputSchema).min(1).max(8),
});

export const submitManagerReviewSchema = z.object({
  managerSummary: z.string().trim().max(3000).optional().nullable(),
  dimensions: z.array(dimensionInputSchema).min(1).max(8),
});

export const requestFeedbackSchema = z.object({
  cycleId: z.string().uuid().optional().nullable(),
  subjectUserId: z.string().uuid(),
  reviewerId: z.string().uuid(),
  relationship: z
    .enum(['PEER', 'MANAGER', 'DIRECT_REPORT', 'CROSS_TEAM', 'STAKEHOLDER'])
    .default('PEER'),
  isAnonymous: z.boolean().default(true),
  prompt: z.string().trim().max(1000).optional().nullable(),
});

export const submitFeedbackSchema = z.object({
  overallRating: z.number().min(1).max(5),
  strengths: z.string().trim().min(2).max(2000),
  improvements: z.string().trim().max(2000).optional().nullable(),
  comments: z.string().trim().max(2000).optional().nullable(),
});

export const createRecognitionSchema = z.object({
  recipientId: z.string().uuid(),
  badge: z.string().trim().min(2).max(60).default('STAR_PERFORMER'),
  category: z.string().trim().min(2).max(60).default('EXCELLENCE'),
  message: z.string().trim().min(2).max(1500),
  goalId: z.string().uuid().optional().nullable(),
  isPublic: z.boolean().default(true),
});

export type CreateReviewDto = z.infer<typeof createReviewSchema>;
export type SubmitSelfAssessmentDto = z.infer<typeof submitSelfAssessmentSchema>;
export type SubmitManagerReviewDto = z.infer<typeof submitManagerReviewSchema>;
export type RequestFeedbackDto = z.infer<typeof requestFeedbackSchema>;
export type SubmitFeedbackDto = z.infer<typeof submitFeedbackSchema>;
export type CreateRecognitionDto = z.infer<typeof createRecognitionSchema>;

// ─── Phase 4: Competencies, Development Plans, PIP & Calibration ──────────────
export const createCompetencySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  category: z
    .enum(['TECHNICAL', 'LEADERSHIP', 'BEHAVIORAL', 'DOMAIN'])
    .default('TECHNICAL'),
});

export const assessCompetencySchema = z.object({
  competencyId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  currentLevel: z.number().int().min(1).max(5),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createDevelopmentPlanSchema = z.object({
  userId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(180),
  careerGoal: z.string().trim().max(1000).optional().nullable(),
});

export const createDevelopmentActionSchema = z.object({
  title: z.string().trim().min(2).max(200),
  actionType: z.string().trim().min(2).max(60).default('TRAINING'),
  dueDate: z.string().optional().nullable(),
});

export const updateDevelopmentActionSchema = z.object({
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
});

export const createPipSchema = z.object({
  employeeId: z.string().uuid(),
  cycleId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(180),
  reason: z.string().trim().min(2).max(2000),
  goalsSummary: z.string().trim().max(2000).optional().nullable(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
});

export const createPipCheckInSchema = z.object({
  notes: z.string().trim().min(2).max(1500),
  progressStatus: z.string().trim().min(2).max(60).default('ON_TRACK'),
});

export const updatePipStatusSchema = z.object({
  status: z.enum([
    'ACTIVE',
    'EXTENDED',
    'COMPLETED_SUCCESS',
    'FAILED',
    'CANCELLED',
  ]),
  outcomeNotes: z.string().trim().max(1500).optional().nullable(),
});

export const calibrateReviewSchema = z.object({
  calibratedScore: z.number().min(1).max(5),
});

export type CreateCompetencyDto = z.infer<typeof createCompetencySchema>;
export type AssessCompetencyDto = z.infer<typeof assessCompetencySchema>;
export type CreateDevelopmentPlanDto = z.infer<typeof createDevelopmentPlanSchema>;
export type CreateDevelopmentActionDto = z.infer<typeof createDevelopmentActionSchema>;
export type UpdateDevelopmentActionDto = z.infer<typeof updateDevelopmentActionSchema>;
export type CreatePipDto = z.infer<typeof createPipSchema>;
export type CreatePipCheckInDto = z.infer<typeof createPipCheckInSchema>;
export type UpdatePipStatusDto = z.infer<typeof updatePipStatusSchema>;
export type CalibrateReviewDto = z.infer<typeof calibrateReviewSchema>;
