import { z } from 'zod';

const selectionDecisionEnum = z.enum([
  'SELECTED',
  'REJECTED',
  'HOLD',
  'ADDITIONAL_INTERVIEW',
  'ALTERNATIVE_POSITION',
]);

const employmentTypeEnum = z.enum([
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'INTERN',
]);

const preEmploymentCheckTypeEnum = z.enum([
  'BACKGROUND',
  'REFERENCE',
  'EDUCATION',
  'ID_RIGHT_TO_WORK',
  'MEDICAL',
]);

const preEmploymentCheckStatusEnum = z.enum([
  'PENDING',
  'IN_PROGRESS',
  'CLEARED',
  'FAILED',
  'WAIVED',
]);

// ─── Selection Decisions ──────────────────────────────────────────────────────

export const recordSelectionDecisionSchema = z.object({
  applicationId: z.string().uuid(),
  decision: selectionDecisionEnum,
  justification: z.string().trim().min(3).max(4000),
  alternativePositionId: z.string().uuid().nullable().optional(),
});

// ─── Offers ───────────────────────────────────────────────────────────────────

export const createOfferSchema = z.object({
  applicationId: z.string().uuid(),
  proposedJoiningDate: z.string(),
  basicSalary: z.coerce.number().positive(),
  allowances: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        amount: z.coerce.number().nonnegative(),
      }),
    )
    .default([]),
  currency: z.string().trim().min(3).max(6).default('LKR'),
  probationMonths: z.coerce.number().int().min(0).max(24).default(3),
  workingHours: z.string().trim().max(120).nullable().optional(),
  leaveQuota: z.coerce.number().int().min(0).max(60).default(18),
  workLocation: z.string().trim().max(160).nullable().optional(),
  employmentType: employmentTypeEnum.default('FULL_TIME'),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const advanceOfferStatusSchema = z.object({
  targetStatus: z.enum([
    'HR_REVIEW',
    'SALARY_APPROVAL',
    'MGMT_APPROVAL',
    'WITHDRAWN',
  ]),
  notes: z.string().trim().max(1000).optional(),
});

export const reviseOfferSchema = z.object({
  basicSalary: z.coerce.number().positive().optional(),
  proposedJoiningDate: z.string().optional(),
  notes: z.string().trim().min(2).max(1000),
});

export const candidateRespondOfferSchema = z.object({
  response: z.enum(['ACCEPTED', 'DECLINED']),
  declineReason: z.string().trim().max(1000).optional(),
  counterNotes: z.string().trim().max(1000).optional(),
  signedPdf: z
    .object({
      fileName: z.string().trim().min(1).max(255),
      mimeType: z.literal('application/pdf'),
      base64Content: z.string().min(4),
    })
    .optional(),
});

// ─── Pre-boarding & Handover ──────────────────────────────────────────────────

export const updateCheckStatusSchema = z.object({
  checkType: preEmploymentCheckTypeEnum,
  status: preEmploymentCheckStatusEnum,
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const confirmJoinedSchema = z.object({
  confirmedJoiningDate: z.string().optional(),
  workEmail: z.string().trim().email(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type RecordSelectionDecisionDto = z.infer<typeof recordSelectionDecisionSchema>;
export type CreateOfferDto = z.infer<typeof createOfferSchema>;
export type AdvanceOfferStatusDto = z.infer<typeof advanceOfferStatusSchema>;
export type ReviseOfferDto = z.infer<typeof reviseOfferSchema>;
export type CandidateRespondOfferDto = z.infer<typeof candidateRespondOfferSchema>;
export type UpdateCheckStatusDto = z.infer<typeof updateCheckStatusSchema>;
export type ConfirmJoinedDto = z.infer<typeof confirmJoinedSchema>;
