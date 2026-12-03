/**
 * ==============================================================================
 * Notifications Domain Types & Contracts
 * File: notification.types.ts
 *
 * Implements domain contracts, DTOs, repository, and service interfaces for the
 * unified notification subsystem across Drivers, Companies, and Admins.
 * ==============================================================================
 */

export interface NotificationDto {
  id: string;
  userId: string | null;
  driverId: string | null;
  companyId: string | null;
  title: string;
  body: string;
  type: string;
  data: Record<string, any>;
  isMarkAsRead: boolean;
  isRead: boolean; // Convenience alias
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationInput {
  userId?: string | null;
  driverId?: string | null;
  companyId?: string | null;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, any>;
}

export interface ListNotificationsQuery {
  page?: number;
  limit?: number;
  isMarkAsRead?: boolean;
  type?: string;
}

export interface NotificationListResponse {
  notifications: NotificationDto[];
  totalCount: number;
  unreadCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface MarkNotificationReadResult {
  id: string;
  isMarkAsRead: boolean;
  readAt: string;
}

export interface MarkAllNotificationsReadResult {
  affectedCount: number;
  markedAt: string;
}

export interface SendDriverNotificationPayload {
  driverId: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, string>;
}

export interface SendCompanyNotificationPayload {
  companyId: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, string>;
  skipPersist?: boolean;
}

export interface RegisterCompanyDevicePayload {
  fcmToken: string;
  platform?: string;
}

export interface RegisterAdminDevicePayload {
  fcmToken: string;
  platform?: string;
}

export interface SendAdminNotificationPayload {
  userId: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, string>;
  skipPersist?: boolean;
}

export interface NotificationScope {
  driverId?: string;
  companyId?: string;
  userId?: string;
}

export interface INotificationRepository {
  create(data: CreateNotificationInput): Promise<NotificationDto>;
  findById(id: string): Promise<NotificationDto | null>;
  findByDriverId(
    driverId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }>;
  findByCompanyId(
    companyId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }>;
  findByUserId(
    userId: string,
    filter?: { isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }>;
  findAllAdmin(
    filter?: { driverId?: string; companyId?: string; userId?: string; isMarkAsRead?: boolean; page?: number; limit?: number; type?: string }
  ): Promise<{ notifications: NotificationDto[]; totalCount: number; unreadCount: number }>;
  markAsRead(id: string, scope?: NotificationScope): Promise<NotificationDto | null>;
  markAllAsRead(scope: NotificationScope): Promise<number>;
}

export interface INotificationPublisher {
  sendToDriver(payload: SendDriverNotificationPayload): Promise<boolean>;
  sendToDrivers(
    driverIds: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
    type?: string
  ): Promise<number>;
  sendToCompany(payload: SendCompanyNotificationPayload): Promise<boolean>;
  sendToAdmin(payload: SendAdminNotificationPayload): Promise<boolean>;
}

export interface IDriverNotificationService {
  getDriverNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  getDriverUnreadNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  getDriverReadNotifications(driverId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  markDriverNotificationRead(driverId: string, notificationId: string): Promise<MarkNotificationReadResult>;
  markAllDriverNotificationsRead(driverId: string): Promise<MarkAllNotificationsReadResult>;
}

export interface ICompanyNotificationService {
  getCompanyNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  getCompanyUnreadNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  getCompanyReadNotifications(companyId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  markCompanyNotificationRead(companyId: string, notificationId: string): Promise<MarkNotificationReadResult>;
  markAllCompanyNotificationsRead(companyId: string): Promise<MarkAllNotificationsReadResult>;
  registerCompanyDevice(companyId: string, payload: RegisterCompanyDevicePayload): Promise<void>;
  deactivateCompanyDevice(companyId: string, fcmToken: string): Promise<void>;
}

export interface IAdminNotificationService {
  getAdminNotifications(
    userId: string,
    query?: ListNotificationsQuery & { driverId?: string; companyId?: string; all?: boolean }
  ): Promise<NotificationListResponse>;
  getAdminUnreadNotifications(userId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  getAdminReadNotifications(userId: string, query?: ListNotificationsQuery): Promise<NotificationListResponse>;
  markAdminNotificationRead(userId: string, notificationId: string): Promise<MarkNotificationReadResult>;
  markAllAdminNotificationsRead(userId: string): Promise<MarkAllNotificationsReadResult>;
  registerAdminDevice(userId: string, payload: RegisterAdminDevicePayload): Promise<void>;
  deactivateAdminDevice(userId: string, fcmToken: string): Promise<void>;
}

export interface INotificationService
  extends INotificationPublisher,
    IDriverNotificationService,
    ICompanyNotificationService,
    IAdminNotificationService {}
