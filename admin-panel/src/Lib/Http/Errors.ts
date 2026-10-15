import axios from 'axios'

export type ApiErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_INACTIVE'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'UNAUTHORIZED'
  | 'TOKEN_INVALID'
  | 'TOKEN_EXPIRED'
  | 'WEAK_PASSWORD'
  | 'INVALID_CURRENT_PASSWORD'
  | 'EMAIL_ALREADY_EXISTS'
  | 'SUPER_ADMIN_REQUIRED'
  | 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN'
  | (string & {})

export interface ApiErrorParams {
  status: number
  code: ApiErrorCode
  message: string
  retryAfterSeconds?: number
}

export class ApiError extends Error {
  status: number
  code: ApiErrorCode
  retryAfterSeconds?: number

  constructor({ status, code, message, retryAfterSeconds }: ApiErrorParams) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: "Can't reach the server. Check your connection and try again.",
      })
    }

    const { status, data, headers } = error.response
    const body = data as
      | {
          code?: string
          message?: string
          error?:
            | {
                code?: string
                message?: string
                details?: Array<{ field?: string; message?: string }> | string | null
              }
            | string
        }
      | undefined
    const bodyCode =
      body?.code || (typeof body?.error === 'object' ? body.error?.code : undefined)

    const details = typeof body?.error === 'object' ? body.error?.details : undefined
    let detailMsg: string | undefined
    if (Array.isArray(details) && details.length > 0) {
      detailMsg = details
        .map((d: unknown) => (d && typeof d === 'object' ? (d as { message?: string; msg?: string }).message || (d as { msg?: string }).msg : String(d)))
        .filter(Boolean)
        .join(', ')
    } else if (typeof details === 'string') {
      detailMsg = details
    }

    const rawMessage =
      detailMsg ||
      (typeof body?.error === 'object' ? body.error?.message : undefined) ||
      (typeof body?.error === 'string' ? body.error : undefined) ||
      body?.message ||
      (typeof data === 'string' ? data : undefined)

    let code: ApiErrorCode = 'UNKNOWN'
    let retryAfterSeconds: number | undefined

    if (bodyCode) {
      if (bodyCode === 'ACCOUNT_TEMPORARILY_LOCKED') {
        code = 'RATE_LIMITED'
      } else if (bodyCode === 'ACCOUNT_SUSPENDED') {
        code = 'ACCOUNT_INACTIVE'
      } else {
        code = bodyCode
      }
    } else if (status === 429) {
      code = 'RATE_LIMITED'
    } else if (status === 403) {
      code = 'UNKNOWN'
    } else if (status === 401) {
      code = 'UNAUTHORIZED'
    } else if (status === 404) {
      code = 'NOT_FOUND'
    }

    if (status === 429) {
      const rawHeader =
        headers && typeof headers === 'object'
          ? 'get' in headers && typeof headers.get === 'function'
            ? headers.get('retry-after')
            : (headers as Record<string, unknown>)['retry-after']
          : undefined
      if (rawHeader) {
        const parsed = parseInt(String(rawHeader), 10)
        if (!isNaN(parsed)) {
          retryAfterSeconds = parsed
        }
      }
    }

    const defaultMessages: Record<string, string> = {
      INVALID_CREDENTIALS: 'Incorrect email or password.',
      ACCOUNT_INACTIVE: 'This account has been deactivated. Contact your administrator.',
      RATE_LIMITED: 'Too many failed attempts. Please try again in 15 minutes.',
      NETWORK_ERROR: "Can't reach the server. Check your connection and try again.",
      UNAUTHORIZED: 'Session expired or unauthorized. Please sign in again.',
      TOKEN_INVALID: 'This link is invalid. Ask your super admin to send a new one.',
      TOKEN_EXPIRED: 'This link has expired. Ask your super admin to send a new one.',
      WEAK_PASSWORD: 'Password must be at least 8 characters and include at least 1 number and 1 symbol.',
      INVALID_CURRENT_PASSWORD: 'Current password is incorrect.',
      EMAIL_ALREADY_EXISTS: 'An admin with this email already exists.',
      SUPER_ADMIN_REQUIRED: 'Super admin access required.',
      CANNOT_DEACTIVATE_LAST_SUPER_ADMIN: 'Cannot deactivate the last active Super Admin.',
      NOT_FOUND: 'The requested resource was not found.',
      VALIDATION_ERROR: 'Please check your inputs and try again.',
      UNKNOWN: 'Something went wrong',
    }

    let message: string
    if (status >= 500) {
      message = 'Something went wrong'
    } else if (status === 400) {
      message = rawMessage || defaultMessages[code] || 'Something went wrong'
    } else {
      message = rawMessage || defaultMessages[code] || 'Something went wrong'
    }

    return new ApiError({
      status,
      code,
      message,
      retryAfterSeconds,
    })
  }

  return new ApiError({
    status: 0,
    code: 'UNKNOWN',
    message: error instanceof Error ? error.message : 'Something went wrong',
  })
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (!error) return fallback
  const apiError = toApiError(error)
  return apiError.message || fallback
}

