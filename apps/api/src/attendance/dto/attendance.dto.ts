import { z } from 'zod';

export const clockActionSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});
export type ClockActionDto = z.infer<typeof clockActionSchema>;

export const startBreakSchema = z.object({
  breakType: z.enum(['LUNCH', 'SHORT', 'OTHER']).default('SHORT'),
});
export type StartBreakDto = z.infer<typeof startBreakSchema>;

export const attendanceHistoryQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
    .optional(),
  limit: z.coerce.number().int().min(1).max(90).default(30),
});
export type AttendanceHistoryQueryDto = z.infer<typeof attendanceHistoryQuerySchema>;

export const createCorrectionSchema = z
  .object({
    workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid workDate (YYYY-MM-DD)'),
    requestedClockInAt: z.string().datetime().optional(),
    requestedClockOutAt: z.string().datetime().optional(),
    reason: z.string().trim().min(5, 'Please provide a brief reason').max(500),
  })
  .refine((v) => v.requestedClockInAt || v.requestedClockOutAt, {
    message: 'Provide at least a requested Clock In or Clock Out time',
  });
export type CreateCorrectionDto = z.infer<typeof createCorrectionSchema>;

export const hrDailyQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  departmentId: z.string().uuid().optional(),
  status: z.string().optional(),
  search: z.string().trim().max(100).optional(),
});
export type HrDailyQueryDto = z.infer<typeof hrDailyQuerySchema>;

export const hrMonthlyQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  departmentId: z.string().uuid().optional(),
});
export type HrMonthlyQueryDto = z.infer<typeof hrMonthlyQuerySchema>;

export const decideCorrectionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().trim().max(500).optional(),
});
export type DecideCorrectionDto = z.infer<typeof decideCorrectionSchema>;

export const decideOvertimeSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  approvedMinutes: z.coerce.number().int().min(0).max(1440).optional(),
});
export type DecideOvertimeDto = z.infer<typeof decideOvertimeSchema>;

export const approveMissedClockOutSchema = z.object({
  clockOutAt: z.string().datetime().optional(),
  comment: z.string().trim().max(500).optional(),
});
export type ApproveMissedClockOutDto = z.infer<typeof approveMissedClockOutSchema>;

export const upsertShiftSchema = z.object({
  name: z.string().trim().min(2).max(100),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  graceMinutes: z.coerce.number().int().min(0).max(180).default(15),
  standardBreakMinutes: z.coerce.number().int().min(0).max(240).default(60),
  overtimeThresholdMinutes: z.coerce.number().int().min(60).max(960).default(480),
  trackLateArrival: z.boolean().default(true),
  trackOvertime: z.boolean().default(true),
  shiftType: z
    .enum(['FIXED', 'NIGHT', 'ROTATING', 'FLEXIBLE', 'SPLIT', 'ON_CALL', 'WEEKEND', 'HOLIDAY'])
    .default('FIXED'),
  clockOutUndoMinutes: z.coerce.number().int().min(0).max(60).default(15),
  allowMultipleSessions: z.boolean().optional(),
  maxSessionGapMinutes: z.coerce.number().int().min(30).max(720).default(360),
  maxOpenShiftHours: z.coerce.number().int().min(1).max(24).nullable().optional(),
  isDefault: z.boolean().default(false),
});
export type UpsertShiftDto = z.infer<typeof upsertShiftSchema>;

export const updateUserAttendanceConfigSchema = z.object({
  requiresAttendance: z.boolean().optional(),
  shiftConfigId: z.string().uuid().nullable().optional(),
});
export type UpdateUserAttendanceConfigDto = z.infer<typeof updateUserAttendanceConfigSchema>;

export const hrReportsQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  departmentId: z.string().uuid().optional(),
});
export type HrReportsQueryDto = z.infer<typeof hrReportsQuerySchema>;
