import { z } from 'zod';
import { DriverType } from '@prisma/client';

const DECIMAL_2DP_PATTERN = /^\d+(\.\d{1,2})?$/;

const decimalStringSchema = (max: number, label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((val) => (typeof val === 'number' ? String(val) : val.trim()))
    .refine(
      (val) => DECIMAL_2DP_PATTERN.test(val) && Number.isFinite(Number(val)) && Number(val) <= max,
      `${label} must be a valid decimal with at most 2 decimal places and not exceed ${max}`
    );

export const updateDriverContractSchema = z
  .object({
    driverType: z.nativeEnum(DriverType, {
      errorMap: () => ({ message: 'driverType must be SALARIED, COMMISSION, or OUTSOURCED' }),
    }),
    monthlySalary: decimalStringSchema(99_999_999.99, 'monthlySalary')
      .refine((val) => Number(val) > 0, 'monthlySalary must be greater than 0')
      .nullable()
      .optional(),
    salaryPayoutPercent: decimalStringSchema(100, 'salaryPayoutPercent').optional(),
    regionId: z.string().uuid('regionId must be a valid UUID').nullable().optional(),
    assignedRegions: z
      .array(z.string().uuid('Each assigned region must be a valid UUID'))
      .max(50, 'At most 50 assigned regions are allowed')
      .optional()
      .refine(
        (arr) => !arr || new Set(arr).size === arr.length,
        'assignedRegions must not contain duplicate region IDs'
      ),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.driverType === DriverType.SALARIED && (data.monthlySalary === undefined || data.monthlySalary === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['monthlySalary'],
        message: 'monthlySalary is required when driverType is SALARIED',
      });
    }
  });

export type UpdateDriverContractInput = z.infer<typeof updateDriverContractSchema>;
