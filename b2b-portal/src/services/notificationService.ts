import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import { apiClient } from './api/apiClient';

export interface CompanyNotificationItem {
  id: string;
  userId?: string | null;
  driverId?: string | null;
  companyId?: string | null;
  title: string;
  body: string;
  type: string;
  data?: Record<string, unknown>;
  isMarkAsRead: boolean;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CompanyNotificationListData {
  notifications: CompanyNotificationItem[];
  totalCount: number;
  unreadCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

interface NotificationApiEnvelope<T> {
  status?: string;
  success?: boolean;
  data: T;
}

export interface ListCompanyNotificationsParams {
  filter?: 'all' | 'unread';
  page?: number;
  limit?: number;
}

/**
 * Fetch company notifications (all or unread).
 * GET /api/v1/company/notifications or /unread
 */
export async function getCompanyNotificationsApi(
  params: ListCompanyNotificationsParams = {},
  signal?: AbortSignal
): Promise<CompanyNotificationListData> {
  const { filter = 'all', page = 1, limit = 20 } = params;
  const baseUrl =
    filter === 'unread' ? API_ENDPOINTS.NOTIFICATIONS.UNREAD : API_ENDPOINTS.NOTIFICATIONS.BASE;
  const query = `?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`;

  const res = await apiClient.get<NotificationApiEnvelope<CompanyNotificationListData>>(
    `${baseUrl}${query}`,
    {
      requiresAuth: true,
      signal,
    }
  );

  return (
    res?.data ?? {
      notifications: [],
      totalCount: 0,
      unreadCount: 0,
      page,
      limit,
      hasMore: false,
    }
  );
}

/**
 * Mark a single company notification as read.
 * PATCH /api/v1/company/notifications/:id/read
 */
export async function markCompanyNotificationReadApi(id: string): Promise<void> {
  await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id), undefined, {
    requiresAuth: true,
  });
}

/**
 * Mark all company notifications as read.
 * PATCH /api/v1/company/notifications/mark-all-read
 */
export async function markAllCompanyNotificationsReadApi(): Promise<void> {
  await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ, undefined, {
    requiresAuth: true,
  });
}

/**
 * Register a Web Push FCM token for the current company session.
 * POST /api/v1/company/notifications/device-token
 */
export async function registerCompanyDeviceTokenApi(
  fcmToken: string,
  platform = 'WEB'
): Promise<void> {
  await apiClient.post(
    API_ENDPOINTS.NOTIFICATIONS.DEVICE_TOKEN,
    { fcmToken, platform },
    { requiresAuth: true }
  );
}

/**
 * Deactivate a Web Push FCM token on logout.
 * DELETE /api/v1/company/notifications/device-token
 */
export async function deactivateCompanyDeviceTokenApi(fcmToken: string): Promise<void> {
  await apiClient.delete(API_ENDPOINTS.NOTIFICATIONS.DEVICE_TOKEN, {
    requiresAuth: true,
    body: JSON.stringify({ fcmToken }),
  });
}
