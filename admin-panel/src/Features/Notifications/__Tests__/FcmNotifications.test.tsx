import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { NotificationPermissionBanner } from '@/Features/Notifications/Components/NotificationPermissionBanner'
import {
  applyAdminNotificationReadToCache,
  applyAllAdminNotificationsReadToCache,
  useNotificationPermissionStore,
} from '@/Features/Notifications/Hooks/useFcmNotifications'
import { NOTIFICATION_QUERY_KEYS } from '@/Features/Notifications/Hooks/useNotifications'
import type { NotificationListResponse } from '@/Features/Notifications/Types'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { AuthAdmin } from '@/Features/Auth/Types'

vi.mock('@/Lib/Firebase', () => ({
  isFirebaseConfigured: () => true,
  FIREBASE_VAPID_KEY: 'test-vapid',
  getFirebaseMessaging: vi.fn().mockResolvedValue(null),
  registerFirebaseServiceWorker: vi.fn().mockResolvedValue(undefined),
}))

describe('Admin FCM Notifications', () => {
  beforeEach(() => {
    useAuthStore.setState({
      admin: {
        id: 'admin-1',
        email: 'admin@hired.test',
        name: 'Ops Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
      } satisfies AuthAdmin,
      accessToken: 'token-123',
      status: 'authenticated',
    })
    useNotificationPermissionStore.setState({
      permission: 'default',
      isRequesting: false,
      isDismissed: false,
    })
  })

  it('renders Chrome notification permission banner when permission is default', () => {
    const requestPermission = vi.fn().mockResolvedValue('granted')
    useNotificationPermissionStore.setState({ requestPermission })

    render(<NotificationPermissionBanner />)

    expect(screen.getByText('Enable real-time desktop alerts')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Enable Notifications' }))
    expect(requestPermission).toHaveBeenCalledTimes(1)
  })

  it('hides permission banner when permission is already granted', () => {
    useNotificationPermissionStore.setState({ permission: 'granted' })
    const { container } = render(<NotificationPermissionBanner />)
    expect(container.firstChild).toBeNull()
  })

  it('updates React Query notification cache on silent read-sync', () => {
    const queryClient = new QueryClient()
    const key = NOTIFICATION_QUERY_KEYS.list()
    queryClient.setQueryData(key, {
      unreadCount: 2,
      totalCount: 2,
      notifications: [
        { id: 'n-1', isMarkAsRead: false, isRead: false, readAt: null },
        { id: 'n-2', isMarkAsRead: false, isRead: false, readAt: null },
      ],
    })

    applyAdminNotificationReadToCache(queryClient, 'n-1')
    const afterSingle = queryClient.getQueryData<NotificationListResponse>(key)
    expect(afterSingle?.unreadCount).toBe(1)
    expect(afterSingle?.notifications[0].isMarkAsRead).toBe(true)

    applyAllAdminNotificationsReadToCache(queryClient)
    const afterAll = queryClient.getQueryData<NotificationListResponse>(key)
    expect(afterAll?.unreadCount).toBe(0)
    expect(afterAll?.notifications[1].isMarkAsRead).toBe(true)
  })
})
