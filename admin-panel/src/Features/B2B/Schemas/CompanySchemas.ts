import { z } from 'zod'

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
export const PHONE_REGEX = /^(\+91[\s-]?)?[6789]\d{9}$/

export const createCompanySchema = z
  .object({
    name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200, 'Company name cannot exceed 200 characters'),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(GSTIN_REGEX, 'GSTIN must match standard 15-character Indian format (e.g. 29ABCDE1234F1Z5)'),
    billingAddress: z.string().trim().min(5, 'Billing address must be at least 5 characters'),
    spocName: z.string().trim().min(2, 'SPOC name must be at least 2 characters').max(150, 'SPOC name cannot exceed 150 characters'),
    spocEmail: z.string().trim().email('Please enter a valid corporate email address'),
    spocPhone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, 'Please enter a valid 10-digit Indian mobile number (+91 optional)'),
    driverSharePct: z.number().min(0, 'Driver split cannot be negative').max(100, 'Driver split cannot exceed 100%'),
    hiredSharePct: z.number().min(0, 'HireD split cannot be negative').max(100, 'HireD split cannot exceed 100%'),
    notes: z.string().trim().optional(),
  })
  .refine(
    (data) => Math.abs(data.driverSharePct + data.hiredSharePct - 100.0) < 0.001,
    {
      message: 'Split percentages must sum to exactly 100.00%',
      path: ['hiredSharePct'],
    }
  )

export const editCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200).optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, 'GSTIN must match standard 15-character Indian format')
    .optional(),
  billingAddress: z.string().trim().min(5, 'Billing address must be at least 5 characters').optional(),
  spocName: z.string().trim().min(2, 'SPOC name must be at least 2 characters').max(150).optional(),
  spocEmail: z.string().trim().email('Please enter a valid corporate email').optional(),
  spocPhone: z.string().trim().regex(PHONE_REGEX, 'Please enter a valid Indian mobile number').optional(),
  notes: z.string().trim().optional(),
  auditReason: z.string().trim().optional(),
})

export const suspendCompanySchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(10, 'Mandatory reason must be at least 10 characters explaining the action'),
})

export const scheduleCommissionSchema = z
  .object({
    driverSharePct: z.number().min(0).max(100),
    hiredSharePct: z.number().min(0).max(100),
    effectiveFrom: z.string().refine((val) => {
      const date = new Date(val)
      return !isNaN(date.getTime()) && date.getTime() > Date.now()
    }, {
      message: 'Effective timestamp must be in the future',
    }),
    rationale: z.string().trim().min(5, 'Rationale must be at least 5 characters (e.g. Contract renewal clause 4.2)'),
  })
  .refine(
    (data) => Math.abs(data.driverSharePct + data.hiredSharePct - 100.0) < 0.001,
    {
      message: 'Split percentages must sum to exactly 100.00%',
      path: ['hiredSharePct'],
    }
  )

export type CreateCompanyFormValues = z.infer<typeof createCompanySchema>
export type EditCompanyFormValues = z.infer<typeof editCompanySchema>
export type SuspendCompanyFormValues = z.infer<typeof suspendCompanySchema>
export type ScheduleCommissionFormValues = z.infer<typeof scheduleCommissionSchema>
