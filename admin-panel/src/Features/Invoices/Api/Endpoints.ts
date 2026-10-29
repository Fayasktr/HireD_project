export const STATEMENT_ENDPOINTS = {
  STATEMENTS: '/api/v1/admin/statements',
  GENERATE: '/api/v1/admin/statements/generate',
  BY_ID: (id: string) => `/api/v1/admin/statements/${id}`,
  LINE_ITEMS: (id: string) => `/api/v1/admin/statements/${id}/line-items`,
  SIGN_OFF: (id: string) => `/api/v1/admin/statements/${id}/sign-off`,
  VERIFY: (id: string) => `/api/v1/admin/statements/${id}/verify`,
  PUBLISH: (id: string) => `/api/v1/admin/statements/${id}/publish`,
  SETTLE_BANK_PAYMENT: (id: string) => `/api/v1/admin/statements/${id}/settle-bank-payment`,
  COMPANIES: '/api/v1/admin/companies',
} as const
