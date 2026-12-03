import { httpClient } from '@/Lib/Http/Client'
import { NOTIFICATION_ENDPOINTS } from './Endpoints'
import type {
  ListNotificationsParams,
  NotificationListResponse,
  MarkNotificationReadResult,
  MarkAllNotificationsReadResult,
} from '../Types'

export const notificationApi = {
  getNotifications: async (params?: ListNotificationsParams): Promise<NotificationListResponse> => {
    const res = await httpClient.get(NOTIFICATION_ENDPOINTS.BASE, { params })
    return res.data?.data || res.data
  },

  getUnreadNotifications: async (params?: { page?: number; limit?: number }): Promise<NotificationListResponse> => {
    const res = await httpClient.get(NOTIFICATION_ENDPOINTS.UNREAD, { params })
    return res.data?.data || res.data
  },

  markNotificationRead: async (id: string): Promise<MarkNotificationReadResult> => {
    const res = await httpClient.patch(NOTIFICATION_ENDPOINTS.MARK_READ(id), {})
    return res.data?.data || res.data
  },

  markAllNotificationsRead: async (): Promise<MarkAllNotificationsReadResult> => {
    const res = await httpClient.patch(NOTIFICATION_ENDPOINTS.MARK_ALL_READ, {})
    return res.data?.data || res.data
  },

  registerDeviceToken: async (fcmToken: string, platform = 'WEB'): Promise<void> => {
    await httpClient.post(NOTIFICATION_ENDPOINTS.DEVICE_TOKEN, { fcmToken, platform })
  },

  deactivateDeviceToken: async (fcmToken: string): Promise<void> => {
    await httpClient.delete(NOTIFICATION_ENDPOINTS.DEVICE_TOKEN, { data: { fcmToken } })
  },
}
