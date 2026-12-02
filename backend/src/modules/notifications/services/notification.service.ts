import type { Messaging } from 'firebase-admin/messaging';
import { logger } from '@shared/utils/logger.util';
import {
  type IAdminDeviceRepository,
  PrismaAdminDeviceRepository,
} from '../repositories/admin-device.repository';
import type { ICompanyDeviceRepository } from '../repositories/company-device.repository';
import type { IDriverDeviceRepository } from '../repositories/driver-device.repository';
import {
  INotificationRepository,
  INotificationService,
  ListNotificationsQuery,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationListResponse,
  RegisterAdminDevicePayload,
  RegisterCompanyDevicePayload,
  SendAdminNotificationPayload,
  SendCompanyNotificationPayload,
  SendDriverNotificationPayload,
} from '../types/notification.types';
import {
  buildMulticastFcmMessage,
  buildSilentDataMulticastFcmMessage,
  buildWebMulticastFcmMessage,
  collectStaleFcmTokens,
  toMarkAllNotificationsReadResult,
  toMarkNotificationReadResult,
  toNotificationListResponse,
} from './notification.helpers';

export class NotificationService implements INotificationService {
  constructor(
    private readonly deviceRepo: IDriverDeviceRepository,
    private readonly notificationRepo: INotificationRepository,
    private readonly messaging: Pick<Messaging, 'sendEachForMulticast'> | null,
    private readonly companyDeviceRepo: ICompanyDeviceRepository,
    private readonly adminDeviceRepo: IAdminDeviceRepository = new PrismaAdminDeviceRepository(),
  ) {}

  // persist in-app notification and dispatch FCM push alert to driver devices
  async sendToDriver(payload: SendDriverNotificationPayload): Promise<boolean> {
    const notificationType = payload.type ?? payload.data?.type ?? 'GENERAL';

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

    try {
      if (!this.messaging) {
        logger.warn({ driverId: payload.driverId }, 'Firebase Messaging is not initialized; skipping push notification');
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
      const successCount = await this.dispatchMulticast(this.messaging, tokens, payload.title, payload.body, payload.data);
      return successCount > 0;
    } catch (err) {
      logger.error({ err, driverId: payload.driverId }, 'Non-blocking error during driver push notification dispatch');
      return false;
    }
  }

  // broadcast notification to multiple drivers
  async sendToDrivers(
    driverIds: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
    type?: string
  ): Promise<number> {
    if (driverIds.length === 0) return 0;
    const notificationType = type ?? data?.type ?? 'GENERAL';

    const batchSize = 32;
    for (let offset = 0; offset < driverIds.length; offset += batchSize) {
      await Promise.allSettled(driverIds.slice(offset, offset + batchSize).map((driverId) =>
        this.notificationRepo.create({ driverId, title, body, type: notificationType, data })
      ));
    }

    try {
      if (!this.messaging) {
        logger.warn('Firebase Messaging is not initialized; skipping broadcast push');
        return 0;
      }

      const devices = await this.deviceRepo.findActiveDevicesByDriverIds(driverIds);
      if (devices.length === 0) return 0;

      const tokens = devices.map((d) => d.fcmToken);
      return await this.dispatchMulticast(this.messaging, tokens, title, body, data);
    } catch (err) {
      logger.error({ err, driverCount: driverIds.length }, 'Non-blocking error during batch driver push notification dispatch');
      return 0;
    }
  }

  // persist in-app notification for company and dispatch FCM web push alert
  async sendToCompany(payload: SendCompanyNotificationPayload): Promise<boolean> {
    const notificationType = payload.type ?? payload.data?.type ?? 'GENERAL';
    let createdId: string | undefined;

    if (!payload.skipPersist) {
      try {
        const created = await this.notificationRepo.create({
          companyId: payload.companyId,
          title: payload.title,
          body: payload.body,
          type: notificationType,
          data: payload.data,
        });
        createdId = created.id;
      } catch (err) {
        logger.error(
          { err, companyId: payload.companyId },
          'Failed to persist company notification; continuing with push attempt'
        );
      }
    }

    try {
      if (!this.messaging) {
        logger.warn({ companyId: payload.companyId }, 'Firebase Messaging is not initialized; skipping company push notification');
        return Boolean(createdId);
      }

      const devices = await this.companyDeviceRepo.findActiveDevicesByCompanyId(payload.companyId);
      if (devices.length === 0) {
        return Boolean(createdId);
      }

      const tokens = devices.map((d) => d.fcmToken);
      const pushData: Record<string, string> = {
        ...(payload.data ?? {}),
        type: notificationType,
        ...(createdId ? { notificationId: createdId } : {}),
        action: 'NEW_NOTIFICATION',
      };

      await this.dispatchCompanyMulticast(this.messaging, tokens, payload.title, payload.body, pushData);
      return true;
    } catch (err) {
      logger.error({ err, companyId: payload.companyId }, 'Non-blocking error during company push notification dispatch');
      return Boolean(createdId);
    }
  }

  // persist in-app notification for admin
  async sendToAdmin(payload: SendAdminNotificationPayload): Promise<boolean> {
    const notificationType = payload.type ?? payload.data?.type ?? 'GENERAL';
    let createdId: string | undefined;

    if (!payload.skipPersist) {
      try {
        const created = await this.notificationRepo.create({
          userId: payload.userId,
          title: payload.title,
          body: payload.body,
          type: notificationType,
          data: payload.data,
        });
        createdId = created.id;
      } catch (err) {
        logger.error(
          { err, userId: payload.userId },
          'Failed to persist admin notification; continuing with push attempt'
        );
      }
    }

    try {
      if (!this.messaging) {
        logger.warn({ userId: payload.userId }, 'Firebase Messaging is not initialized; skipping admin push notification');
        return Boolean(createdId);
      }

      const devices = await this.adminDeviceRepo.findActiveDevicesByUserId(payload.userId);
      if (devices.length === 0) {
        return Boolean(createdId);
      }

      const tokens = devices.map((d) => d.fcmToken);
      const pushData: Record<string, string> = {
        ...(payload.data ?? {}),
        type: notificationType,
        ...(createdId ? { notificationId: createdId } : {}),
      };
      const successCount = await this.dispatchWebMulticast(
        this.messaging,
        tokens,
        payload.title,
        payload.body,
        pushData,
        (stale) => this.adminDeviceRepo.deactivateByTokens(stale),
      );
      return Boolean(createdId) || successCount > 0;
    } catch (err) {
      logger.error({ err, userId: payload.userId }, 'Non-blocking error during admin push notification dispatch');
      return Boolean(createdId);
    }
  }

  async getDriverNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const result = await this.notificationRepo.findByDriverId(driverId, {
      page,
      limit,
      isMarkAsRead: query?.isMarkAsRead,
      type: query?.type,
    });
    return toNotificationListResponse(result, page, limit);
  }

  async getDriverUnreadNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getDriverNotifications(driverId, { ...query, isMarkAsRead: false });
  }

  async getDriverReadNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getDriverNotifications(driverId, { ...query, isMarkAsRead: true });
  }

  async markDriverNotificationRead(driverId: string, notificationId: string): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { driverId });
    return toMarkNotificationReadResult(updated);
  }

  async markAllDriverNotificationsRead(driverId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ driverId });
    return toMarkAllNotificationsReadResult(affectedCount);
  }

  async getCompanyNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const result = await this.notificationRepo.findByCompanyId(companyId, {
      page,
      limit,
      isMarkAsRead: query?.isMarkAsRead,
      type: query?.type,
    });
    return toNotificationListResponse(result, page, limit);
  }

  async getCompanyUnreadNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getCompanyNotifications(companyId, { ...query, isMarkAsRead: false });
  }

  async getCompanyReadNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getCompanyNotifications(companyId, { ...query, isMarkAsRead: true });
  }

  async markCompanyNotificationRead(companyId: string, notificationId: string): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { companyId });
    const result = toMarkNotificationReadResult(updated);
    void this.dispatchCompanySilentSync(companyId, {
      action: 'NOTIFICATION_READ',
      notificationId,
    });
    return result;
  }

  async markAllCompanyNotificationsRead(companyId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ companyId });
    const result = toMarkAllNotificationsReadResult(affectedCount);
    if (affectedCount > 0) {
      void this.dispatchCompanySilentSync(companyId, {
        action: 'NOTIFICATIONS_ALL_READ',
      });
    }
    return result;
  }

  async registerCompanyDevice(companyId: string, payload: RegisterCompanyDevicePayload): Promise<void> {
    await this.companyDeviceRepo.upsertDevice(companyId, payload.fcmToken, payload.platform ?? 'WEB');
  }

  async deactivateCompanyDevice(companyId: string, fcmToken: string): Promise<void> {
    await this.companyDeviceRepo.deactivateDevice(fcmToken, companyId);
  }

  async getAdminNotifications(
    userId: string,
    query?: ListNotificationsQuery & { driverId?: string; companyId?: string; all?: boolean }
  ): Promise<NotificationListResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const isGlobalQuery = query?.all || Boolean(query?.driverId || query?.companyId);

    const result = isGlobalQuery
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

    return toNotificationListResponse(result, page, limit);
  }

  async getAdminUnreadNotifications(userId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getAdminNotifications(userId, { ...query, isMarkAsRead: false });
  }

  async getAdminReadNotifications(userId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse> {
    return this.getAdminNotifications(userId, { ...query, isMarkAsRead: true });
  }

  async registerAdminDevice(userId: string, payload: RegisterAdminDevicePayload): Promise<void> {
    await this.adminDeviceRepo.upsertDevice(userId, payload.fcmToken, payload.platform ?? 'WEB');
  }

  async deactivateAdminDevice(userId: string, fcmToken: string): Promise<void> {
    await this.adminDeviceRepo.deactivateDevice(fcmToken, userId);
  }

  async markAdminNotificationRead(userId: string, notificationId: string): Promise<MarkNotificationReadResult> {
    const updated = await this.notificationRepo.markAsRead(notificationId, { userId });
    const result = toMarkNotificationReadResult(updated);
    void this.dispatchAdminSilentSync(userId, {
      action: 'NOTIFICATION_READ',
      notificationId: result.id,
      readAt: result.readAt,
    });
    return result;
  }

  async markAllAdminNotificationsRead(userId: string): Promise<MarkAllNotificationsReadResult> {
    const affectedCount = await this.notificationRepo.markAllAsRead({ userId });
    const result = toMarkAllNotificationsReadResult(affectedCount);
    if (affectedCount > 0) {
      void this.dispatchAdminSilentSync(userId, {
        action: 'NOTIFICATIONS_ALL_READ',
        readAt: result.markedAt,
      });
    }
    return result;
  }

  private async dispatchMulticast(
    messaging: Pick<Messaging, 'sendEachForMulticast'>,
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<number> {
    const message = buildMulticastFcmMessage(tokens, title, body, data);
    const response = await messaging.sendEachForMulticast(message);
    const staleTokens = collectStaleFcmTokens(response, tokens);

    if (staleTokens.length > 0) {
      logger.info({ staleCount: staleTokens.length }, 'Deactivating unregistered FCM tokens');
      for (const token of staleTokens) {
        await this.deviceRepo.deactivateDevice(token);
      }
    }

    return response.successCount;
  }

  private async dispatchWebMulticast(
    messaging: Pick<Messaging, 'sendEachForMulticast'>,
    tokens: string[],
    title: string,
    body: string,
    data: Record<string, string> | undefined,
    deactivateStale: (tokens: string[]) => Promise<void>,
  ): Promise<number> {
    const message = buildWebMulticastFcmMessage(tokens, title, body, data);
    const response = await messaging.sendEachForMulticast(message);
    const staleTokens = collectStaleFcmTokens(response, tokens);

    if (staleTokens.length > 0) {
      logger.info({ staleCount: staleTokens.length }, 'Deactivating unregistered web FCM tokens');
      await deactivateStale(staleTokens);
    }

    return response.successCount;
  }

  private async dispatchCompanyMulticast(
    messaging: Pick<Messaging, 'sendEachForMulticast'>,
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<number> {
    return this.dispatchWebMulticast(
      messaging,
      tokens,
      title,
      body,
      data,
      (stale) => this.companyDeviceRepo.deactivateByTokens(stale),
    );
  }

  private async dispatchAdminSilentSync(
    userId: string,
    data: Record<string, string>,
  ): Promise<void> {
    try {
      if (!this.messaging) return;
      const devices = await this.adminDeviceRepo.findActiveDevicesByUserId(userId);
      if (devices.length === 0) return;

      const tokens = devices.map((d) => d.fcmToken);
      const message = buildSilentDataMulticastFcmMessage(tokens, data);
      const response = await this.messaging.sendEachForMulticast(message);
      const staleTokens = collectStaleFcmTokens(response, tokens);

      if (staleTokens.length > 0) {
        await this.adminDeviceRepo.deactivateByTokens(staleTokens);
      }
    } catch (err) {
      logger.warn({ err, userId, action: data.action }, 'Failed to dispatch silent admin FCM sync');
    }
  }

  private async dispatchCompanySilentSync(
    companyId: string,
    data: Record<string, string>,
  ): Promise<void> {
    try {
      if (!this.messaging) return;
      const devices = await this.companyDeviceRepo.findActiveDevicesByCompanyId(companyId);
      if (devices.length === 0) return;

      const tokens = devices.map((d) => d.fcmToken);
      const message = buildSilentDataMulticastFcmMessage(tokens, data);
      const response = await this.messaging.sendEachForMulticast(message);
      const staleTokens = collectStaleFcmTokens(response, tokens);

      if (staleTokens.length > 0) {
        await this.companyDeviceRepo.deactivateByTokens(staleTokens);
      }
    } catch (err) {
      logger.warn({ err, companyId, action: data.action }, 'Failed to dispatch silent company FCM sync');
    }
  }
}
