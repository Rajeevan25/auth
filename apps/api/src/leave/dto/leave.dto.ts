import { z } from 'zod';
import {
  AccrualType,
  EmploymentType,
  LeaveDurationType,
  LeaveRequestStatus,
} from '@prisma/client';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const calculateDaysSchema = z.object({
  leaveTypeId: z.string().uuid(),
  startDate: z.string().regex(dateRegex, 'startDate must be YYYY-MM-DD'),
  endDate: z.string().regex(dateRegex, 'endDate must be YYYY-MM-DD'),
  durationType: z.nativeEnum(LeaveDurationType).default(LeaveDurationType.FULL_DAY),
  startTime: z.string().regex(timeRegex, 'startTime must be HH:MM').optional(),
  endTime: z.string().regex(timeRegex, 'endTime must be HH:MM').optional(),
  excludeRequestId: z.string().uuid().optional(),
});

export type CalculateDaysDto = z.infer<typeof calculateDaysSchema>;

export const createLeaveRequestSchema = z.object({
  leaveTypeId: z.string().uuid(),
  startDate: z.string().regex(dateRegex, 'startDate must be YYYY-MM-DD'),
  endDate: z.string().regex(dateRegex, 'endDate must be YYYY-MM-DD'),
  durationType: z.nativeEnum(LeaveDurationType).default(LeaveDurationType.FULL_DAY),
  startTime: z.string().regex(timeRegex, 'startTime must be HH:MM').optional(),
  endTime: z.string().regex(timeRegex, 'endTime must be HH:MM').optional(),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(1000),
  attachmentUrl: z.string().trim().max(500).optional(),
  attachmentName: z.string().trim().max(255).optional(),
  contactDuringLeave: z.string().trim().max(120).optional(),
  handoverEmployeeId: z.string().uuid().optional().nullable(),
  emergencyContact: z.string().trim().max(120).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export type CreateLeaveRequestDto = z.infer<typeof createLeaveRequestSchema>;

export const updateLeaveRequestSchema = z.object({
  leaveTypeId: z.string().uuid().optional(),
  startDate: z.string().regex(dateRegex, 'startDate must be YYYY-MM-DD').optional(),
  endDate: z.string().regex(dateRegex, 'endDate must be YYYY-MM-DD').optional(),
  durationType: z.nativeEnum(LeaveDurationType).optional(),
  startTime: z.string().regex(timeRegex, 'startTime must be HH:MM').optional().nullable(),
  endTime: z.string().regex(timeRegex, 'endTime must be HH:MM').optional().nullable(),
  reason: z.string().trim().min(5).max(1000).optional(),
  attachmentUrl: z.string().trim().max(500).optional().nullable(),
  attachmentName: z.string().trim().max(255).optional().nullable(),
  contactDuringLeave: z.string().trim().max(120).optional().nullable(),
  handoverEmployeeId: z.string().uuid().optional().nullable(),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
});

export type UpdateLeaveRequestDto = z.infer<typeof updateLeaveRequestSchema>;

export const listLeaveRequestsQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  status: z.nativeEnum(LeaveRequestStatus).optional(),
  leaveTypeId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListLeaveRequestsQueryDto = z.infer<typeof listLeaveRequestsQuerySchema>;

export const approvalActionSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT', 'RETURN_FOR_CORRECTION']),
    comment: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) => data.action === 'APPROVE' || (data.comment && data.comment.length >= 3),
    {
      message: 'Comment is required when rejecting or returning a request for correction',
      path: ['comment'],
    },
  );

export type ApprovalActionDto = z.infer<typeof approvalActionSchema>;

// ─── Admin / SuperAdmin DTOs ──────────────────────────────────────────────────

export const createLeaveYearSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  startDate: z.string().regex(dateRegex),
  endDate: z.string().regex(dateRegex),
  isActive: z.boolean().default(false),
});

export type CreateLeaveYearDto = z.infer<typeof createLeaveYearSchema>;

export const upsertLeaveTypeSchema = z.object({
  code: z.string().trim().min(2).max(30).toUpperCase(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  isPaid: z.boolean().default(true),
  allowHalfDay: z.boolean().default(true),
  allowHourly: z.boolean().default(false),
  countsWeekends: z.boolean().default(false),
  countsHolidays: z.boolean().default(false),
  color: z.string().trim().max(20).default('#3b82f6'),
  isActive: z.boolean().default(true),
});

export type UpsertLeaveTypeDto = z.infer<typeof upsertLeaveTypeSchema>;

export const upsertLeavePolicySchema = z.object({
  id: z.string().uuid().optional(),
  leaveTypeId: z.string().uuid(),
  employmentType: z.nativeEnum(EmploymentType).optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  annualQuota: z.number().min(0).max(365),
  accrualType: z.nativeEnum(AccrualType).default(AccrualType.UPFRONT),
  accrualDayOfMonth: z.number().int().min(1).max(28).default(1),
  prorateOnJoin: z.boolean().default(true),
  carryForwardAllowed: z.boolean().default(false),
  maxCarryForwardDays: z.number().min(0).max(365).default(0),
  carryForwardExpiryMonths: z.number().int().min(1).max(24).optional().nullable(),
  minNoticeDays: z.number().int().min(0).max(90).default(0),
  maxConsecutiveDays: z.number().int().min(1).max(365).optional().nullable(),
  requiresDocAfterDays: z.number().int().min(1).max(60).optional().nullable(),
  allowNegativeBalance: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export type UpsertLeavePolicyDto = z.infer<typeof upsertLeavePolicySchema>;

export const upsertApprovalRuleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  leaveTypeId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  requireManagerApproval: z.boolean().default(true),
  requireDeptHeadAboveDays: z.number().min(0).max(365).optional().nullable(),
  requireHrVerification: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type UpsertApprovalRuleDto = z.infer<typeof upsertApprovalRuleSchema>;

export const createHolidaySchema = z.object({
  name: z.string().trim().min(2).max(120),
  date: z.string().regex(dateRegex),
  isOptional: z.boolean().default(false),
  description: z.string().trim().max(300).optional(),
});

export type CreateHolidayDto = z.infer<typeof createHolidaySchema>;

export const runAccrualSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
});

export type RunAccrualDto = z.infer<typeof runAccrualSchema>;

export const runCarryForwardSchema = z.object({
  fromYear: z.number().int().min(2020).max(2100),
  toYear: z.number().int().min(2021).max(2101),
});

export type RunCarryForwardDto = z.infer<typeof runCarryForwardSchema>;

export const adjustBalanceSchema = z.object({
  employeeId: z.string().uuid(),
  leaveTypeId: z.string().uuid(),
  year: z.number().int().min(2020).max(2100),
  daysDelta: z.number().min(-365).max(365).refine((v) => v !== 0, 'daysDelta cannot be 0'),
  note: z.string().trim().min(3).max(300),
});

export type AdjustBalanceDto = z.infer<typeof adjustBalanceSchema>;
