/**
 * ==============================================================================
 * Companies Validation Schemas & Input Contracts
 * File: companies.validation.ts (Full Dot Notation per agent.md)
 * Strict payload validation and domain boundary guards using Zod
 * ==============================================================================
 */

import { z } from 'zod';
import { MAX_CREDIT_AMOUNT } from '@shared/credit/revolving-credit.helper.js';
import { phoneSchema } from '@shared/validation/phone.js';

export const createCompanyPriceChartBandSchema = z
  .object({
    minDistanceKm: z.coerce.number().min(0, 'minDistanceKm cannot be negative'),
    maxDistanceKm: z.coerce.number().positive('maxDistanceKm must be positive').nullable().optional(),
    ratePerKm: z.coerce.number().positive('ratePerKm must be positive'),
    baseFare: z.coerce.number().min(0, 'baseFare cannot be negative').default(0),
  })
  .strict();

export const createCompanyPriceChartSchema = z
  .object({
    name: z
      .string({ required_error: 'Chart name is required' })
      .trim()
      .min(1, 'Chart name is required')
      .max(100, 'Chart name cannot exceed 100 characters'),
    effectiveFrom: z.string().datetime().optional(),
    bands: z
      .array(createCompanyPriceChartBandSchema)
      .min(1, 'At least one distance band is required')
      .max(20, 'Cannot exceed 20 distance bands'),
  })
  .strict()
  .superRefine((data, ctx) => {
    data.bands.forEach((band, index) => {
      if (band.maxDistanceKm != null && band.maxDistanceKm <= band.minDistanceKm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'maxDistanceKm must be greater than minDistanceKm',
          path: ['bands', index, 'maxDistanceKm'],
        });
      }
    });

    const sorted = [...data.bands].sort((a, b) => a.minDistanceKm - b.minDistanceKm);
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (current.maxDistanceKm == null || next.minDistanceKm < current.maxDistanceKm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Distance bands must not overlap and only the final band may be open-ended',
          path: ['bands'],
        });
        break;
      }
    }
  });

export const createCompanySchema = z
  .object({
    companyName: z
      .string({ required_error: 'Company name is required' })
      .trim()
      .min(2, 'Company name must be at least 2 characters')
      .max(200, 'Company name cannot exceed 200 characters'),
    contactPerson: z
      .string({ required_error: 'Contact person is required' })
      .trim()
      .min(2, 'Contact person must be at least 2 characters')
      .max(150, 'Contact person cannot exceed 150 characters'),
    contactEmail: z
      .string({ required_error: 'Contact email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid contact email format')
      .max(255, 'Contact email cannot exceed 255 characters'),
    contactPhone: phoneSchema,
    address: z
      .string({ required_error: 'Company address is required' })
      .trim()
      .min(5, 'Company address must be at least 5 characters'),
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional().nullable(),
    driverSplitPercent: z.coerce
      .number()
      .min(0, 'driverSplitPercent must be at least 0')
      .max(100, 'driverSplitPercent cannot exceed 100')
      .optional(),
    companySplitPercent: z.coerce
      .number()
      .min(0, 'companySplitPercent must be at least 0')
      .max(100, 'companySplitPercent cannot exceed 100')
      .optional(),
    creditLimit: z.coerce
      .number()
      .min(0, 'creditLimit cannot be negative')
      .max(MAX_CREDIT_AMOUNT, 'creditLimit exceeds maximum allowed value')
      .default(0),
    regionIds: z
      .array(z.string().uuid('Invalid region ID format'))
      .max(50, 'Cannot assign more than 50 regions')
      .optional(),
    clientPriceChart: createCompanyPriceChartSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const hasDriver = data.driverSplitPercent !== undefined;
    const hasCompany = data.companySplitPercent !== undefined;
    if (!hasDriver && !hasCompany) return;
    if (hasDriver !== hasCompany) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Both driverSplitPercent and companySplitPercent must be provided together',
        path: [hasDriver ? 'companySplitPercent' : 'driverSplitPercent'],
      });
      return;
    }
    const sum = Number((data.driverSplitPercent! + data.companySplitPercent!).toFixed(2));
    if (sum !== 100.00) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The sum of driverSplitPercent and companySplitPercent must equal 100.00',
        path: ['companySplitPercent'],
      });
    }
  });

export type CreateCompanySchemaInput = z.infer<typeof createCompanySchema>;

export const companyIdParamSchema = z.object({
  id: z.string({ required_error: 'Company ID is required' }).uuid('Invalid company ID format'),
});
export type CompanyIdParamInput = z.infer<typeof companyIdParamSchema>;

export const updateCompanyStatusSchema = z
  .object({
    isActive: z.boolean().optional(),
    isSuspended: z.boolean().optional(),
    reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  })
  .strict()
  .refine(
    (d) => d.isActive !== undefined || d.isSuspended !== undefined || d.status !== undefined,
    { message: 'isActive, isSuspended, or status is required' }
  );
export type UpdateCompanyStatusSchemaInput = z.infer<typeof updateCompanyStatusSchema>;

export const updateCompanyDetailsSchema = z
  .object({
    companyName: z
      .string()
      .trim()
      .min(2, 'Company name must be at least 2 characters')
      .max(200, 'Company name cannot exceed 200 characters')
      .optional(),
    contactPerson: z
      .string()
      .trim()
      .min(2, 'Contact person must be at least 2 characters')
      .max(150, 'Contact person cannot exceed 150 characters')
      .optional(),
    contactPhone: phoneSchema.optional(),
    address: z
      .string()
      .trim()
      .min(5, 'Company address must be at least 5 characters')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(2000, 'Notes cannot exceed 2000 characters')
      .optional()
      .nullable(),
    regionIds: z
      .array(z.string().uuid('Invalid region ID format'))
      .max(50, 'Cannot assign more than 50 regions')
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0 && Object.values(data).some((val) => val !== undefined),
    {
      message: 'At least one field must be provided for update',
    }
  );
export type UpdateCompanyDetailsSchemaInput = z.infer<typeof updateCompanyDetailsSchema>;

export const updateCompanySplitsSchema = z
  .object({
    driverSplitPercent: z.coerce
      .number({ required_error: 'driverSplitPercent is required' })
      .min(0, 'driverSplitPercent must be at least 0')
      .max(100, 'driverSplitPercent cannot exceed 100'),
    companySplitPercent: z.coerce
      .number({ required_error: 'companySplitPercent is required' })
      .min(0, 'companySplitPercent must be at least 0')
      .max(100, 'companySplitPercent cannot exceed 100'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const sum = Number((data.driverSplitPercent + data.companySplitPercent).toFixed(2));
    if (sum !== 100.00) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The sum of driverSplitPercent and companySplitPercent must equal 100.00',
        path: ['companySplitPercent'],
      });
    }
  });
export type UpdateCompanySplitsSchemaInput = z.infer<typeof updateCompanySplitsSchema>;

export const listCompaniesQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(10),
  search: z.string().trim().optional(),
  isActive: z
    .union([
      z.boolean(),
      z.enum(['true', 'false']).transform((val) => val === 'true'),
    ])
    .optional(),
  isSuspended: z
    .union([
      z.boolean(),
      z.enum(['true', 'false']).transform((val) => val === 'true'),
    ])
    .optional(),
  status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']).optional(),
  regionId: z.string().uuid('Invalid region ID format').optional(),
});
export type ListCompaniesQuerySchemaInput = z.infer<typeof listCompaniesQuerySchema>;


export const creditAdjustmentSchema = z
  .object({
    type: z.enum(['PARTIAL_PAYMENT', 'CREDIT_NOTE', 'REFUND']),
    amount: z
      .number({ required_error: 'amount is required' })
      .positive('amount must be greater than 0')
      .max(MAX_CREDIT_AMOUNT, 'amount exceeds maximum allowed value'),
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(3, 'reason must be at least 3 characters')
      .max(500, 'reason cannot exceed 500 characters'),
    referenceId: z.string().trim().min(1).max(100, 'referenceId cannot exceed 100 characters').optional(),
  })
  .strict();
export type CreditAdjustmentSchemaInput = z.infer<typeof creditAdjustmentSchema>;

export const creditHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
  type: z
    .enum([
      'INITIAL_LIMIT',
      'LIMIT_UPDATED',
      'ORDER_RESERVED',
      'RESERVATION_RELEASED',
      'TRIP_BILLED',
      'PAYMENT_RECEIVED',
      'PARTIAL_PAYMENT',
      'CREDIT_NOTE',
      'REFUND',
    ])
    .optional(),
});
export type CreditHistoryQuerySchemaInput = z.infer<typeof creditHistoryQuerySchema>;
