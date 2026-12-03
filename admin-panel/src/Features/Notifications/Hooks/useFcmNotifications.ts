import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useQueryClient } from '@tanstack/react-query'
import { getToken, onMessage, type Unsubscribe } from 'firebase/messaging'
import {
  FIREBASE_VAPID_KEY,
  getFirebaseMessaging,
  isFirebaseConfigured,
  registerFirebaseServiceWorker,
} from '@/Lib/Firebase'
import { notificationApi } from '@/Features/Notifications/Api/NotificationApi'
import { NOTIFICATION_QUERY_KEYS } from '@/Features/Notifications/Hooks/useNotifications'
import type { NotificationListResponse } from '@/Features/Notifications/Types'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useToastStore } from '@/Store/UseToastStore'

export const ADMIN_FCM_TOKEN_STORAGE_KEY = 'admin_fcm_token'

export type BrowserNotificationPermission = NotificationPermission | 'unsupported'

function getBrowserPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

interface NotificationPermissionState {
  permission: BrowserNotificationPermission
  isRequesting: boolean
  isDismissed: boolean
  syncPermission: () => void
  requestPermission: () => Promise<BrowserNotificationPermission>
  dismissBanner: () => void
}

export const useNotificationPermissionStore = create<NotificationPermissionState>((set) => ({
  permission: getBrowserPermission(),
  isRequesting: false,
  isDismissed: false,
  syncPermission: () => {
    set({ permission: getBrowserPermission() })
  },
  requestPermission: async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      set({ permission: 'unsupported' })
      return 'unsupported'
    }
    if (Notification.permission === 'granted') {
      set({ permission: 'granted' })
      return 'granted'
    }
    set({ isRequesting: true })
    try {
      const result = await Notification.requestPermission()
      set({ permission: result, isRequesting: false })
      return result
    } catch {
      const fallback = getBrowserPermission()
      set({ permission: fallback, isRequesting: false })
      return fallback
    }
  },
  dismissBanner: () => set({ isDismissed: true }),
}))

async function showBrowserNotificationPopup(
  title: string,
  body: string,
  data: Record<string, string> | undefined,
  swRegistration: ServiceWorkerRegistration | undefined
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const tag = data?.notificationId || undefined
  const options: NotificationOptions = {
    body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag,
    data: data ?? {},
  }

  if (swRegistration?.showNotification) {
    await swRegistration.showNotification(title, options)
    return
  }

  try {
    const notification = new Notification(title, options)
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
  } catch {
    // Ignore on platforms where window.Notification constructor is disallowed
  }
}

export function applyAdminNotificationReadToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  notificationId: string
): void {
  const now = new Date().toISOString()
  queryClient.setQueriesData<NotificationListResponse>(
    { queryKey: NOTIFICATION_QUERY_KEYS.all },
    (old) => {
      if (!old) return old
      const updatedNotifications = (old.notifications || []).map((n) =>
        n.id === notificationId
          ? { ...n, isMarkAsRead: true, isRead: true, readAt: n.readAt || now }
          : n
      )
      const newUnreadCount = Math.max(
        0,
        updatedNotifications.filter((n) => !n.isMarkAsRead && !n.isRead).length
      )
      return { ...old, unreadCount: newUnreadCount, notifications: updatedNotifications }
    }
  )
}

export function applyAllAdminNotificationsReadToCache(
  queryClient: ReturnType<typeof useQueryClient>
): void {
  const now = new Date().toISOString()
  queryClient.setQueriesData<NotificationListResponse>(
    { queryKey: NOTIFICATION_QUERY_KEYS.all },
    (old) => {
      if (!old) return old
      return {
        ...old,
        unreadCount: 0,
        notifications: (old.notifications || []).map((n) => ({
          ...n,
          isMarkAsRead: true,
          isRead: true,
          readAt: n.readAt || now,
        })),
      }
    }
  )
}

/**
 * Registers the Admin Panel Web Push (FCM) token when permission is granted and
 * listens for foreground FCM messages (showing both toast and native Chrome
 * notification popups) plus silent read-sync events in real time.
 */
export function useFcmNotifications(): void {
  const queryClient = useQueryClient()
  const admin = useAuthStore((state) => state.admin)
  const accessToken = useAuthStore((state) => state.accessToken)
  const isAuthenticated = Boolean(admin)
  const permission = useNotificationPermissionStore((state) => state.permission)
  const syncPermission = useNotificationPermissionStore((state) => state.syncPermission)
  const registeredTokenRef = useRef<string | null>(null)
  const swRegistrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)

  useEffect(() => {
    syncPermission()
  }, [syncPermission])

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !isFirebaseConfigured()) {
      return
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return
    }

    let cancelled = false
    let unsubscribeOnMessage: Unsubscribe | undefined

    const setupFcm = async () => {
      try {
        const messaging = await getFirebaseMessaging()
        if (!messaging || cancelled) return

        unsubscribeOnMessage = onMessage(messaging, (payload) => {
          const action = payload.data?.action

          if (action === 'NOTIFICATION_READ' && payload.data?.notificationId) {
            applyAdminNotificationReadToCache(queryClient, payload.data.notificationId)
            void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })
            return
          }

          if (action === 'NOTIFICATIONS_ALL_READ') {
            applyAllAdminNotificationsReadToCache(queryClient)
            void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })
            return
          }

          const title = payload.notification?.title || payload.data?.title || 'New Notification'
          const body = payload.notification?.body || payload.data?.body || ''
          useToastStore.getState().addToast({
            type: 'info',
            title,
            message: body || title,
          })

          void showBrowserNotificationPopup(
            title,
            body,
            payload.data,
            swRegistrationRef.current
          )

          void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })
        })

        if (Notification.permission !== 'granted' || cancelled) {
          return
        }

        const swRegistration = await registerFirebaseServiceWorker()
        if (cancelled) return
        swRegistrationRef.current = swRegistration

        const token = await getToken(messaging, {
          vapidKey: FIREBASE_VAPID_KEY,
          serviceWorkerRegistration: swRegistration,
        })

        if (!token || cancelled) return

        if (registeredTokenRef.current !== token) {
          await notificationApi.registerDeviceToken(token, 'WEB')
          registeredTokenRef.current = token
          try {
            localStorage.setItem(ADMIN_FCM_TOKEN_STORAGE_KEY, token)
          } catch {
            // Ignore storage errors in restricted browser contexts
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('[FCM] Failed to initialize Admin web push notifications:', err)
        }
      }
    }

    void setupFcm()

    return () => {
      cancelled = true
      unsubscribeOnMessage?.()
    }
  }, [isAuthenticated, accessToken, permission, queryClient])
}
