import { create } from 'zustand'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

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

function extractErrorMessage(input: unknown): string {
  if (typeof input === 'string') return input
  if (input instanceof Error) return input.message
  if (typeof input === 'object' && input !== null) {
    const obj = input as Record<string, unknown>
    if (typeof obj.message === 'string') return obj.message
    if (obj.response && typeof obj.response === 'object') {
      const resp = obj.response as Record<string, unknown>
      if (resp.data && typeof resp.data === 'object') {
        const data = resp.data as Record<string, unknown>
        if (typeof data.message === 'string') return data.message
        if (data.error && typeof data.error === 'object') {
          const err = data.error as Record<string, unknown>
          if (typeof err.message === 'string') return err.message
        }
      }
    }
  }
  return 'An unexpected error occurred'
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

    const title = secondary ? primary : 'Success'
    const message = secondary || primary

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

    let title: string
    let message: string

    if (typeof primary === 'string') {
      title = secondary ? primary : 'Request Error'
      message = secondary || primary
    } else {
      title = secondary || 'Request Error'
      message = extractErrorMessage(primary)
    }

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

    const title = secondary ? primary : 'Information'
    const message = secondary || primary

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

    const title = secondary ? primary : 'Warning'
    const message = secondary || primary

    return useToastStore.getState().addToast({
      type: 'warning',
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
