import type { NotificationType } from '../Constants/NotificationsConstants'

export type { NotificationType }

export interface NotificationItem {
  id: string
  userId?: string | null
  driverId?: string | null
  companyId?: string | null
  title: string
  body: string
  type: NotificationType
  data?: Record<string, unknown>
  isMarkAsRead: boolean
  isRead?: boolean
  readAt?: string | null
  createdAt: string
  updatedAt?: string
}

export interface ListNotificationsParams {
  page?: number
  limit?: number
  isMarkAsRead?: boolean
  type?: NotificationType
  all?: boolean
  driverId?: string
  companyId?: string
}

export interface NotificationListResponse {
  notifications: NotificationItem[]
  totalCount: number
  unreadCount: number
  page: number
  limit: number
  hasMore: boolean
}

export interface MarkNotificationReadResult {
  id: string
  isMarkAsRead: boolean
  readAt: string
}

export interface MarkAllNotificationsReadResult {
  affectedCount: number
}
