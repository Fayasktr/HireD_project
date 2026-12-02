import { BatchResponse, MulticastMessage } from 'firebase-admin/messaging';
import { NotFoundError } from '@/shared/errors/app.error.js';
import { ICompanyDeviceRepository } from '../repositories/company-device.repository.js';
import { IDriverDeviceRepository } from '../repositories/driver-device.repository.js';
import {
  CreateNotificationInput,
  INotificationRepository,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationDto,
  NotificationListResponse,
} from '../types/notification.types.js';

// no-op notification repository for non-db test contexts
export const noopNotificationRepository: INotificationRepository = {
  async create(data: CreateNotificationInput): Promise<NotificationDto> {
    const now = new Date().toISOString();
    return {
      id: '00000000-0000-0000-0000-000000000000',
      userId: data.userId ?? null,
      driverId: data.driverId ?? null,
      companyId: data.companyId ?? null,
      title: data.title,
      body: data.body,
      type: data.type ?? 'GENERAL',
      data: data.data ?? {},
      isMarkAsRead: false,
      isRead: false,
      readAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },
  async findById(): Promise<NotificationDto | null> {
    return null;
  },
  async findByDriverId() {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findByCompanyId() {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findByUserId() {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findAllAdmin() {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async markAsRead(): Promise<NotificationDto | null> {
    return null;
  },
  async markAllAsRead(): Promise<number> {
    return 0;
  },
};

export const noopDriverDeviceRepository: IDriverDeviceRepository = {
  async findActiveDevicesByDriverId() {
    return [];
  },
  async findActiveDevicesByDriverIds() {
    return [];
  },
  async deactivateDevice() {},
  async deactivateByTokens() {},
};

export const noopCompanyDeviceRepository: ICompanyDeviceRepository = {
  async upsertDevice() {},
  async findActiveDevicesByCompanyId() {
    return [];
  },
  async deactivateDevice() {},
  async deactivateByTokens() {},
};

// format paginated notification response
export function toNotificationListResponse(
  result: { notifications: NotificationDto[]; totalCount: number; unreadCount: number },
  page: number,
  limit: number
): NotificationListResponse {
  return {
    notifications: result.notifications,
    totalCount: result.totalCount,
    unreadCount: result.unreadCount,
    page,
    limit,
    hasMore: page * limit < result.totalCount,
  };
}

// format mark-read response or throw not found
export function toMarkNotificationReadResult(updated: NotificationDto | null): MarkNotificationReadResult {
  if (!updated) {
    throw new NotFoundError('Notification not found or access denied');
  }
  return {
    id: updated.id,
    isMarkAsRead: true,
    readAt: updated.readAt ?? new Date().toISOString(),
  };
}

// format mark-all-read response
export function toMarkAllNotificationsReadResult(affectedCount: number): MarkAllNotificationsReadResult {
  return {
    affectedCount,
    markedAt: new Date().toISOString(),
  };
}

// build FCM multicast message
export function buildMulticastFcmMessage(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, string>
): MulticastMessage {
  return {
    tokens,
    notification: { title, body },
    data: data ?? {},
    android: {
      priority: 'high',
      notification: {
        channelId: 'hired_high_importance',
        sound: 'default',
      },
    },
    apns: {
      payload: {
        aps: {
          alert: { title, body },
          sound: 'default',
          badge: 1,
        },
      },
    },
  };
}

// build Web Push FCM multicast message for company B2B portal
export function buildWebMulticastFcmMessage(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, string>
): MulticastMessage {
  return {
    tokens,
    notification: { title, body },
    data: data ?? {},
    webpush: {
      notification: {
        title,
        body,
      },
    },
  };
}

// build silent data-only FCM multicast message (for cross-tab/device real-time state sync)
export function buildSilentDataMulticastFcmMessage(
  tokens: string[],
  data: Record<string, string>
): MulticastMessage {
  return {
    tokens,
    data,
    webpush: {
      headers: {
        Urgency: 'high',
      },
    },
  };
}

// extract invalid or unregistered FCM tokens from multicast response
export function collectStaleFcmTokens(response: BatchResponse, tokens: string[]): string[] {
  const staleTokens: string[] = [];
  response.responses.forEach((resp, idx) => {
    if (!resp.success && resp.error) {
      const code = resp.error.code;
      if (
        code === 'messaging/invalid-registration-token' ||
        code === 'messaging/registration-token-not-registered'
      ) {
        staleTokens.push(tokens[idx]);
      }
    }
  });
  return staleTokens;
}
