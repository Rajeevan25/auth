import { z } from 'zod';

export const DESIGNATION_CATEGORY_VALUES = [
  'EXECUTIVE',
  'MANAGEMENT',
  'HR',
  'FINANCE',
  'OPERATIONS',
  'TECHNICAL',
  'SALES',
  'SUPPORT',
  'GENERAL',
] as const;

export const DESIGNATION_TRACK_VALUES = [
  'INDIVIDUAL_CONTRIBUTOR',
  'MANAGEMENT',
  'EXECUTIVE',
] as const;

export const createDesignationSchema = z.object({
  name: z.string().trim().min(2, 'Designation name must be at least 2 characters').max(80),
  code: z
    .string()
    .trim()
    .min(2, 'Designation code must be at least 2 characters')
    .max(30)
    .transform((v) => v.toUpperCase().replace(/[\s-]+/g, '_')),
  level: z.coerce.number().int().min(0).max(20).default(1),
  leaveQuota: z.coerce.number().int().min(0).max(365).default(18),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.enum(DESIGNATION_CATEGORY_VALUES).default('GENERAL'),
  track: z.enum(DESIGNATION_TRACK_VALUES).default('INDIVIDUAL_CONTRIBUTOR'),
  departmentId: z.string().uuid().optional().nullable(),
  wfhEligible: z.boolean().default(true),
  defaultRoleCode: z
    .string()
    .trim()
    .max(50)
    .transform((v) => (v === '' ? null : v.toUpperCase()))
    .optional()
    .nullable(),
});

export const updateDesignationSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((v) => v.toUpperCase().replace(/[\s-]+/g, '_'))
    .optional(),
  level: z.coerce.number().int().min(0).max(20).optional(),
  leaveQuota: z.coerce.number().int().min(0).max(365).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.enum(DESIGNATION_CATEGORY_VALUES).optional(),
  track: z.enum(DESIGNATION_TRACK_VALUES).optional(),
  departmentId: z.string().uuid().optional().nullable(),
  wfhEligible: z.boolean().optional(),
  defaultRoleCode: z
    .string()
    .trim()
    .max(50)
    .transform((v) => (v === '' ? null : v.toUpperCase()))
    .optional()
    .nullable(),
  isActive: z.boolean().optional(),
});

export const listDesignationsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.enum(DESIGNATION_CATEGORY_VALUES).optional(),
  track: z.enum(DESIGNATION_TRACK_VALUES).optional(),
  departmentId: z.string().uuid().optional(),
  isPreset: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const updateDesignationPackStatusSchema = z
  .object({
    packId: z.string().trim().min(1).optional(),
    designationIds: z.array(z.string().uuid()).min(1).optional(),
    isActive: z.boolean(),
  })
  .refine(
    (d) => Boolean(d.packId) || (Array.isArray(d.designationIds) && d.designationIds.length > 0),
    'Either packId or designationIds is required',
  );

export type CreateDesignationDto = z.infer<typeof createDesignationSchema>;
export type UpdateDesignationDto = z.infer<typeof updateDesignationSchema>;
export type ListDesignationsQueryDto = z.infer<typeof listDesignationsQuerySchema>;
export type UpdateDesignationPackStatusDto = z.infer<typeof updateDesignationPackStatusSchema>;
