import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  details?: string[];
  duration?: number; // Duration in milliseconds, default 5000
}

interface ToastStoreState {
  toasts: ToastItem[];
  addToast: (item: Omit<ToastItem, 'id'> & { id?: string }) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

export const useToastStore = create<ToastStoreState>((set) => ({
  toasts: [],

  addToast: (item) => {
    const id = item.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newToast: ToastItem = {
      ...item,
      id,
      duration: item.duration ?? 5000,
    };

    set((state) => ({
      // Keep up to 5 concurrent toasts to prevent viewport clogging
      toasts: [newToast, ...state.toasts.slice(0, 4)],
    }));

    return id;
  },

  removeToast: (id: string) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  clearToasts: () => {
    set({ toasts: [] });
  },
}));

/**
 * Global imperatively callable toast utility
 */
export const toast = {
  success(title: string, message?: string, options?: Partial<ToastItem>): string {
    return useToastStore.getState().addToast({
      type: 'success',
      title,
      message,
      ...options,
    });
  },

  error(title: string, message?: string, options?: Partial<ToastItem>): string {
    return useToastStore.getState().addToast({
      type: 'error',
      title,
      message,
      ...options,
    });
  },

  warning(title: string, message?: string, options?: Partial<ToastItem>): string {
    return useToastStore.getState().addToast({
      type: 'warning',
      title,
      message,
      ...options,
    });
  },

  info(title: string, message?: string, options?: Partial<ToastItem>): string {
    return useToastStore.getState().addToast({
      type: 'info',
      title,
      message,
      ...options,
    });
  },

  dismiss(id: string): void {
    useToastStore.getState().removeToast(id);
  },

  clear(): void {
    useToastStore.getState().clearToasts();
  },
};
