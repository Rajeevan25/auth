import { MilestoneStatus, ProjectStatus, WorkPriority } from '@prisma/client';
import { z } from 'zod';

const emptyToNull = (val: unknown) => (val === '' ? null : val);

const optionalUuid = (label: string) =>
  z.preprocess(
    emptyToNull,
    z.string().uuid(`Invalid ${label} UUID`).nullable().optional(),
  );

const optionalNullableString = (max: number) =>
  z.preprocess(
    emptyToNull,
    z.string().trim().max(max).nullable().optional(),
  );

const optionalDateString = z.preprocess(
  emptyToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .nullable()
    .optional(),
);

const optionalMoney = z.preprocess(
  (val) => (val === '' ? null : val),
  z.number({ coerce: true }).min(0, 'Amount must be >= 0').max(999999999999).nullable().optional(),
);

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  priority: z.nativeEnum(WorkPriority).optional(),
  departmentId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  scope: z.enum(['all', 'mine', 'managed', 'pending_approval']).optional().default('all'),
  includeArchived: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createProjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Project code must be at least 2 characters')
    .max(25)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(160),
  description: optionalNullableString(2000),
  clientName: optionalNullableString(120),
  owningDepartmentId: z.string().uuid('Owning department is required'),
  projectManagerId: optionalUuid('projectManagerId'),
  sponsorId: optionalUuid('sponsorId'),
  participatingDepartments: z
    .array(
      z.object({
        departmentId: z.string().uuid(),
        role: z.string().trim().min(2).max(60).optional().default('CONTRIBUTING'),
      }),
    )
    .optional(),
  startDate: optionalDateString,
  targetDate: optionalDateString,
  priority: z.nativeEnum(WorkPriority).optional().default(WorkPriority.MEDIUM),
  budget: optionalMoney,
  isBillableDefault: z.boolean().optional().default(true),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: optionalNullableString(2000),
  clientName: optionalNullableString(120),
  owningDepartmentId: z.string().uuid().optional(),
  projectManagerId: optionalUuid('projectManagerId'),
  sponsorId: optionalUuid('sponsorId'),
  startDate: optionalDateString,
  targetDate: optionalDateString,
  priority: z.nativeEnum(WorkPriority).optional(),
  budget: optionalMoney,
  spentBudget: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.number({ coerce: true }).min(0).max(999999999999).optional(),
  ),
  isBillableDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const transitionProjectSchema = z.object({
  toStatus: z.nativeEnum(ProjectStatus),
  reason: optionalNullableString(1000),
  forceCompleteWithOpenWork: z.boolean().optional().default(false),
});

export const approveProjectSchema = z.object({
  reason: optionalNullableString(1000),
});

export const rejectOrCancelProjectSchema = z.object({
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(1000),
});

export const assignProjectManagerBodySchema = z.object({
  projectManagerId: z.string().uuid('Invalid projectManagerId UUID'),
});

export const upsertParticipatingDepartmentSchema = z.object({
  departmentId: z.string().uuid('Invalid departmentId UUID'),
  role: z.string().trim().min(2).max(60).optional().default('CONTRIBUTING'),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2, 'Milestone title must be at least 2 characters').max(160),
  description: optionalNullableString(1000),
  dueDate: optionalDateString,
  status: z.nativeEnum(MilestoneStatus).optional().default(MilestoneStatus.PENDING),
  ownerId: optionalUuid('ownerId'),
  orderIndex: z.coerce.number().int().min(0).max(1000).optional().default(0),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: optionalNullableString(1000),
  dueDate: optionalDateString,
  status: z.nativeEnum(MilestoneStatus).optional(),
  ownerId: optionalUuid('ownerId'),
  orderIndex: z.coerce.number().int().min(0).max(1000).optional(),
});

export const uploadProjectDocumentSchema = z.object({
  title: z.string().trim().min(2, 'Document title must be at least 2 characters').max(160),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  category: optionalNullableString(60),
  contentBase64: z.string().min(1, 'File content is required'),
});

export const upsertProjectMemberSchema = z.object({
  userId: z.string().uuid('Invalid userId UUID'),
  role: z.string().trim().min(2).max(60).optional().default('MEMBER'),
  allocationPercent: z.coerce.number().int().min(1).max(200).optional().default(100),
});

export const createProjectRiskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: optionalNullableString(2000),
  probability: z.coerce.number().int().min(1).max(5).optional().default(3),
  impact: z.coerce.number().int().min(1).max(5).optional().default(3),
  ownerId: optionalUuid('ownerId'),
  mitigationPlan: optionalNullableString(2000),
  dueDate: optionalDateString,
});

export const updateProjectRiskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: optionalNullableString(2000),
  probability: z.coerce.number().int().min(1).max(5).optional(),
  impact: z.coerce.number().int().min(1).max(5).optional(),
  ownerId: optionalUuid('ownerId'),
  mitigationPlan: optionalNullableString(2000),
  dueDate: optionalDateString,
  status: z.enum(['OPEN', 'MITIGATED', 'ACCEPTED', 'CLOSED']).optional(),
});

export const createProjectIssueSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: optionalNullableString(2000),
  severity: z.nativeEnum(WorkPriority).optional().default(WorkPriority.MEDIUM),
  ownerId: optionalUuid('ownerId'),
  relatedTaskId: optionalUuid('relatedTaskId'),
  resolutionPlan: optionalNullableString(2000),
});

export const updateProjectIssueSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: optionalNullableString(2000),
  severity: z.nativeEnum(WorkPriority).optional(),
  ownerId: optionalUuid('ownerId'),
  resolutionPlan: optionalNullableString(2000),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
});

export const createProjectBaselineSchema = z.object({
  notes: optionalNullableString(1000),
});

export const createChangeRequestSchema = z.object({
  type: z.enum(['SCOPE', 'DEADLINE', 'BUDGET', 'RESOURCE', 'DELIVERABLE', 'PRIORITY']).optional().default('SCOPE'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(2).max(4000),
  impactSummary: optionalNullableString(2000),
});

export const decideChangeRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewComment: optionalNullableString(1000),
});

export const updateClosureChecklistSchema = z.object({
  deliverablesConfirmed: z.boolean().optional(),
  criticalTasksApproved: z.boolean().optional(),
  issuesResolved: z.boolean().optional(),
  docsArchived: z.boolean().optional(),
  budgetReconciled: z.boolean().optional(),
  finalAcceptanceNote: optionalNullableString(2000),
  lessonsLearned: optionalNullableString(4000),
});

export const createProjectMeetingSchema = z.object({
  title: z.string().trim().min(2).max(200),
  scheduledAt: z.string().datetime(),
  agenda: optionalNullableString(4000),
  minutes: optionalNullableString(8000),
  decisions: optionalNullableString(4000),
  actionItems: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(200),
        ownerId: optionalUuid('ownerId'),
        dueDate: optionalDateString,
      }),
    )
    .optional()
    .default([]),
});

export const createSprintSchema = z.object({
  name: z.string().trim().min(2).max(120),
  teamId: optionalUuid('teamId'),
  goal: optionalNullableString(1000),
  startDate: optionalDateString,
  endDate: optionalDateString,
});

export const updateSprintSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  goal: optionalNullableString(1000),
  status: z.enum(['PLANNING', 'ACTIVE', 'COMPLETED', 'CANCELLED']).optional(),
  startDate: optionalDateString,
  endDate: optionalDateString,
  retrospectiveNotes: optionalNullableString(4000),
  carryOverToSprintId: optionalUuid('carryOverToSprintId'),
});

export const assignSprintTasksSchema = z.object({
  taskIds: z.array(z.string().uuid()).min(1),
});

export type ListProjectsQueryDto = z.infer<typeof listProjectsQuerySchema>;
export type CreateProjectDto = z.infer<typeof createProjectSchema>;
export type UpdateProjectDto = z.infer<typeof updateProjectSchema>;
export type TransitionProjectDto = z.infer<typeof transitionProjectSchema>;
export type ApproveProjectDto = z.infer<typeof approveProjectSchema>;
export type RejectOrCancelProjectDto = z.infer<typeof rejectOrCancelProjectSchema>;
export type AssignProjectManagerBodyDto = z.infer<typeof assignProjectManagerBodySchema>;
export type UpsertParticipatingDepartmentDto = z.infer<typeof upsertParticipatingDepartmentSchema>;
export type CreateMilestoneDto = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneDto = z.infer<typeof updateMilestoneSchema>;
export type UploadProjectDocumentDto = z.infer<typeof uploadProjectDocumentSchema>;
export type UpsertProjectMemberDto = z.infer<typeof upsertProjectMemberSchema>;
export type CreateProjectRiskDto = z.infer<typeof createProjectRiskSchema>;
export type UpdateProjectRiskDto = z.infer<typeof updateProjectRiskSchema>;
export type CreateProjectIssueDto = z.infer<typeof createProjectIssueSchema>;
export type UpdateProjectIssueDto = z.infer<typeof updateProjectIssueSchema>;
export type CreateProjectBaselineDto = z.infer<typeof createProjectBaselineSchema>;
export type CreateChangeRequestDto = z.infer<typeof createChangeRequestSchema>;
export type DecideChangeRequestDto = z.infer<typeof decideChangeRequestSchema>;
export type UpdateClosureChecklistDto = z.infer<typeof updateClosureChecklistSchema>;
export type CreateProjectMeetingDto = z.infer<typeof createProjectMeetingSchema>;
export type CreateSprintDto = z.infer<typeof createSprintSchema>;
export type UpdateSprintDto = z.infer<typeof updateSprintSchema>;
export type AssignSprintTasksDto = z.infer<typeof assignSprintTasksSchema>;
