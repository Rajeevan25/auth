import { PermissionScope } from '@prisma/client';
import { z } from 'zod';

export const permissionAssignmentSchema = z.object({
  key: z.string().trim().min(1),
  scope: z.nativeEnum(PermissionScope).default(PermissionScope.ALL),
});

export const createCustomRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Role code must be at least 2 characters')
    .max(50, 'Role code must be at most 50 characters'),
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(80, 'Role name must be at most 80 characters'),
  description: z.string().trim().max(300).optional().nullable(),
  color: z.string().trim().max(40).optional().nullable(),
  level: z.coerce.number().int().min(1).max(99).optional(),
  isActive: z.boolean().optional(),
  permissions: z.array(permissionAssignmentSchema).optional(),
  permissionKeys: z.array(z.string()).optional(),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  color: z.string().trim().max(40).optional().nullable(),
  level: z.coerce.number().int().min(1).max(99).optional(),
});

export const updateRoleStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateRolePermissionsSchema = z
  .object({
    permissions: z.array(permissionAssignmentSchema).optional(),
    permissionKeys: z.array(z.string()).optional(),
  })
  .refine(
    (d) => Array.isArray(d.permissions) || Array.isArray(d.permissionKeys),
    'Either permissions or permissionKeys is required',
  );

export const cloneRoleSchema = z.object({
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().nullable(),
  color: z.string().trim().max(40).optional().nullable(),
  level: z.coerce.number().int().min(1).max(99).optional(),
});

export const roleMemberAssignmentSchema = z.object({
  userId: z.string().uuid(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
  reason: z.string().trim().max(250).optional().nullable(),
});

export const setRoleUsersSchema = z.object({
  assignments: z.array(roleMemberAssignmentSchema),
});

export const setUserCustomRolesSchema = z.object({
  assignments: z.array(
    z.object({
      roleId: z.string().uuid(),
      expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
      reason: z.string().trim().max(250).optional().nullable(),
    }),
  ),
});

export type CreateCustomRoleDto = z.infer<typeof createCustomRoleSchema>;
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
export type UpdateRoleStatusDto = z.infer<typeof updateRoleStatusSchema>;
export type UpdateRolePermissionsDto = z.infer<typeof updateRolePermissionsSchema>;
export type CloneRoleDto = z.infer<typeof cloneRoleSchema>;
export type SetRoleUsersDto = z.infer<typeof setRoleUsersSchema>;
export type SetUserCustomRolesDto = z.infer<typeof setUserCustomRolesSchema>;
