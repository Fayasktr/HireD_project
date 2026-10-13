/**
 * ==============================================================================
 * Companies Validation Schemas & Input Contracts
 * File: companies.validation.ts (Full Dot Notation per agent.md)
 * Strict payload validation and domain boundary guards using Zod
 * ==============================================================================
 */

import { z } from 'zod';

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
    contactPhone: z
      .string({ required_error: 'Contact phone is required' })
      .trim()
      .min(7, 'Contact phone must be at least 7 characters')
      .max(30, 'Contact phone cannot exceed 30 characters'),
    address: z
      .string({ required_error: 'Company address is required' })
      .trim()
      .min(5, 'Company address must be at least 5 characters'),
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional().nullable(),
    driverSplitPercent: z.coerce
      .number({ required_error: 'driverSplitPercent is required' })
      .min(0, 'driverSplitPercent must be at least 0')
      .max(100, 'driverSplitPercent cannot exceed 100'),
    companySplitPercent: z.coerce
      .number({ required_error: 'companySplitPercent is required' })
      .min(0, 'companySplitPercent must be at least 0')
      .max(100, 'companySplitPercent cannot exceed 100'),
  })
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

export type CreateCompanySchemaInput = z.infer<typeof createCompanySchema>;
