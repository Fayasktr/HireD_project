import { z } from 'zod'

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
export const PHONE_REGEX = /^(\+91[\s-]?)?[6789]\d{9}$/
export const MAX_CREDIT_LIMIT = 1_000_000_000

export function splitPhoneWithCountryCode(raw?: string): { countryCode: string; localDigits: string } {
  const trimmed = (raw || '').trim()
  const match = trimmed.match(/^(\+\d{1,3})[\s-]?(\d{10})$/)
  if (match) {
    return { countryCode: match[1], localDigits: match[2] }
  }
  return {
    countryCode: '+91',
    localDigits: trimmed.replace(/\D/g, '').slice(-10),
  }
}

export function formatInternationalPhone(countryCode: string, localDigits: string): string {
  const digits = localDigits.replace(/\D/g, '')
  if (!digits) return ''
  const normalizedCode = countryCode.startsWith('+') ? countryCode : `+${countryCode}`
  return `${normalizedCode}${digits}`
}

export const createPriceChartBandSchema = z
  .object({
    minDistanceKm: z.number().min(0, 'Min distance cannot be negative'),
    maxDistanceKm: z.number().nullable(),
    ratePerKm: z.number().min(0, 'Rate per km cannot be negative'),
    baseFare: z.number().min(0, 'Base fare cannot be negative'),
  })
  .refine(
    (b) => b.maxDistanceKm === null || b.maxDistanceKm > b.minDistanceKm,
    { message: 'Max distance must be greater than min distance', path: ['maxDistanceKm'] }
  )

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200, 'Company name cannot exceed 200 characters'),
  billingAddress: z.string().trim().min(5, 'Billing address must be at least 5 characters'),
  spocName: z.string().trim().min(2, 'SPOC name must be at least 2 characters').max(150, 'SPOC name cannot exceed 150 characters'),
  spocEmail: z.string().trim().email('Please enter a valid corporate email address'),
  spocPhone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, 'Please enter a valid 10-digit Indian mobile number (+91 optional)'),
  notes: z.string().trim().optional(),
  creditLimit: z
    .number()
    .min(0, 'Credit limit cannot be negative')
    .max(1_000_000_000, 'Credit limit cannot exceed ₹1,00,00,00,000'),
  regionIds: z.array(z.string().uuid()).max(50, 'Cannot assign more than 50 regions'),
  useCustomPriceChart: z.boolean().optional(),
  clientPriceChart: z
    .object({
      name: z.string().trim().min(2, 'Chart name must be at least 2 characters').max(100),
      bands: z.array(createPriceChartBandSchema).min(1).max(20),
    })
    .optional(),
})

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
  regionIds: z.array(z.string().uuid()).max(50).optional(),
})

export const creditAdjustmentSchema = z.object({
  type: z.enum(['PARTIAL_PAYMENT', 'CREDIT_NOTE', 'REFUND']),
  amount: z
    .number()
    .positive('Amount must be greater than ₹0')
    .max(1_000_000_000, 'Amount cannot exceed ₹1,00,00,00,000'),
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
  referenceId: z.string().trim().max(100, 'Reference ID cannot exceed 100 characters').optional(),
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
export type CreditAdjustmentFormValues = z.infer<typeof creditAdjustmentSchema>
