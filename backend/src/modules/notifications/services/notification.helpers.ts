import { BatchResponse, MulticastMessage } from 'firebase-admin/messaging';
import { NotFoundError } from '@shared/errors/app.error';
import {
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationDto,
  NotificationListResponse,
} from '../types/notification.types';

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
