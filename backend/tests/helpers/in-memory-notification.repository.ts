/**
 * ==============================================================================
 * In-Memory Notification Repository for Testing
 * File: in-memory-notification.repository.ts
 *
 * Implements INotificationRepository for unit & integration testing without DB coupling.
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import {
  CreateNotificationInput,
  INotificationRepository,
  NotificationDto,
  NotificationScope,
} from '../../src/modules/notifications/types/notification.types.js';

export class InMemoryNotificationRepository implements INotificationRepository {
  private notifications = new Map<string, NotificationDto>();

  public seedNotification(notification: NotificationDto): void {
    this.notifications.set(notification.id, notification);
  }

  public clear(): void {
    this.notifications.clear();
  }

  async create(data: CreateNotificationInput): Promise<NotificationDto> {
    const id = randomUUID();
    const now = new Date().toISOString();

    const record: NotificationDto = {
      id,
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

    this.notifications.set(id, record);
    return record;
  }

  async findById(id: string): Promise<NotificationDto | null> {
    return this.notifications.get(id) ?? null;
  }

  async findByDriverId(
    driverId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const all = Array.from(this.notifications.values()).filter(
      (n) => n.driverId === driverId
    );

    const filtered = all.filter((n) => {
      if (filter?.isMarkAsRead !== undefined && n.isMarkAsRead !== filter.isMarkAsRead) return false;
      if (filter?.type && n.type !== filter.type) return false;
      return true;
    });

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const unreadCount = all.filter((n) => !n.isMarkAsRead).length;

    return {
      notifications: filtered.slice(skip, skip + limit),
      totalCount: filtered.length,
      unreadCount,
    };
  }

  async findByCompanyId(
    companyId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const all = Array.from(this.notifications.values()).filter(
      (n) => n.companyId === companyId
    );

    const filtered = all.filter((n) => {
      if (filter?.isMarkAsRead !== undefined && n.isMarkAsRead !== filter.isMarkAsRead) return false;
      if (filter?.type && n.type !== filter.type) return false;
      return true;
    });

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const unreadCount = all.filter((n) => !n.isMarkAsRead).length;

    return {
      notifications: filtered.slice(skip, skip + limit),
      totalCount: filtered.length,
      unreadCount,
    };
  }

  async findByUserId(
    userId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const all = Array.from(this.notifications.values()).filter(
      (n) => n.userId === userId
    );

    const filtered = all.filter((n) => {
      if (filter?.isMarkAsRead !== undefined && n.isMarkAsRead !== filter.isMarkAsRead) return false;
      if (filter?.type && n.type !== filter.type) return false;
      return true;
    });

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const unreadCount = all.filter((n) => !n.isMarkAsRead).length;

    return {
      notifications: filtered.slice(skip, skip + limit),
      totalCount: filtered.length,
      unreadCount,
    };
  }

  async findAllAdmin(
    filter?: { driverId?: string; companyId?: string; userId?: string; isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    let list = Array.from(this.notifications.values());

    if (filter?.driverId) list = list.filter((n) => n.driverId === filter.driverId);
    if (filter?.companyId) list = list.filter((n) => n.companyId === filter.companyId);
    if (filter?.userId) list = list.filter((n) => n.userId === filter.userId);
    if (filter?.isMarkAsRead !== undefined) list = list.filter((n) => n.isMarkAsRead === filter.isMarkAsRead);
    if (filter?.type) list = list.filter((n) => n.type === filter.type);

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const unreadCount = list.filter((n) => !n.isMarkAsRead).length;

    return {
      notifications: list.slice(skip, skip + limit),
      totalCount: list.length,
      unreadCount,
    };
  }

  async markAsRead(id: string, scope?: NotificationScope): Promise<NotificationDto | null> {
    const record = this.notifications.get(id);
    if (!record) return null;

    if (scope?.driverId && record.driverId !== scope.driverId) return null;
    if (scope?.companyId && record.companyId !== scope.companyId) return null;
    if (scope?.userId && record.userId !== scope.userId) return null;

    const updated: NotificationDto = {
      ...record,
      isMarkAsRead: true,
      isRead: true,
      readAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.notifications.set(id, updated);
    return updated;
  }

  async markAllAsRead(scope: NotificationScope): Promise<number> {
    let affected = 0;
    const now = new Date().toISOString();

    for (const [id, record] of this.notifications.entries()) {
      if (record.isMarkAsRead) continue;

      let matches = false;
      if (scope.driverId && record.driverId === scope.driverId) matches = true;
      if (scope.companyId && record.companyId === scope.companyId) matches = true;
      if (scope.userId && record.userId === scope.userId) matches = true;

      if (matches) {
        this.notifications.set(id, {
          ...record,
          isMarkAsRead: true,
          isRead: true,
          readAt: now,
          updatedAt: now,
        });
        affected++;
      }
    }

    return affected;
  }
}
