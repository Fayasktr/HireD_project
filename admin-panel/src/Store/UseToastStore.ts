import { create } from 'zustand'
import axios from 'axios'
import { getApiErrorMessage } from '@/Lib/Http/Errors'

export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'edit' | 'delete'

export interface ToastItem {
  id: string
  type: ToastType
  title?: string
  message: string
  details?: string[]
  duration?: number // milliseconds, default 5000
}

interface ToastState {
  toasts: ToastItem[]
  addToast: (toast: Omit<ToastItem, 'id'> & { id?: string }) => string
  removeToast: (id: string) => void
  clearToasts: () => void
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (toastItem) => {
    const id = toastItem.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const newToast: ToastItem = {
      ...toastItem,
      id,
      duration: toastItem.duration ?? 5000,
    }

    set((state) => ({
      // Keep up to 5 concurrent toasts to prevent viewport clogging
      toasts: [newToast, ...state.toasts.slice(0, 4)],
    }))

    return id
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}))

export const ERROR_CODE_TRANSLATIONS: Record<string, string> = {
  // Authentication & Session
  INVALID_CREDENTIALS: 'The email or password you entered is incorrect. Please try again.',
  ACCOUNT_INACTIVE: 'This account has been deactivated. Please contact your administrator.',
  ACCOUNT_SUSPENDED: 'This account has been suspended. Please contact your administrator.',
  ACCOUNT_TEMPORARILY_LOCKED: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
  RATE_LIMITED: 'Too many requests. Please wait a few moments before trying again.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again to continue.',
  TOKEN_INVALID: 'This link or authorization token is invalid. Please request a new one.',
  TOKEN_EXPIRED: 'This link or authorization token has expired. Please request a new one.',
  WEAK_PASSWORD: 'Password must be at least 8 characters long and contain numbers and symbols.',
  INVALID_CURRENT_PASSWORD: 'The current password you entered is incorrect.',
  EMAIL_ALREADY_EXISTS: 'An account with this email address already exists.',
  PHONE_ALREADY_EXISTS: 'An account with this phone number already exists.',
  SUPER_ADMIN_REQUIRED: 'Super Administrator authorization is required to perform this action.',
  CANNOT_DEACTIVATE_LAST_SUPER_ADMIN: 'Cannot deactivate the only remaining active Super Administrator.',

  // B2B & Partners
  GSTIN_ALREADY_EXISTS: 'A corporate account with this GSTIN is already registered.',
  INVALID_GSTIN: 'Please enter a valid 15-character Indian GSTIN (e.g. 29ABCDE1234F1Z5).',
  COMPANY_NOT_FOUND: 'The requested corporate partner account could not be found.',

  // Drivers & Fleet
  DRIVER_NOT_FOUND: 'The requested driver profile could not be found.',
  DRIVER_NOT_ACTIVE: 'This driver account is not active and cannot be assigned.',
  DRIVER_ALREADY_ASSIGNED: 'This driver is currently assigned to another active trip.',
  DOCUMENT_ALREADY_APPROVED: 'This KYC document has already been approved.',
  DOCUMENT_ALREADY_REJECTED: 'This KYC document has already been rejected.',

  // Trips & Orders
  TRIP_NOT_FOUND: 'The requested trip could not be found.',
  TRIP_ALREADY_COMPLETED: 'This trip has already ended and cannot be modified.',
  ORDER_NOT_FOUND: 'The requested order could not be found.',
  ORDER_ALREADY_ACCEPTED: 'This order has already been approved.',
  ORDER_ALREADY_DECLINED: 'This order has already been declined.',

  // Invoices & Statements
  STATEMENT_ALREADY_VERIFIED: 'This statement has already been audited and verified.',
  STATEMENT_NOT_PENDING: 'This statement is not in a pending verification state.',
  TWO_PERSON_VERIFICATION_REQUIRED: 'Two-person verification required: You cannot verify a statement you created.',
  CANNOT_VERIFY_OWN_STATEMENT: 'You cannot approve a statement you generated. A second administrator must audit it.',

  // Payroll & Disbursements
  INSUFFICIENT_FUNDS: 'Insufficient funds available in the disbursement account.',
  IDEMPOTENCY_CONFLICT: 'This transaction is already being processed. Please refresh to verify.',

  // Network & System
  NETWORK_ERROR: 'Unable to reach the server. Please check your internet connection and try again.',
  ECONNREFUSED: 'Unable to connect to the server. Please verify your connection or try again later.',
  ERR_NETWORK: 'Network connection error. Please verify your connection and try again.',
  BAD_REQUEST: 'Invalid request. Please check the entered information and try again.',
  NOT_FOUND: 'The requested item or resource could not be found.',
  INTERNAL_SERVER_ERROR: 'Something went wrong on our servers. Please try again shortly.',
  VALIDATION_ERROR: 'Please review and correct the highlighted fields before submitting.',
  UNKNOWN: 'Something went wrong. Please try again.',
}

export function humanizeMessage(raw: string): string {
  if (!raw || typeof raw !== 'string') {
    return 'An unexpected error occurred. Please try again.'
  }

  let text = raw.trim()

  // 1. Check known error code mapping
  if (ERROR_CODE_TRANSLATIONS[text]) {
    return ERROR_CODE_TRANSLATIONS[text]
  }

  // 2. Remove technical stack trace / error wrapper prefixes
  text = text.replace(/^(?:Error|AxiosError|Uncaught\s+Error):\s*/i, '')

  // 3. Technical HTTP status message mappings
  if (/^Request failed with status code 400$/i.test(text)) {
    return 'Invalid request. Please check the entered details and try again.'
  }
  if (/^Request failed with status code 401$/i.test(text)) {
    return 'Your session has expired. Please sign in again.'
  }
  if (/^Request failed with status code 403$/i.test(text)) {
    return 'You do not have permission to perform this action.'
  }
  if (/^Request failed with status code 404$/i.test(text)) {
    return 'The requested record could not be found.'
  }
  if (/^Request failed with status code 409$/i.test(text)) {
    return 'A record with this information already exists.'
  }
  if (/^Request failed with status code 422$/i.test(text)) {
    return 'Validation failed. Please verify the information entered and try again.'
  }
  if (/^Request failed with status code 429$/i.test(text)) {
    return 'Too many requests. Please wait a moment before trying again.'
  }
  if (/^Request failed with status code 5\d\d$/i.test(text)) {
    return 'Something went wrong on our servers. Please try again shortly.'
  }
  if (/^timeout of \d+ms exceeded$/i.test(text)) {
    return 'The server took too long to respond. Please check your connection and try again.'
  }
  if (/^network error$/i.test(text)) {
    return 'Unable to reach the server. Please check your internet connection.'
  }

  // 4. Raw JSON error response
  if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
    try {
      const parsed = JSON.parse(text)
      if (typeof parsed === 'object' && parsed !== null) {
        if (typeof parsed.message === 'string') {
          return humanizeMessage(parsed.message)
        }
        if (typeof parsed.error === 'string') {
          return humanizeMessage(parsed.error)
        }
        if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0]?.message === 'string') {
          return humanizeMessage(parsed.map((p: { message: string }) => p.message).join('. '))
        }
      }
    } catch {
      // Keep as-is if JSON parsing fails
    }
  }

  // 5. Screaming snake case (e.g. RECORD_ALREADY_EXISTS -> "Record already exists")
  if (/^[A-Z0-9_]{3,}$/.test(text)) {
    const sentence = text
      .toLowerCase()
      .split('_')
      .map((word, i) => (i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
      .join(' ')
    return sentence
  }

  return text
}

export function extractErrorMessage(input: unknown): string {
  if (typeof input === 'string') return input
  if (axios.isAxiosError(input)) {
    return getApiErrorMessage(input, 'An unexpected error occurred. Please try again.')
  }
  if (input instanceof Error) return input.message
  if (typeof input === 'object' && input !== null) {
    const obj = input as Record<string, unknown>
    if (typeof obj.message === 'string') return obj.message
    if (typeof obj.code === 'string') return obj.code
    if (obj.response && typeof obj.response === 'object') {
      const resp = obj.response as Record<string, unknown>
      if (resp.data && typeof resp.data === 'object') {
        const data = resp.data as Record<string, unknown>
        if (typeof data.message === 'string') return data.message
        if (typeof data.code === 'string') return data.code
        if (data.error && typeof data.error === 'object') {
          const err = data.error as Record<string, unknown>
          if (typeof err.message === 'string') return err.message
          if (typeof err.code === 'string') return err.code
        }
        if (typeof data.error === 'string') return data.error
      }
    }
  }
  return 'An unexpected error occurred. Please try again.'
}

function resolveToastContent(
  primary: unknown,
  secondary?: string,
  defaultTitle: string = ''
): { title: string; message: string } {
  let rawMessage: string
  const explicitCategory = secondary ? secondary.trim() : undefined

  if (typeof primary === 'string') {
    rawMessage = primary.trim()
  } else {
    rawMessage = extractErrorMessage(primary)
  }

  const finalMessage = humanizeMessage(rawMessage)
  let finalTitle = explicitCategory || defaultTitle

  if (explicitCategory && typeof primary === 'string') {
    // If primary is long and secondary is a short label, ensure secondary is the title
    if (primary.length > 30 && explicitCategory.length <= 30) {
      finalTitle = explicitCategory
    } else if (primary.length <= 30 && explicitCategory.length > 30) {
      finalTitle = primary
    }
  }

  return {
    title: finalTitle,
    message: finalMessage,
  }
}

/**
 * Universal imperative toast helper usable in any service, hook, or component.
 * Supports:
 * - toast.success(message, title?, options?)
 * - toast.error(message | error, title?, options?)
 * - toast.info(message, title?, options?)
 * - toast.warning(message, title?, options?)
 * - toast.dismiss(id)
 * - toast.clear()
 */
export const toast = {
  success(primary: string, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 5000
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Success')

    return useToastStore.getState().addToast({
      type: 'success',
      title,
      message,
      details,
      duration,
    })
  },

  error(primary: unknown, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 6000
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Action Failed')

    return useToastStore.getState().addToast({
      type: 'error',
      title,
      message,
      details,
      duration,
    })
  },

  info(primary: string, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 5000
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Notice')

    return useToastStore.getState().addToast({
      type: 'info',
      title,
      message,
      details,
      duration,
    })
  },

  warning(primary: string, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 5500
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Warning')

    return useToastStore.getState().addToast({
      type: 'warning',
      title,
      message,
      details,
      duration,
    })
  },

  edit(primary: string, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 5000
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Updated')

    return useToastStore.getState().addToast({
      type: 'edit',
      title,
      message,
      details,
      duration,
    })
  },

  delete(primary: string, secondary?: string, third?: number | Partial<ToastItem>): string {
    const isDuration = typeof third === 'number'
    const duration = isDuration ? third : (third as Partial<ToastItem>)?.duration ?? 5000
    const details = typeof third === 'object' ? third?.details : undefined

    const { title, message } = resolveToastContent(primary, secondary, 'Deleted')

    return useToastStore.getState().addToast({
      type: 'delete',
      title,
      message,
      details,
      duration,
    })
  },

  dismiss(id: string): void {
    useToastStore.getState().removeToast(id)
  },

  clear(): void {
    useToastStore.getState().clearToasts()
  },
}
