import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number; // milliseconds, default 5000
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (toastItem) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newToast: ToastItem = {
      ...toastItem,
      id,
      duration: toastItem.duration ?? 5000,
    };

    set((state) => ({
      toasts: [...state.toasts, newToast],
    }));

    return id;
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}));

/**
 * Universal imperative toast helper usable in any service, hook, or component
 */
export const toast = {
  success(message: string, title: string = 'Success', duration: number = 5000): string {
    return useToastStore.getState().addToast({
      type: 'success',
      title,
      message,
      duration,
    });
  },
  error(message: string, title: string = 'Request Error', duration: number = 6000): string {
    return useToastStore.getState().addToast({
      type: 'error',
      title,
      message,
      duration,
    });
  },
  info(message: string, title: string = 'Information', duration: number = 5000): string {
    return useToastStore.getState().addToast({
      type: 'info',
      title,
      message,
      duration,
    });
  },
  warning(message: string, title: string = 'Warning', duration: number = 5500): string {
    return useToastStore.getState().addToast({
      type: 'warning',
      title,
      message,
      duration,
    });
  },
  dismiss(id: string): void {
    useToastStore.getState().removeToast(id);
  },
  clear(): void {
    useToastStore.getState().clearToasts();
  },
};
