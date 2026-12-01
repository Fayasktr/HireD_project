import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useQueryClient } from '@tanstack/react-query';
import { getToken, onMessage, type Unsubscribe } from 'firebase/messaging';
import {
  FIREBASE_VAPID_KEY,
  getFirebaseMessaging,
  isFirebaseConfigured,
  registerFirebaseServiceWorker,
} from '@/config/firebase';
import { QUERY_KEYS } from '@/config/queryKeys';
import { registerCompanyDeviceTokenApi } from '@/services/notificationService';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import {
  applyAllNotificationsReadToCache,
  applyNotificationReadToCache,
} from './useNotifications';

export const FCM_TOKEN_STORAGE_KEY = 'b2b_fcm_token';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

function getBrowserPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

interface NotificationPermissionState {
  permission: BrowserNotificationPermission;
  isRequesting: boolean;
  isDismissed: boolean;
  syncPermission: () => void;
  requestPermission: () => Promise<BrowserNotificationPermission>;
  dismissBanner: () => void;
}

export const useNotificationPermissionStore = create<NotificationPermissionState>((set) => ({
  permission: getBrowserPermission(),
  isRequesting: false,
  isDismissed: false,
  syncPermission: () => {
    set({ permission: getBrowserPermission() });
  },
  requestPermission: async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      set({ permission: 'unsupported' });
      return 'unsupported';
    }
    if (Notification.permission === 'granted') {
      set({ permission: 'granted' });
      return 'granted';
    }
    set({ isRequesting: true });
    try {
      const result = await Notification.requestPermission();
      set({ permission: result, isRequesting: false });
      return result;
    } catch {
      const fallback = getBrowserPermission();
      set({ permission: fallback, isRequesting: false });
      return fallback;
    }
  },
  dismissBanner: () => set({ isDismissed: true }),
}));

async function showBrowserNotificationPopup(
  title: string,
  body: string,
  data: Record<string, string> | undefined,
  swRegistration: ServiceWorkerRegistration | undefined
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const tag = data?.notificationId || undefined;
  const options: NotificationOptions = {
    body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag,
    data: data ?? {},
  };

  if (swRegistration?.showNotification) {
    await swRegistration.showNotification(title, options);
    return;
  }

  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Ignore on platforms where window.Notification constructor is disallowed
  }
}

/**
 * Registers the B2B portal Web Push FCM token when permission is granted and
 * listens for foreground FCM messages (showing both toast and native browser
 * notification popups) plus silent read-sync events in real time.
 */
export function useFcmNotifications(): void {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const permission = useNotificationPermissionStore((state) => state.permission);
  const syncPermission = useNotificationPermissionStore((state) => state.syncPermission);
  const registeredTokenRef = useRef<string | null>(null);
  const swRegistrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined);

  useEffect(() => {
    syncPermission();
  }, [syncPermission]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !isFirebaseConfigured()) {
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }

    let cancelled = false;
    let unsubscribeOnMessage: Unsubscribe | undefined;

    const setupFcm = async () => {
      try {
        const messaging = await getFirebaseMessaging();
        if (!messaging || cancelled) return;

        unsubscribeOnMessage = onMessage(messaging, (payload) => {
          const action = payload.data?.action;

          if (action === 'NOTIFICATION_READ' && payload.data?.notificationId) {
            applyNotificationReadToCache(queryClient, payload.data.notificationId);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
            return;
          }

          if (action === 'NOTIFICATIONS_ALL_READ') {
            applyAllNotificationsReadToCache(queryClient);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
            return;
          }

          const title = payload.notification?.title || payload.data?.title || 'New Notification';
          const body = payload.notification?.body || payload.data?.body || '';
          if (body) {
            toast.info(title, body);
          } else {
            toast.info(title);
          }

          void showBrowserNotificationPopup(
            title,
            body,
            payload.data,
            swRegistrationRef.current
          );

          void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
        });

        // Only register token if notification permission has been granted
        if (Notification.permission !== 'granted' || cancelled) {
          return;
        }

        const swRegistration = await registerFirebaseServiceWorker();
        if (cancelled) return;
        swRegistrationRef.current = swRegistration;

        const token = await getToken(messaging, {
          vapidKey: FIREBASE_VAPID_KEY,
          serviceWorkerRegistration: swRegistration,
        });

        if (!token || cancelled) return;

        if (registeredTokenRef.current !== token) {
          await registerCompanyDeviceTokenApi(token, 'WEB');
          registeredTokenRef.current = token;
          try {
            localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
          } catch {
            // Ignore storage errors in restricted browser contexts
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('[FCM] Failed to initialize B2B web push notifications:', err);
        }
      }
    };

    void setupFcm();

    return () => {
      cancelled = true;
      unsubscribeOnMessage?.();
    };
  }, [isAuthenticated, accessToken, permission, queryClient]);
}
