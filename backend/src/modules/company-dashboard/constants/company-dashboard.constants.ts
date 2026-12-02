export const DASHBOARD_ANALYTICS_PERIODS = ['day', 'week', 'month', 'year'] as const;

export const COMPANY_DASHBOARD_MESSAGES = {
  BADGE_COUNTS_RETRIEVED: 'Badge counts retrieved successfully.',
  ANALYTICS_RETRIEVED: 'Dashboard analytics retrieved successfully.',
} as const;

export const COMPANY_DASHBOARD_ERRORS = {
  INVALID_COMPANY_CONTEXT: 'Company context is required.',
  INVALID_ANALYTICS_PERIOD: 'Invalid analytics period.',
} as const;
