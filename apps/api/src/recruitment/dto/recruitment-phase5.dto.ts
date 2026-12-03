import { z } from 'zod';

const expenseCategoryEnum = z.enum([
  'JOB_BOARD',
  'AGENCY_FEE',
  'ASSESSMENT',
  'BACKGROUND_CHECK',
  'REFERRAL_BONUS',
  'ADVERTISING',
  'TRAVEL',
  'OTHER',
]);

export const createExpenseSchema = z.object({
  vacancyId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  applicationId: z.string().uuid().nullable().optional(),
  category: expenseCategoryEnum,
  description: z.string().trim().min(2).max(500),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().min(3).max(6).default('LKR'),
  incurredAt: z.string(),
});

export const listExpensesQuerySchema = z.object({
  category: expenseCategoryEnum.optional(),
  departmentId: z.string().uuid().optional(),
});

export const updateRetentionConfigSchema = z.object({
  rejectedRetentionDays: z.coerce.number().int().min(30).max(3650),
  withdrawnRetentionDays: z.coerce.number().int().min(30).max(3650),
  autoAnonymizeEnabled: z.boolean(),
});

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;
export type ListExpensesQueryDto = z.infer<typeof listExpensesQuerySchema>;
export type UpdateRetentionConfigDto = z.infer<typeof updateRetentionConfigSchema>;
