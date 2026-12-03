/**
 * ==============================================================================
 * Admin Reports Zod Validation Schemas (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/validations/admin-reports.validation.ts
 * Architectural Blueprint: Section 3
 * ==============================================================================
 */

import { z } from 'zod';

const isoDateRegex =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/;

// Common pagination and date schemas
const basePaginationSchema = {
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
};

const baseDateRangeSchema = {
  regionId: z.string().uuid('regionId must be a valid UUID').optional(),
  startDate: z
    .string()
    .regex(isoDateRegex, 'startDate must be in valid ISO format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss.sssZ)')
    .optional(),
  endDate: z
    .string()
    .regex(isoDateRegex, 'endDate must be in valid ISO format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss.sssZ)')
    .optional(),
};

/**
 * Cross-validator for Date Ranges: ensures endDate >= startDate
 */
function refineDateRange<T extends { startDate?: string; endDate?: string }>(data: T, ctx: z.RefinementCtx) {
  let start: number | undefined;
  let end: number | undefined;

  if (data.startDate) {
    start = new Date(data.startDate).getTime();
    if (isNaN(start)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid startDate timestamp',
        path: ['startDate'],
      });
    }
  }

  if (data.endDate) {
    end = new Date(data.endDate).getTime();
    if (isNaN(end)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid endDate timestamp',
        path: ['endDate'],
      });
    }
  }

  if (start !== undefined && end !== undefined && !isNaN(start) && !isNaN(end) && end < start) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'endDate cannot be earlier than startDate',
      path: ['endDate'],
    });
  }
}

// 1. ADM-040 (US-089): Billing Issues & Discrepancies
export const billingIssuesQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    ...basePaginationSchema,
    companyId: z.string().uuid('companyId must be a valid UUID').optional(),
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    issueType: z
      .enum([
        'FARE_OVERRIDE',
        'EXPENSE_OVER_THRESHOLD',
        'SPLIT_MISMATCH',
        'ADMIN_CLOSED_PAYOUT',
        'DISTANCE_DISCREPANCY',
        'MANUAL_EVIDENCE_HOLD',
        'ALL',
      ])
      .default('ALL'),
    minVariance: z.coerce.number().min(0, 'minVariance must be non-negative').optional(),
    expenseThreshold: z.coerce.number().min(0, 'expenseThreshold must be non-negative').default(1000),
  })
  .strict()
  .superRefine(refineDateRange);

// 2. ADM-041 (US-090): Driver Delays & SLA Breaches
export const driverDelaysQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    ...basePaginationSchema,
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    minDelayMinutes: z.coerce.number().int().min(0, 'minDelayMinutes must be non-negative').default(30),
    severity: z.enum(['ALL', 'MODERATE', 'CRITICAL']).default('ALL'),
    hasIncident: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((val) => val === true || val === 'true')
      .optional(),
  })
  .strict()
  .superRefine(refineDateRange);

// 3. ADM-042 (US-091): Client Performance & Volume
export const clientPerformanceQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    ...basePaginationSchema,
    companyId: z.string().uuid('companyId must be a valid UUID').optional(),
    minOrders: z.coerce.number().int().min(0).optional(),
    sortBy: z.enum(['totalOrders', 'completionRate', 'totalSpend', 'companyName']).default('totalOrders'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict()
  .superRefine(refineDateRange);

// 4. ADM-043 (US-092): Driver Payouts & Earnings
export const driverPayoutsQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    ...basePaginationSchema,
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    payoutStatus: z.enum(['ALL', 'CREDITED', 'PENDING']).default('ALL'),
    driverType: z.enum(['ALL', 'SALARIED', 'COMMISSION', 'OUTSOURCED']).default('ALL'),
    sortBy: z.enum(['grossEarnings', 'tripsCompleted', 'netPayable', 'driverName']).default('netPayable'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict()
  .superRefine(refineDateRange);

// 8. Revenue Summary Overview
export const revenueSummaryQuerySchema = z
  .object({
    ...baseDateRangeSchema,
  })
  .strict()
  .superRefine(refineDateRange);

// 9. Driver Payout Trip Drill-down (FR-703)
export const driverPayoutTripsQuerySchema = z
  .object({
    ...baseDateRangeSchema,
  })
  .strict()
  .superRefine(refineDateRange);

// 5. ADM-044 (US-093): Central Operational Trip Dashboard
export const tripsSummaryQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format').optional(),
  })
  .strict()
  .superRefine(refineDateRange);

// 6. ADM-045 (US-094): Orders Summary & Intake Source
export const ordersSummaryQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    companyId: z.string().uuid('companyId must be a valid UUID').optional(),
    source: z.enum(['ALL', 'B2B_PORTAL', 'PHONE_WHATSAPP']).default('ALL'),
  })
  .strict()
  .superRefine(refineDateRange);

// 7. ADM-046 (US-095): Driver Work Activity & Shift Report
export const driverWorkActivityQuerySchema = z
  .object({
    ...baseDateRangeSchema,
    ...basePaginationSchema,
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    vehicleType: z.string().trim().min(1).max(50).optional(),
    minTrips: z.coerce.number().int().min(0).optional(),
    sortBy: z.enum(['dutyHours', 'tripsCompleted', 'totalKm', 'successRate', 'driverName']).default('dutyHours'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict()
  .superRefine(refineDateRange);
