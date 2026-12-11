import { RagStatus, TeamStatus } from '@prisma/client';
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

export const listTeamsQuerySchema = z.object({
  projectId: z.string().uuid().optional(),
  status: z.nativeEnum(TeamStatus).optional(),
  scope: z.enum(['all', 'headed', 'mine']).optional().default('all'),
  search: z.string().trim().optional(),
});

export const createTeamSchema = z.object({
  projectId: z.string().uuid('Project is required'),
  name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Team code must be at least 2 characters')
    .max(25)
    .transform((v) => v.toUpperCase()),
  description: optionalNullableString(1000),
  headId: optionalUuid('headId'),
  status: z.nativeEnum(TeamStatus).optional().default(TeamStatus.ACTIVE),
  objectives: optionalNullableString(1000),
  weeklyCapacityHours: z.coerce.number().min(1).max(2000).optional().default(40),
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(25)
    .transform((v) => v.toUpperCase())
    .optional(),
  description: optionalNullableString(1000),
  status: z.nativeEnum(TeamStatus).optional(),
  objectives: optionalNullableString(1000),
  weeklyCapacityHours: z.coerce.number().min(1).max(2000).optional(),
  allowMemberSubtaskDelegation: z.boolean().optional(),
});

export const assignTeamHeadSchema = z.object({
  headId: z.string().uuid('Invalid headId UUID').nullable(),
});

export const assignTeamLeadershipSchema = z.object({
  userId: z.string().uuid('Invalid userId UUID'),
  role: z.enum(['TEAM_LEADER', 'TEAM_SUB_LEADER']),
  delegatedPerms: z.array(z.string().trim().min(1)).optional().default([]),
  reason: optionalNullableString(500),
});

export const upsertTeamBoardColumnsSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  columns: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        mappedStatus: z.enum([
          'BACKLOG',
          'READY',
          'IN_PROGRESS',
          'BLOCKED',
          'IN_REVIEW',
          'CHANGES_REQUESTED',
          'APPROVED',
          'ON_HOLD',
          'CANCELLED',
        ]),
        wipLimit: z.coerce.number().int().min(1).max(200).nullable().optional(),
      }),
    )
    .min(1)
    .max(12),
});

export const addTeamMemberSchema = z.object({
  userId: z.string().uuid('User is required'),
  roleInTeam: z.string().trim().min(2).max(60).optional().default('MEMBER'),
  allocationPercent: z.coerce.number().int().min(1).max(200).optional().default(100),
  weeklyCapacityHours: z.preprocess(
    (val) => (val === '' ? null : val),
    z.number({ coerce: true }).min(1).max(168).nullable().optional(),
  ),
});

export const updateTeamMemberSchema = z.object({
  roleInTeam: z.string().trim().min(2).max(60).optional(),
  allocationPercent: z.coerce.number().int().min(1).max(200).optional(),
  weeklyCapacityHours: z.preprocess(
    (val) => (val === '' ? null : val),
    z.number({ coerce: true }).min(1).max(168).nullable().optional(),
  ),
});

export const teamTimesheetsQuerySchema = z.object({
  weekStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'weekStart must be YYYY-MM-DD')
    .optional(),
});

export const createTeamProgressReportSchema = z.object({
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'periodStart must be YYYY-MM-DD'),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'periodEnd must be YYYY-MM-DD'),
  ragStatus: z.nativeEnum(RagStatus).optional().default(RagStatus.GREEN),
  summary: z.string().trim().min(5, 'Summary must be at least 5 characters').max(2000),
  accomplishments: optionalNullableString(2000),
  blockers: optionalNullableString(2000),
  nextSteps: optionalNullableString(2000),
});

export type ListTeamsQueryDto = z.infer<typeof listTeamsQuerySchema>;
export type CreateTeamDto = z.infer<typeof createTeamSchema>;
export type UpdateTeamDto = z.infer<typeof updateTeamSchema>;
export type AssignTeamHeadDto = z.infer<typeof assignTeamHeadSchema>;
export type AddTeamMemberDto = z.infer<typeof addTeamMemberSchema>;
export type UpdateTeamMemberDto = z.infer<typeof updateTeamMemberSchema>;
export type TeamTimesheetsQueryDto = z.infer<typeof teamTimesheetsQuerySchema>;
export type CreateTeamProgressReportDto = z.infer<typeof createTeamProgressReportSchema>;
export type AssignTeamLeadershipDto = z.infer<typeof assignTeamLeadershipSchema>;
export type UpsertTeamBoardColumnsDto = z.infer<typeof upsertTeamBoardColumnsSchema>;
