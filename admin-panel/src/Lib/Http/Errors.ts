import axios from 'axios'
import { API_ERROR_CODES, HTTP_STATUS } from '@/Lib/Constants'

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

export interface ApiErrorDetail {
  field?: string
  message: string
}

export interface ApiErrorParams {
  status: number
  code: ApiErrorCode
  message: string
  retryAfterSeconds?: number
  details?: ApiErrorDetail[]
}

export class ApiError extends Error {
  status: number
  code: ApiErrorCode
  retryAfterSeconds?: number
  details?: ApiErrorDetail[]

  constructor({ status, code, message, retryAfterSeconds, details }: ApiErrorParams) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
    this.details = details
  }
}

/**
 * Transforms technical validation errors, raw Zod compiler strings, and backend messages
 * into human-friendly, polished English explanations suitable for UI display.
 */
export function humanizeErrorMessage(rawMsg?: string | null, field?: string): string {
  if (!rawMsg || typeof rawMsg !== 'string') {
    return 'Please check the information entered and try again.'
  }

  const trimmed = rawMsg.trim()
  const lower = trimmed.toLowerCase()

  // 1. Zod type mismatches (e.g. "Expected string, received null", "Expected string, received undefined")
  if (lower.includes('expected string') || lower.includes('invalid_type')) {
    const targetField = field?.toLowerCase()
    if (targetField === 'phone' || lower.includes('phone')) {
      return 'Please enter a valid phone number or leave it blank.'
    }
    if (targetField === 'fullname' || targetField === 'name' || lower.includes('name')) {
      return 'Please enter a valid full name.'
    }
    if (targetField === 'email' || lower.includes('email')) {
      return 'Please enter a valid email address.'
    }
    if (targetField === 'deactivationreason' || lower.includes('deactivation')) {
      return 'Please provide a valid deactivation reason.'
    }
    return 'Please enter a valid text value.'
  }

  // 2. Missing/Required fields
  if (
    lower === 'required' ||
    lower.includes('is required') ||
    lower.includes('expected string, received undefined')
  ) {
    const targetField = field?.toLowerCase()
    if (targetField === 'email') return 'Email address is required.'
    if (targetField === 'fullname' || targetField === 'name') return 'Full name is required.'
    if (targetField === 'deactivationreason') return 'Deactivation reason is required.'
    if (field) {
      const friendlyField = field
        .replace(/([A-Z])/g, ' $1')
        .replace(/_/g, ' ')
        .trim()
        .toLowerCase()
      return `${friendlyField.charAt(0).toUpperCase() + friendlyField.slice(1)} is required.`
    }
    return 'This field is required.'
  }

  // 3. Email formatting
  if (lower === 'invalid email' || lower.includes('invalid email format')) {
    return 'Please enter a valid email address (e.g. name@company.com).'
  }

  // 4. Phone formatting
  if (lower.includes('phone') && (lower.includes('invalid') || lower.includes('format'))) {
    return 'Please enter a valid phone number (7 to 20 digits).'
  }

  // 5. Generic middleware validation errors
  if (
    lower.includes('request payload validation failed') ||
    lower.includes('request path parameters validation failed') ||
    lower === 'validation error'
  ) {
    return 'Please check the entered information and try again.'
  }

  // 6. Zod literal & enum mismatches (e.g. 'Invalid literal value, expected "ADMIN"', 'Invalid enum value')
  if (
    lower.includes('invalid literal') ||
    lower.includes('invalid_literal') ||
    lower.includes('invalid enum value') ||
    (lower.includes('expected') && (lower.includes('"admin"') || lower.includes('"super_admin"')))
  ) {
    const targetField = field?.toLowerCase()
    if (targetField === 'role' || lower.includes('admin') || lower.includes('role')) {
      return 'The selected role is currently not supported by the server. Only standard Admin accounts can be created at this time.'
    }
    const friendlyField = field
      ? field.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim().toLowerCase()
      : 'this field'
    return `The selected value for ${friendlyField} is not valid.`
  }

  // 7. Unrecognized keys or schema mismatches
  if (lower.includes('unrecognized key')) {
    if (lower.includes('region') || lower.includes('canviewprices')) {
      return 'Regional assignments and custom permissions are not yet supported for new accounts.'
    }
    return 'The submitted form contained unsupported fields. Please review and try again.'
  }

  // 8. Security / tampering errors
  if (lower.includes('prototype tampering')) {
    return 'The submitted form contained invalid data. Please refresh and try again.'
  }

  return trimmed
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
                details?: Array<{ field?: string; path?: Array<string | number>; message?: string; msg?: string }> | string | null
              }
            | string
        }
      | undefined
    const bodyCode =
      body?.code || (typeof body?.error === 'object' ? body.error?.code : undefined)

    const rawDetails = typeof body?.error === 'object' ? body.error?.details : undefined
    const parsedDetails: ApiErrorDetail[] = []

    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      for (const d of rawDetails) {
        if (d && typeof d === 'object') {
          const rawItem = d as { field?: string; path?: Array<string | number>; message?: string; msg?: string }
          const pathField = Array.isArray(rawItem.path) && rawItem.path.length > 0 ? String(rawItem.path[0]) : undefined
          const field = rawItem.field || pathField
          const rawItemMsg = rawItem.message || rawItem.msg || ''
          const humanMsg = humanizeErrorMessage(rawItemMsg, field)
          parsedDetails.push({
            field,
            message: humanMsg,
          })
        } else if (typeof d === 'string') {
          parsedDetails.push({
            message: humanizeErrorMessage(d),
          })
        }
      }
    }

    let detailMsg: string | undefined
    if (parsedDetails.length > 0) {
      const uniqueMessages = Array.from(new Set(parsedDetails.map((d) => d.message).filter(Boolean)))
      const specificMessages = uniqueMessages.filter(
        (m) =>
          !m.includes('The submitted form contained') &&
          !m.includes('unsupported fields') &&
          !m.includes('Please check the entered information') &&
          !m.includes('Please check the information entered')
      )
      detailMsg = (specificMessages.length > 0 ? specificMessages : uniqueMessages).join(' ')
    } else if (typeof rawDetails === 'string') {
      detailMsg = humanizeErrorMessage(rawDetails)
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
      if (bodyCode === API_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED) {
        code = API_ERROR_CODES.RATE_LIMITED
      } else if (bodyCode === API_ERROR_CODES.ACCOUNT_SUSPENDED) {
        code = API_ERROR_CODES.ACCOUNT_INACTIVE
      } else {
        code = bodyCode
      }
    } else if (status === HTTP_STATUS.TOO_MANY_REQUESTS) {
      code = API_ERROR_CODES.RATE_LIMITED
    } else if (status === HTTP_STATUS.FORBIDDEN) {
      code = API_ERROR_CODES.UNKNOWN
    } else if (status === HTTP_STATUS.UNAUTHORIZED) {
      code = API_ERROR_CODES.UNAUTHORIZED
    } else if (status === HTTP_STATUS.NOT_FOUND) {
      code = API_ERROR_CODES.NOT_FOUND
    }

    if (status === HTTP_STATUS.TOO_MANY_REQUESTS) {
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
    if (status >= HTTP_STATUS.INTERNAL_SERVER_ERROR) {
      message = 'Something went wrong'
    } else if (status === HTTP_STATUS.BAD_REQUEST) {
      message = humanizeErrorMessage(rawMessage) || defaultMessages[code] || 'Something went wrong'
    } else {
      message = humanizeErrorMessage(rawMessage) || defaultMessages[code] || 'Something went wrong'
    }

    return new ApiError({
      status,
      code,
      message,
      retryAfterSeconds,
      details: parsedDetails.length > 0 ? parsedDetails : undefined,
    })
  }

  return new ApiError({
    status: 0,
    code: 'UNKNOWN',
    message: error instanceof Error ? humanizeErrorMessage(error.message) : 'Something went wrong',
  })
}

function isJsRuntimeError(error: unknown): boolean {
  return (
    error instanceof ReferenceError ||
    error instanceof TypeError ||
    error instanceof SyntaxError ||
    error instanceof RangeError
  )
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (!error || isJsRuntimeError(error)) return fallback
  const apiError = toApiError(error)
  return apiError.message || fallback
}

