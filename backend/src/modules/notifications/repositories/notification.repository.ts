/**
 * ==============================================================================
 * Prisma Notification Repository
 * File: notification.repository.ts
 *
 * Implements persistent data access for unified notifications across all actors.
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';
import {
  CreateNotificationInput,
  INotificationRepository,
  NotificationDto,
  NotificationScope,
} from '../types/notification.types.js';

function mapNotificationToDto(record: any): NotificationDto {
  return {
    id: record.id,
    userId: record.userId ?? null,
    driverId: record.driverId ?? null,
    companyId: record.companyId ?? null,
    title: record.title,
    body: record.body,
    type: record.type,
    data: (record.data as Record<string, any>) ?? {},
    isMarkAsRead: Boolean(record.isMarkAsRead),
    isRead: Boolean(record.isMarkAsRead),
    readAt: record.readAt ? record.readAt.toISOString() : null,
    createdAt: record.createdAt instanceof Date ? record.createdAt.toISOString() : String(record.createdAt),
    updatedAt: record.updatedAt instanceof Date ? record.updatedAt.toISOString() : String(record.updatedAt),
  };
}

export class PrismaNotificationRepository implements INotificationRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async create(data: CreateNotificationInput): Promise<NotificationDto> {
    const record = await this.prisma.notification.create({
      data: {
        userId: data.userId ?? null,
        driverId: data.driverId ?? null,
        companyId: data.companyId ?? null,
        title: data.title,
        body: data.body,
        type: data.type ?? 'GENERAL',
        data: (data.data as Prisma.InputJsonValue) ?? {},
        isMarkAsRead: false,
      },
    });

    return mapNotificationToDto(record);
  }

  async findById(id: string): Promise<NotificationDto | null> {
    const record = await this.prisma.notification.findUnique({
      where: { id },
    });
    return record ? mapNotificationToDto(record) : null;
  }

  async findByDriverId(
    driverId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      driverId,
      ...(filter?.isMarkAsRead !== undefined ? { isMarkAsRead: filter.isMarkAsRead } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
    };

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [records, totalCount, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { driverId, isMarkAsRead: false } }),
    ]);

    return {
      notifications: records.map(mapNotificationToDto),
      totalCount,
      unreadCount,
    };
  }

  async findByCompanyId(
    companyId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      companyId,
      userId: null,
      ...(filter?.isMarkAsRead !== undefined ? { isMarkAsRead: filter.isMarkAsRead } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
    };

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [records, totalCount, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { companyId, userId: null, isMarkAsRead: false } }),
    ]);

    return {
      notifications: records.map(mapNotificationToDto),
      totalCount,
      unreadCount,
    };
  }

  async findByUserId(
    userId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(filter?.isMarkAsRead !== undefined ? { isMarkAsRead: filter.isMarkAsRead } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
    };

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [records, totalCount, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isMarkAsRead: false } }),
    ]);

    return {
      notifications: records.map(mapNotificationToDto),
      totalCount,
      unreadCount,
    };
  }

  async findAllAdmin(
    filter?: { driverId?: string; companyId?: string; userId?: string; isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      ...(filter?.driverId ? { driverId: filter.driverId } : {}),
      ...(filter?.companyId ? { companyId: filter.companyId } : {}),
      ...(filter?.userId ? { userId: filter.userId } : {}),
      ...(filter?.isMarkAsRead !== undefined ? { isMarkAsRead: filter.isMarkAsRead } : {}),
      ...(filter?.type ? { type: filter.type } : {}),
    };

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const skip = (page - 1) * limit;

    const unreadWhere: Prisma.NotificationWhereInput = {
      ...where,
      isMarkAsRead: false,
    };

    const [records, totalCount, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: unreadWhere }),
    ]);

    return {
      notifications: records.map(mapNotificationToDto),
      totalCount,
      unreadCount,
    };
  }

  async markAsRead(id: string, scope?: NotificationScope): Promise<NotificationDto | null> {
    const where: Prisma.NotificationWhereInput = {
      id,
      ...(scope?.driverId ? { driverId: scope.driverId } : {}),
      ...(scope?.companyId
        ? { companyId: scope.companyId, ...(!scope.userId ? { userId: null } : {}) }
        : {}),
      ...(scope?.userId ? { userId: scope.userId } : {}),
    };

    const existing = await this.prisma.notification.findFirst({ where });
    if (!existing) return null;

    const updated = await this.prisma.notification.update({
      where: { id: existing.id },
      data: {
        isMarkAsRead: true,
        readAt: existing.readAt ?? new Date(),
      },
    });

    return mapNotificationToDto(updated);
  }

  async markAllAsRead(scope: NotificationScope): Promise<number> {
    const where: Prisma.NotificationWhereInput = {
      isMarkAsRead: false,
      ...(scope.driverId ? { driverId: scope.driverId } : {}),
      ...(scope.companyId
        ? { companyId: scope.companyId, ...(!scope.userId ? { userId: null } : {}) }
        : {}),
      ...(scope.userId ? { userId: scope.userId } : {}),
    };

    const result = await this.prisma.notification.updateMany({
      where,
      data: {
        isMarkAsRead: true,
        readAt: new Date(),
      },
    });

    return result.count;
  }
}
