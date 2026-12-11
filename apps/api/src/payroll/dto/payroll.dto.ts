import { z } from 'zod';

export const updatePayrollConfigSchema = z.object({
  defaultCurrency: z.string().min(3).max(5).optional(),
  defaultFrequency: z.enum(['MONTHLY', 'WEEKLY', 'BIWEEKLY']).optional(),
  cutoffDayOfMonth: z.number().int().min(1).max(31).optional(),
  payDayOfMonth: z.number().int().min(1).max(31).optional(),
  unpaidLeaveBasis: z.enum(['CALENDAR_DAYS', 'WORKING_DAYS', 'FIXED_30_DAYS']).optional(),
  overtimeMultiplierWeekday: z.number().min(1).max(5).optional(),
  overtimeMultiplierWeekend: z.number().min(1).max(5).optional(),
  overtimeMultiplierHoliday: z.number().min(1).max(5).optional(),
  employeeEpfRate: z.number().min(0).max(50).optional(),
  employerEpfRate: z.number().min(0).max(50).optional(),
  employerEtfRate: z.number().min(0).max(50).optional(),
  statutoryRounding: z.enum(['TWO_DECIMALS', 'NEAREST_RUPEE']).optional(),
  requireTwoStepApproval: z.boolean().optional(),
  enforceSegregationOfDuties: z.boolean().optional(),
});

export type UpdatePayrollConfigDto = z.infer<typeof updatePayrollConfigSchema>;

export const upsertSalaryGradeSchema = z
  .object({
    id: z.string().uuid().optional(),
    code: z.string().min(2).max(20).trim(),
    name: z.string().min(2).max(100).trim(),
    designationId: z.string().uuid().nullable().optional(),
    minSalary: z.number().min(0),
    midSalary: z.number().min(0),
    maxSalary: z.number().min(0),
    currency: z.string().min(3).max(5).default('LKR'),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.minSalary <= d.midSalary && d.midSalary <= d.maxSalary, {
    message: 'minSalary <= midSalary <= maxSalary is required',
  });

export type UpsertSalaryGradeDto = z.infer<typeof upsertSalaryGradeSchema>;

export const upsertSalaryBandSchema = z
  .object({
    id: z.string().uuid().optional(),
    gradeId: z.string().uuid(),
    name: z.string().min(1).max(80).trim(),
    minAmount: z.number().min(0),
    maxAmount: z.number().min(0),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.minAmount <= d.maxAmount, {
    message: 'minAmount must be <= maxAmount',
  });

export type UpsertSalaryBandDto = z.infer<typeof upsertSalaryBandSchema>;

export const upsertSalaryComponentSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().min(2).max(30).trim().toUpperCase(),
  name: z.string().min(2).max(100).trim(),
  category: z.enum(['EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION']),
  calculationType: z
    .enum(['FIXED', 'PERCENTAGE_OF_BASIC', 'PERCENTAGE_OF_GROSS', 'VARIABLE_INPUT'])
    .default('FIXED'),
  defaultValue: z.number().min(0).default(0),
  isTaxable: z.boolean().default(true),
  isEpfEtfLiable: z.boolean().default(false),
  isStatutory: z.boolean().default(false),
  isProratedOnLeave: z.boolean().default(true),
  displayOrder: z.number().int().min(1).max(999).default(100),
  isActive: z.boolean().default(true),
  description: z.string().max(300).nullable().optional(),
});

export type UpsertSalaryComponentDto = z.infer<typeof upsertSalaryComponentSchema>;

export const upsertTaxSlabSetSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120).trim(),
  taxTableType: z.enum(['PRIMARY_MONTHLY', 'SECONDARY', 'LUMP_SUM']).default('PRIMARY_MONTHLY'),
  currency: z.string().min(3).max(5).default('LKR'),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  isActive: z.boolean().default(true),
  slabs: z
    .array(
      z.object({
        minAmount: z.number().min(0),
        maxAmount: z.number().min(0).nullable().optional(),
        ratePercent: z.number().min(0).max(100),
        constantDeduction: z.number().min(0).default(0),
        sortOrder: z.number().int().min(1),
      }),
    )
    .min(1),
});

export type UpsertTaxSlabSetDto = z.infer<typeof upsertTaxSlabSetSchema>;

export const upsertEmployeePayrollProfileSchema = z.object({
  bankName: z.string().min(2).max(100).nullable().optional(),
  bankBranch: z.string().min(2).max(100).nullable().optional(),
  accountHolderName: z.string().min(2).max(120).nullable().optional(),
  accountNumber: z.string().min(4).max(34).optional(),
  routingOrSwiftCode: z.string().max(30).nullable().optional(),
  taxIdentificationNumber: z.string().max(40).nullable().optional(),
  statutoryNumber: z.string().max(40).nullable().optional(),
  taxStatus: z
    .enum(['RESIDENT_PRIMARY', 'RESIDENT_SECONDARY', 'NON_RESIDENT', 'EXEMPT'])
    .optional(),
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'MANUAL_CHEQUE']).optional(),
  payFrequency: z.enum(['MONTHLY', 'WEEKLY', 'BIWEEKLY']).optional(),
  isProbationary: z.boolean().optional(),
  probationEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export type UpsertEmployeePayrollProfileDto = z.infer<typeof upsertEmployeePayrollProfileSchema>;

export const createSalaryStructureSchema = z.object({
  userId: z.string().uuid(),
  gradeId: z.string().uuid().nullable().optional(),
  bandId: z.string().uuid().nullable().optional(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  structureType: z.enum(['PROBATIONARY', 'PERMANENT', 'CONTRACT']).default('PERMANENT'),
  basicSalary: z.number().min(0),
  currency: z.string().min(3).max(5).default('LKR'),
  revisionReason: z
    .enum(['NEW_HIRE', 'INCREMENT', 'PROMOTION', 'PROBATION_CONFIRMATION', 'CORRECTION'])
    .default('NEW_HIRE'),
  notes: z.string().max(500).nullable().optional(),
  activateImmediately: z.boolean().default(true),
  items: z
    .array(
      z.object({
        componentId: z.string().uuid(),
        amount: z.number().min(0),
        percentage: z.number().min(0).max(100).nullable().optional(),
        isOverride: z.boolean().default(false),
      }),
    )
    .default([]),
});

export type CreateSalaryStructureDto = z.infer<typeof createSalaryStructureSchema>;

export const integrationQuerySchema = z.object({
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveCutoffDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  departmentId: z.string().uuid().optional(),
});

export type IntegrationQueryDto = z.infer<typeof integrationQuerySchema>;

export const createPayrollAdjustmentSchema = z.object({
  userId: z.string().uuid(),
  type: z.enum([
    'BONUS',
    'SALARY_ADVANCE_RECOVERY',
    'RETRO_LEAVE_ADJUSTMENT',
    'OTHER_DEDUCTION',
    'REIMBURSEMENT',
  ]),
  description: z.string().min(2).max(250).trim(),
  amount: z.number().positive(),
  isTaxable: z.boolean().default(true),
  isEpfEtfLiable: z.boolean().default(false),
  targetPeriodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type CreatePayrollAdjustmentDto = z.infer<typeof createPayrollAdjustmentSchema>;

export const createPayrollRunSchema = z.object({
  legalEntityId: z.string().uuid().nullable().optional(),
  frequency: z.enum(['MONTHLY', 'WEEKLY', 'BIWEEKLY']).default('MONTHLY'),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveCutoffDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(500).nullable().optional(),
});

export type CreatePayrollRunDto = z.infer<typeof createPayrollRunSchema>;

export const payrollRunActionSchema = z.object({
  comment: z.string().max(500).optional(),
});

export type PayrollRunActionDto = z.infer<typeof payrollRunActionSchema>;

export const reissuePayslipSchema = z.object({
  reissueReason: z.string().min(3).max(300).trim(),
  publishImmediately: z.boolean().default(true),
  lineItems: z
    .array(
      z.object({
        componentId: z.string().uuid().nullable().optional(),
        code: z.string().min(1).max(30),
        name: z.string().min(1).max(100),
        category: z.enum(['EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION']),
        amount: z.number().min(0),
        notes: z.string().max(200).nullable().optional(),
      }),
    )
    .min(1),
});

export type ReissuePayslipDto = z.infer<typeof reissuePayslipSchema>;



