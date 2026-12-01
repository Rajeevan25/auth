import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const weekQuerySchema = z.object({
  weekStart: z.string().regex(dateRegex, 'Invalid weekStart (YYYY-MM-DD)').optional(),
});
export type WeekQueryDto = z.infer<typeof weekQuerySchema>;

export const createTimeEntrySchema = z.object({
  projectId: z.string().uuid('Invalid projectId'),
  taskId: z.string().uuid('Invalid taskId'),
  workDate: z.string().regex(dateRegex, 'Invalid workDate (YYYY-MM-DD)'),
  startTime: z.string().regex(timeRegex, 'Invalid startTime (HH:mm)'),
  endTime: z.string().regex(timeRegex, 'Invalid endTime (HH:mm)'),
  breakMinutes: z.coerce.number().int().min(0).max(480).default(0),
  isBillable: z.boolean().default(true),
  description: z.string().trim().max(1000).optional(),
});
export type CreateTimeEntryDto = z.infer<typeof createTimeEntrySchema>;

export const updateTimeEntrySchema = createTimeEntrySchema.partial();
export type UpdateTimeEntryDto = z.infer<typeof updateTimeEntrySchema>;

export const calendarQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Invalid month (YYYY-MM)')
    .optional(),
});
export type CalendarQueryDto = z.infer<typeof calendarQuerySchema>;

export const timesheetHistoryQuerySchema = z.object({
  status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RETURNED']).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type TimesheetHistoryQueryDto = z.infer<typeof timesheetHistoryQuerySchema>;

export const submitTimesheetSchema = z.object({
  timesheetId: z.string().uuid('Invalid timesheetId'),
  comment: z.string().trim().max(500).optional(),
});
export type SubmitTimesheetDto = z.infer<typeof submitTimesheetSchema>;

export const decideTimesheetSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'RETURNED']),
    comment: z.string().trim().max(500).optional(),
  })
  .refine(
    (val) => val.decision === 'APPROVED' || (val.comment && val.comment.length > 0),
    { message: 'A comment is required when rejecting or returning a timesheet', path: ['comment'] },
  );
export type DecideTimesheetDto = z.infer<typeof decideTimesheetSchema>;
