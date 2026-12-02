import { z } from 'zod';
import { DASHBOARD_ANALYTICS_PERIODS } from '../constants/company-dashboard.constants';

const validCalendarDate = (value: string): boolean => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const companyDashboardOverviewQuerySchema = z.object({
  scheduledLimit: z.coerce.number().int().positive().max(4).default(4),
  activeLimit: z.coerce.number().int().positive().max(2).default(2),
  recentRequestLimit: z.coerce.number().int().positive().max(4).default(4),
});

export type CompanyDashboardOverviewQuery = z.infer<typeof companyDashboardOverviewQuerySchema>;

export const companyDashboardAnalyticsQuerySchema = z.object({
  period: z.enum(DASHBOARD_ANALYTICS_PERIODS, {
    required_error: 'The period query parameter must be one of: day, week, month, year.',
    invalid_type_error: 'The period query parameter must be one of: day, week, month, year.',
  }),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.')
    .refine(validCalendarDate, 'Date must be a valid calendar date.')
    .optional(),
});

export type CompanyDashboardAnalyticsQuery = z.infer<typeof companyDashboardAnalyticsQuerySchema>;
