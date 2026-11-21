/**
 * ==============================================================================
 * Unified Notification Service
 * File: notification.service.ts
 *
 * Coordinates cross-actor persistent in-app notifications and Firebase push alerts.
 * Fail-Safe Invariant: Push alert network failures never interrupt or fail operations.
 * ==============================================================================
 */

import { Messaging, MulticastMessage } from 'firebase-admin/messaging';
import { logger } from '@shared/utils/logger.util.js';
import { firebaseMessaging as defaultMessaging } from '@config/firebase.config.js';
import { NotFoundError } from '@shared/errors/app.error.js';
import {
  IDriverDeviceRepository,
  PrismaDriverDeviceRepository,
} from '../repositories/driver-device.repository.js';
import {
  PrismaNotificationRepository,
} from '../repositories/notification.repository.js';
import {
  CreateNotificationInput,
  INotificationRepository,
  INotificationService,
  ListNotificationsQuery,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationDto,
  NotificationListResponse,
  SendAdminNotificationPayload,
  SendCompanyNotificationPayload,
  SendDriverNotificationPayload,
} from '../types/notification.types.js';

// no-op repository for non-db test contexts
const noopNotificationRepository: INotificationRepository = {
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
  async findByDriverId(): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findByCompanyId(): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findByUserId(): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async findAllAdmin(): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    return { notifications: [], totalCount: 0, unreadCount: 0 };
  },
  async markAsRead(): Promise<NotificationDto | null> {
    return null;
  },
  async markAllAsRead(): Promise<number> {
    return 0;
  },
};

const noopDriverDeviceRepository: IDriverDeviceRepository = {
  async findActiveDevicesByDriverId() {
    return [];
  },
  async findActiveDevicesByDriverIds() {
    return [];
  },
  async deactivateDevice() {},
  async deactivateByTokens() {},
};

export class NotificationService implements INotificationService {
  private readonly notificationRepo: INotificationRepository;
  private readonly messaging: Messaging;

  constructor(
    private readonly deviceRepo: IDriverDeviceRepository = new PrismaDriverDeviceRepository(),
    notificationRepoOrMessaging?: INotificationRepository | Messaging,
    messaging?: Messaging,
  ) {
    const defaultRepo =
      deviceRepo instanceof PrismaDriverDeviceRepository
        ? new PrismaNotificationRepository()
        : noopNotificationRepository;

    if (notificationRepoOrMessaging && 'sendEachForMulticast' in notificationRepoOrMessaging) {
      this.messaging = notificationRepoOrMessaging as Messaging;
      this.notificationRepo = defaultRepo;
    } else {
      this.notificationRepo =
        (notificationRepoOrMessaging as INotificationRepository) ?? defaultRepo;
      this.messaging = messaging ?? defaultMessaging;
    }
  }

  /**
   * Persists in-app notification and dispatches FCM push alerts to active driver devices.
   */
  async sendToDriver(payload: SendDriverNotificationPayload): Promise<boolean> {
    const notificationType = payload.type ?? payload.data?.type ?? 'GENERAL';

    // 1. In-App Persistence (Fail-Closed to DB error, or logged defensively)
    try {
      await this.notificationRepo.create({
        driverId: payload.driverId,
        title: payload.title,
        body: payload.body,
        type: notificationType,
        data: payload.data,
      });
    } catch (err) {
      logger.error(
        { err, driverId: payload.driverId },
        'Failed to persist in-app notification for driver; continuing with push attempt'
      );
    }

    // 2. FCM Push Notification (Fail-Safe, never throws)
    try {
      if (!this.messaging) {
        logger.warn(
          { driverId: payload.driverId },
          'Firebase Messaging is not initialized; skipping push notification',
        );
        return false;
      }

      const devices = await this.deviceRepo.findActiveDevicesByDriverId(payload.driverId);
      if (devices.length === 0) {
        logger.debug(
          { driverId: payload.driverId },
          'No active FCM devices found for driver; push skipped but in-app notification recorded',
        );
        return false;
      }

      const tokens = devices.map((d) => d.fcmToken);
      const successCount = await this.dispatchMulticast(tokens, payload.title, payload.body, payload.data);
      return successCount > 0;
    } catch (err) {
      logger.error(
        { err, driverId: payload.driverId },
        'Non-blocking error during driver push notification dispatch',
      );
      return false;
    }
  }

  /**
   * Broadcasts notification to multiple drivers with persistence and multicast FCM.
   */
  async sendToDrivers(
    driverIds: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
    type?: string
  ): Promise<number> {
    if (driverIds.length === 0) return 0;
    const notificationType = type ?? data?.type ?? 'GENERAL';

    // 1. In-App Persistence for each driver
    await Promise.allSettled(
      driverIds.map((driverId) =>
        this.notificationRepo.create({
          driverId,
          title,
          body,
          type: notificationType,
          data,
        })
      )
    );

    // 2. FCM Multicast
    try {
      if (!this.messaging) {
        logger.warn('Firebase Messaging is not initialized; skipping broadcast push');
        return 0;
      }

      const devices = await this.deviceRepo.findActiveDevicesByDriverIds(driverIds);
      if (devices.length === 0) return 0;

      const tokens = devices.map((d) => d.fcmToken);
      return await this.dispatchMulticast(tokens, title, body, data);
    } catch (err) {
      logger.error(
        { err, driverCount: driverIds.length },
        'Non-blocking error during batch driver push notification dispatch',
      );
      return 0;
    }
  }

  /**
   * Ingests in-app notification for a registered Company.
   */
  async sendToCompany(payload: SendCompanyNotificationPayload): Promise<boolean> {
    try {
      await this.notificationRepo.create({
        companyId: payload.companyId,
        title: payload.title,
        body: payload.body,
        type: payload.type ?? payload.data?.type ?? 'GENERAL',
        data: payload.data,
      });
      return true;
    } catch (err) {
      logger.error({ err, companyId: payload.companyId }, 'Failed to persist company notification');
      return false;
    }
  }

  /**
   * Ingests in-app notification for an Admin user.
   */
  async sendToAdmin(payload: SendAdminNotificationPayload): Promise<boolean> {
    try {
      await this.notificationRepo.create({
        userId: payload.userId,
        title: payload.title,
        body: payload.body,
        type: payload.type ?? payload.data?.type ?? 'GENERAL',
        data: payload.data,
      });
      return true;
    } catch (err) {
      logger.error({ err, userId: payload.userId }, 'Failed to persist admin notification');
      return false;
    }
  }

  // ============================================================================
  // Driver Notification Operations
  // ============================================================================

  async getDriverNotifications(
    driverId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;

    const { notifications, totalCount, unreadCount } = await this.notificationRepo.findByDriverId(
      driverId,
      {
        page,
        limit,
        isMarkAsRead: query?.isMarkAsRead,
        type: query?.type,
      }
    );

    return {
      notifications,
      totalCount,
      unreadCount,
      page,
      limit,
      hasMore: page * limit < totalCount,
    };
  }

  async getDriverUnreadNotifications(
    driverId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getDriverNotifications(driverId, { ...query, isMarkAsRead: false });
  }

  async getDriverReadNotifications(
    driverId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getDriverNotifications(driverId, { ...query, isMarkAsRead: true });
  }

  async markDriverNotificationRead(
    driverId: string,
    notificationId: string
  ): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { driverId });
    if (!updated) {
      throw new NotFoundError('Notification not found or access denied');
    }

    return {
      id: updated.id,
      isMarkAsRead: true,
      readAt: updated.readAt ?? new Date().toISOString(),
    };
  }

  async markAllDriverNotificationsRead(driverId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ driverId });
    return {
      affectedCount,
      markedAt: new Date().toISOString(),
    };
  }

  // ============================================================================
  // Company Notification Operations
  // ============================================================================

  async getCompanyNotifications(
    companyId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;

    const { notifications, totalCount, unreadCount } = await this.notificationRepo.findByCompanyId(
      companyId,
      {
        page,
        limit,
        isMarkAsRead: query?.isMarkAsRead,
        type: query?.type,
      }
    );

    return {
      notifications,
      totalCount,
      unreadCount,
      page,
      limit,
      hasMore: page * limit < totalCount,
    };
  }

  async getCompanyUnreadNotifications(
    companyId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getCompanyNotifications(companyId, { ...query, isMarkAsRead: false });
  }

  async getCompanyReadNotifications(
    companyId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getCompanyNotifications(companyId, { ...query, isMarkAsRead: true });
  }

  async markCompanyNotificationRead(
    companyId: string,
    notificationId: string
  ): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { companyId });
    if (!updated) {
      throw new NotFoundError('Notification not found or access denied');
    }

    return {
      id: updated.id,
      isMarkAsRead: true,
      readAt: updated.readAt ?? new Date().toISOString(),
    };
  }

  async markAllCompanyNotificationsRead(companyId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ companyId });
    return {
      affectedCount,
      markedAt: new Date().toISOString(),
    };
  }

  // ============================================================================
  // Admin Notification Operations
  // ============================================================================

  async getAdminNotifications(
    userId: string,
    query?: ListNotificationsQuery & { driverId?: string; companyId?: string; all?: boolean }
  ): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;

    // If query.all is true or specific driver/company target is specified, query all admin-visible records
    const isGlobalQuery = query?.all || Boolean(query?.driverId || query?.companyId);

    const { notifications, totalCount, unreadCount } = isGlobalQuery
      ? await this.notificationRepo.findAllAdmin({
          driverId: query?.driverId,
          companyId: query?.companyId,
          userId: query?.all ? undefined : (query?.driverId || query?.companyId ? undefined : userId),
          isMarkAsRead: query?.isMarkAsRead,
          page,
          limit,
          type: query?.type,
        })
      : await this.notificationRepo.findByUserId(userId, {
          page,
          limit,
          isMarkAsRead: query?.isMarkAsRead,
          type: query?.type,
        });

    return {
      notifications,
      totalCount,
      unreadCount,
      page,
      limit,
      hasMore: page * limit < totalCount,
    };
  }

  async getAdminUnreadNotifications(
    userId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getAdminNotifications(userId, { ...query, isMarkAsRead: false });
  }

  async getAdminReadNotifications(
    userId: string,
    query?: ListNotificationsQuery
  ): Promise<NotificationListResponse> {
    return this.getAdminNotifications(userId, { ...query, isMarkAsRead: true });
  }

  async markAdminNotificationRead(
    userId: string,
    notificationId: string
  ): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { userId });
    if (!updated) {
      throw new NotFoundError('Notification not found or access denied');
    }

    return {
      id: updated.id,
      isMarkAsRead: true,
      readAt: updated.readAt ?? new Date().toISOString(),
    };
  }

  async markAllAdminNotificationsRead(userId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ userId });
    return {
      affectedCount,
      markedAt: new Date().toISOString(),
    };
  }

  // ============================================================================
  // Private Multicast Dispatcher
  // ============================================================================

  private async dispatchMulticast(
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<number> {
    const message: MulticastMessage = {
      tokens,
      notification: {
        title,
        body,
      },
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
            alert: {
              title,
              body,
            },
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await this.messaging.sendEachForMulticast(message);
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

    if (staleTokens.length > 0) {
      logger.info({ staleCount: staleTokens.length }, 'Deactivating unregistered FCM tokens');
      for (const token of staleTokens) {
        await this.deviceRepo.deactivateDevice(token);
      }
    }

    return response.successCount;
  }
}

export const notificationService = new NotificationService();
export const noopNotificationService: INotificationService = new NotificationService(
  noopDriverDeviceRepository,
  noopNotificationRepository,
  undefined as unknown as Messaging,
);
