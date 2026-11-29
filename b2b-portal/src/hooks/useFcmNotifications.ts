import { useEffect, useRef } from 'react';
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

/**
 * Registers the B2B portal Web Push FCM token when authenticated and listens
 * for foreground FCM messages + silent read-sync events in real time.
 */
export function useFcmNotifications(): void {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const registeredTokenRef = useRef<string | null>(null);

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

        // Subscribe to foreground messages regardless of whether token registration succeeds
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

          void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
        });

        let permission = Notification.permission;
        if (permission === 'default') {
          permission = await Notification.requestPermission();
        }
        if (permission !== 'granted' || cancelled) {
          return;
        }

        const swRegistration = await registerFirebaseServiceWorker();
        if (cancelled) return;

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
  }, [isAuthenticated, accessToken, queryClient]);
}
