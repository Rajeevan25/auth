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
