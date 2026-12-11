import {
  DepartmentObjectiveStatus,
  DepartmentRequestStatus,
  DepartmentRequestType,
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

const optionalBudget = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : val),
  z.number({ coerce: true }).min(0, 'Budget must be >= 0').max(999999999999).nullable().optional(),
);

const optionalDateString = z.preprocess(
  emptyToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .nullable()
    .optional(),
);

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(80),
  code: z
    .string()
    .trim()
    .min(2, 'Department code must be at least 2 characters')
    .max(20)
    .transform((v) => v.toUpperCase()),
  description: optionalNullableString(500),
  headId: optionalUuid('headId'),
  parentDepartmentId: optionalUuid('parentDepartmentId'),
  budget: z.preprocess(
    emptyToNull,
    z.number({ coerce: true }).min(0, 'Budget must be >= 0').max(999999999999).nullable().optional(),
  ),
  budgetCurrency: z
    .string()
    .trim()
    .min(3)
    .max(6)
    .transform((v) => v.toUpperCase())
    .optional(),
  branchLocation: optionalNullableString(120),
  costCenter: optionalNullableString(50),
  objectivesSummary: optionalNullableString(1000),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .transform((v) => v.toUpperCase())
    .optional(),
  description: optionalNullableString(500),
  headId: optionalUuid('headId'),
  parentDepartmentId: optionalUuid('parentDepartmentId'),
  budget: z.preprocess(
    (val) => (val === '' ? null : val),
    z.number({ coerce: true }).min(0, 'Budget must be >= 0').max(999999999999).nullable().optional(),
  ),
  budgetCurrency: z
    .string()
    .trim()
    .min(3)
    .max(6)
    .transform((v) => v.toUpperCase())
    .optional(),
  branchLocation: optionalNullableString(120),
  costCenter: optionalNullableString(50),
  objectivesSummary: optionalNullableString(1000),
  isActive: z.boolean().optional(),
});

export const listDepartmentsQuerySchema = z.object({
  search: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createDepartmentObjectiveSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: optionalNullableString(1000),
  status: z.nativeEnum(DepartmentObjectiveStatus).optional().default(DepartmentObjectiveStatus.NOT_STARTED),
  progressPercent: z.coerce.number().int().min(0).max(100).optional().default(0),
  targetDate: optionalDateString,
  ownerId: optionalUuid('ownerId'),
});

export const updateDepartmentObjectiveSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160).optional(),
  description: optionalNullableString(1000),
  status: z.nativeEnum(DepartmentObjectiveStatus).optional(),
  progressPercent: z.coerce.number().int().min(0).max(100).optional(),
  targetDate: optionalDateString,
  ownerId: optionalUuid('ownerId'),
});

export const createDepartmentRequestSchema = z.object({
  projectId: optionalUuid('projectId'),
  type: z.nativeEnum(DepartmentRequestType).optional().default(DepartmentRequestType.GENERAL),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: optionalNullableString(1500),
  requestedAmount: optionalBudget,
});

export const listDepartmentRequestsQuerySchema = z.object({
  status: z.nativeEnum(DepartmentRequestStatus).optional(),
});

export const decideDepartmentRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewComment: z.string().trim().max(1000).optional(),
});

export const assignProjectManagerSchema = z.object({
  projectManagerId: z.string().uuid('Invalid projectManagerId UUID'),
});

export const decideProjectApprovalSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().trim().max(1000).optional(),
});

export const assignDepartmentLeadershipSchema = z.object({
  userId: z.string().uuid('Invalid userId UUID'),
  role: z.enum(['DEPT_HEAD', 'DEPT_DEPUTY', 'DEPT_COORDINATOR', 'DEPT_ADMIN']),
  delegatedPerms: z.array(z.string().trim().min(1)).optional().default([]),
  reason: optionalNullableString(500),
});

export const listDepartmentMembersQuerySchema = z.object({
  tab: z
    .enum([
      'all',
      'active',
      'on_leave',
      'new_joiners',
      'managers',
      'team_leaders',
      'unassigned',
    ])
    .optional()
    .default('all'),
});

export const departmentCalendarQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const createDepartmentAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(4000),
  isPinned: z.boolean().optional().default(false),
});

export type CreateDepartmentDto = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentDto = z.infer<typeof updateDepartmentSchema>;
export type ListDepartmentsQueryDto = z.infer<typeof listDepartmentsQuerySchema>;
export type CreateDepartmentObjectiveDto = z.infer<typeof createDepartmentObjectiveSchema>;
export type UpdateDepartmentObjectiveDto = z.infer<typeof updateDepartmentObjectiveSchema>;
export type CreateDepartmentRequestDto = z.infer<typeof createDepartmentRequestSchema>;
export type ListDepartmentRequestsQueryDto = z.infer<typeof listDepartmentRequestsQuerySchema>;
export type DecideDepartmentRequestDto = z.infer<typeof decideDepartmentRequestSchema>;
export type AssignProjectManagerDto = z.infer<typeof assignProjectManagerSchema>;
export type DecideProjectApprovalDto = z.infer<typeof decideProjectApprovalSchema>;
export type AssignDepartmentLeadershipDto = z.infer<typeof assignDepartmentLeadershipSchema>;
export type ListDepartmentMembersQueryDto = z.infer<typeof listDepartmentMembersQuerySchema>;
export type DepartmentCalendarQueryDto = z.infer<typeof departmentCalendarQuerySchema>;
export type CreateDepartmentAnnouncementDto = z.infer<typeof createDepartmentAnnouncementSchema>;
