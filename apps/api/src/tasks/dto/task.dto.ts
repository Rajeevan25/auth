import {
  RecurrenceFrequency,
  TaskDependencyType,
  TaskStatus,
  WorkflowScope,
  WorkPriority,
} from '@prisma/client';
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

const optionalHours = z.preprocess(
  (val) => (val === '' ? null : val),
  z.number({ coerce: true }).min(0).max(10000).nullable().optional(),
);

export const listTasksQuerySchema = z.object({
  projectId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  assigneeId: z.string().uuid().optional(),
  reviewerId: z.string().uuid().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(WorkPriority).optional(),
  labelId: z.string().uuid().optional(),
  parentOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  overdueOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  scope: z
    .enum(['all', 'assigned', 'collaborating', 'watching', 'reviewing'])
    .optional()
    .default('all'),
  search: z.string().trim().optional(),
});

export const createTaskSchema = z.object({
  projectId: z.string().uuid('Project is required'),
  teamId: optionalUuid('teamId'),
  parentTaskId: optionalUuid('parentTaskId'),
  taskCode: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((v) => v.toUpperCase())
    .optional(),
  name: z.string().trim().min(2, 'Task title must be at least 2 characters').max(200),
  description: optionalNullableString(4000),
  assigneeId: optionalUuid('assigneeId'),
  reviewerId: optionalUuid('reviewerId'),
  collaboratorIds: z.array(z.string().uuid()).optional().default([]),
  watcherIds: z.array(z.string().uuid()).optional().default([]),
  labelIds: z.array(z.string().uuid()).optional().default([]),
  acceptanceCriteria: optionalNullableString(4000),
  priority: z.nativeEnum(WorkPriority).optional().default(WorkPriority.MEDIUM),
  status: z.nativeEnum(TaskStatus).optional().default(TaskStatus.READY),
  startDate: optionalDateString,
  dueDate: optionalDateString,
  estimatedHours: optionalHours,
  isBillable: z.boolean().optional().default(true),
});

export const updateTaskSchema = z.object({
  teamId: optionalUuid('teamId'),
  name: z.string().trim().min(2).max(200).optional(),
  description: optionalNullableString(4000),
  acceptanceCriteria: optionalNullableString(4000),
  priority: z.nativeEnum(WorkPriority).optional(),
  startDate: optionalDateString,
  dueDate: optionalDateString,
  estimatedHours: optionalHours,
  actualHours: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.number({ coerce: true }).min(0).max(10000).optional(),
  ),
  progressPercent: z.coerce.number().int().min(0).max(100).optional(),
  labelIds: z.array(z.string().uuid()).optional(),
  isBillable: z.boolean().optional(),
});

export const assignTaskSchema = z.object({
  assigneeId: optionalUuid('assigneeId'),
  reviewerId: optionalUuid('reviewerId'),
  collaboratorIds: z.array(z.string().uuid()).optional(),
  watcherIds: z.array(z.string().uuid()).optional(),
  comment: optionalNullableString(1000),
});

export const transitionTaskSchema = z.object({
  toStatus: z.nativeEnum(TaskStatus),
  comment: optionalNullableString(2000),
  isOverride: z.boolean().optional(),
});

export const moveTaskSchema = z.object({
  toStatus: z.nativeEnum(TaskStatus).optional(),
  toColumnId: z.string().uuid().optional(),
  beforeId: z.string().uuid().nullable().optional(),
  afterId: z.string().uuid().nullable().optional(),
  version: z.coerce.number().int().min(1).optional(),
  comment: optionalNullableString(2000),
  isOverride: z.boolean().optional(),
});

export const requestReviewSchema = z.object({
  reviewerId: optionalUuid('reviewerId'),
  comment: optionalNullableString(2000),
});

export const decideReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REWORK', 'CHANGES_REQUESTED', 'REJECT']),
  comment: optionalNullableString(2000),
});

export const addDependencySchema = z.object({
  dependsOnTaskId: z.string().uuid('Blocking task is required'),
  type: z.nativeEnum(TaskDependencyType).optional().default(TaskDependencyType.BLOCKS),
});

export const upsertRecurrenceSchema = z.object({
  frequency: z.nativeEnum(RecurrenceFrequency),
  interval: z.coerce.number().int().min(1).max(52).optional().default(1),
  daysOfWeek: z.array(z.coerce.number().int().min(1).max(7)).optional().default([]),
  dayOfMonth: z.preprocess(
    (val) => (val === '' ? null : val),
    z.number({ coerce: true }).int().min(1).max(31).nullable().optional(),
  ),
  endDate: optionalDateString,
  maxOccurrences: z.preprocess(
    (val) => (val === '' ? null : val),
    z.number({ coerce: true }).int().min(1).max(500).nullable().optional(),
  ),
  isActive: z.boolean().optional().default(true),
});

export const createTaskCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(3000),
  isReviewNote: z.boolean().optional().default(false),
});

export const uploadTaskAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  contentBase64: z.string().min(1, 'File content is required'),
});

export const createWorkLabelSchema = z.object({
  projectId: optionalUuid('projectId'),
  name: z.string().trim().min(1).max(50),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex color like #2563eb')
    .optional()
    .default('#6366f1'),
});

export const workflowRulesQuerySchema = z.object({
  projectId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
});

export const upsertWorkflowRulesSchema = z.object({
  scope: z.nativeEnum(WorkflowScope),
  scopeId: z.string().trim().min(1).max(64),
  rules: z
    .array(
      z.object({
        fromStatus: z.nativeEnum(TaskStatus),
        toStatus: z.nativeEnum(TaskStatus),
        allowedActors: z.array(z.string().trim().min(1)).min(1),
        requiresComment: z.boolean().default(false),
        requiresReviewer: z.boolean().default(false),
        isActive: z.boolean().default(true),
      }),
    )
    .min(1),
});

export const createChecklistSchema = z.object({
  title: z.string().trim().min(1).max(200),
  items: z.array(z.string().trim().min(1).max(300)).optional().default([]),
});

export const createChecklistItemSchema = z.object({
  label: z.string().trim().min(1).max(300),
});

export const toggleChecklistItemSchema = z.object({
  isCompleted: z.boolean(),
});

export const createTaskTemplateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: optionalNullableString(2000),
  departmentId: optionalUuid('departmentId'),
  projectId: optionalUuid('projectId'),
  defaultPriority: z.nativeEnum(WorkPriority).optional().default(WorkPriority.MEDIUM),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(200),
        description: optionalNullableString(2000),
        acceptanceCriteria: optionalNullableString(2000),
        estimatedHours: optionalHours,
        isSubtask: z.boolean().optional().default(false),
        checklistItems: z.array(z.string().trim().min(1).max(200)).optional().default([]),
      }),
    )
    .min(1),
});

export const instantiateTaskTemplateSchema = z.object({
  projectId: z.string().uuid('Project is required'),
  teamId: optionalUuid('teamId'),
  assigneeId: optionalUuid('assigneeId'),
  reviewerId: optionalUuid('reviewerId'),
});

export type ListTasksQueryDto = z.infer<typeof listTasksQuerySchema>;
export type CreateTaskDto = z.infer<typeof createTaskSchema>;
export type UpdateTaskDto = z.infer<typeof updateTaskSchema>;
export type AssignTaskDto = z.infer<typeof assignTaskSchema>;
export type TransitionTaskDto = z.infer<typeof transitionTaskSchema>;
export type MoveTaskDto = z.infer<typeof moveTaskSchema>;
export type RequestReviewDto = z.infer<typeof requestReviewSchema>;
export type DecideReviewDto = z.infer<typeof decideReviewSchema>;
export type AddDependencyDto = z.infer<typeof addDependencySchema>;
export type UpsertRecurrenceDto = z.infer<typeof upsertRecurrenceSchema>;
export type CreateTaskCommentDto = z.infer<typeof createTaskCommentSchema>;
export type UploadTaskAttachmentDto = z.infer<typeof uploadTaskAttachmentSchema>;
export type CreateWorkLabelDto = z.infer<typeof createWorkLabelSchema>;
export type WorkflowRulesQueryDto = z.infer<typeof workflowRulesQuerySchema>;
export type UpsertWorkflowRulesDto = z.infer<typeof upsertWorkflowRulesSchema>;
export type CreateChecklistDto = z.infer<typeof createChecklistSchema>;
export type CreateChecklistItemDto = z.infer<typeof createChecklistItemSchema>;
export type ToggleChecklistItemDto = z.infer<typeof toggleChecklistItemSchema>;
export type CreateTaskTemplateDto = z.infer<typeof createTaskTemplateSchema>;
export type InstantiateTaskTemplateDto = z.infer<typeof instantiateTaskTemplateSchema>;
