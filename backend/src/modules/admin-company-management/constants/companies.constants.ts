export const COMPANIES_MESSAGES = {
  CREATED: 'Company created successfully.',
  RETRIEVED: 'Company retrieved successfully.',
  DETAILS_RETRIEVED: 'Company details retrieved successfully.',
  STATUS_UPDATED: 'Company status updated successfully.',
  DETAILS_UPDATED: 'Company details updated successfully.',
  LIST_RETRIEVED: 'Companies retrieved successfully.',
  CREDIT_RETRIEVED: 'Company credit retrieved successfully.',
  CREDIT_ADJUSTMENT_APPLIED: 'Credit adjustment applied successfully.',
  CREDIT_HISTORY_RETRIEVED: 'Credit history retrieved successfully.',
} as const;

export const COMPANIES_ERRORS = {
  INTERNAL_SERVER_ERROR: 'Internal server error occurred.',
  INVALID_REGIONS: 'One or more selected regions are invalid or inactive',
  DUPLICATE_EMAIL: 'A company with this email address already exists.',
  DUPLICATE_PHONE: 'A company with this phone number already exists.',
} as const;
