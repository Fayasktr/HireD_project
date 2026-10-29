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

export const companyIdParamSchema = z.object({
  id: z.string({ required_error: 'Company ID is required' }).uuid('Invalid company ID format'),
});
export type CompanyIdParamInput = z.infer<typeof companyIdParamSchema>;

export const updateCompanyStatusSchema = z
  .object({
    isActive: z.boolean({ required_error: 'isActive is required' }),
    reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  })
  .strict();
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
    contactPhone: z
      .string()
      .trim()
      .min(7, 'Contact phone must be at least 7 characters')
      .max(30, 'Contact phone cannot exceed 30 characters')
      .optional(),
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
});
export type ListCompaniesQuerySchemaInput = z.infer<typeof listCompaniesQuerySchema>;

