/**
 * ==============================================================================
 * Notifications Controller
 * File: notification.controller.ts
 *
 * Implements HTTP handling, context extraction, and standard JSON envelope formatting.
 * Strictly adheres to Clean Architecture: 0 SQL, 0 Prisma calls.
 * ==============================================================================
 */

import { Request, Response } from 'express';
import { INotificationService } from '../types/notification.types';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { UnauthorizedError } from '@shared/errors/app.error';
import { NOTIFICATION_MESSAGES } from '../constants/notifications.constants';
import {
  adminListNotificationsQuerySchema,
  companyDeviceTokenSchema,
  deactivateCompanyDeviceSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from '../validations/notification.validation';

export class NotificationController {
  constructor(private readonly service: INotificationService) {}

  // ============================================================================
  // Helpers
  // ============================================================================

  private getDriverId(req: Request, res: Response): string {
    const driverId =
      res.locals.driverId ||
      (req.headers['x-driver-id'] as string) ||
      (req.query.driverId as string);

    if (!driverId) {
      throw new UnauthorizedError('Driver context is required');
    }
    return String(driverId);
  }

  private getCompanyId(req: Request, res: Response): string {
    const companyId =
      res.locals.companyId ||
      (req.headers['x-company-id'] as string) ||
      (req.query.companyId as string);

    if (!companyId) {
      throw new UnauthorizedError('Company context is required');
    }
    return String(companyId);
  }

  private getAdminUserId(_req: Request, res: Response): string {
    const userId = res.locals.user?.sub || res.locals.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Admin context is required');
    }
    return String(userId);
  }

  // ============================================================================
  // Driver Handlers
  // ============================================================================

  public async getDriverNotifications(req: Request, res: Response): Promise<void> {
    const driverId = this.getDriverId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getDriverNotifications(driverId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getDriverUnreadNotifications(req: Request, res: Response): Promise<void> {
    const driverId = this.getDriverId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getDriverUnreadNotifications(driverId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getDriverReadNotifications(req: Request, res: Response): Promise<void> {
    const driverId = this.getDriverId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getDriverReadNotifications(driverId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markDriverNotificationRead(req: Request, res: Response): Promise<void> {
    const driverId = this.getDriverId(req, res);
    const { id } = notificationIdParamSchema.parse(req.params);
    const data = await this.service.markDriverNotificationRead(driverId, id);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markAllDriverNotificationsRead(req: Request, res: Response): Promise<void> {
    const driverId = this.getDriverId(req, res);
    const data = await this.service.markAllDriverNotificationsRead(driverId);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  // ============================================================================
  // Company Handlers
  // ============================================================================

  public async getCompanyNotifications(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getCompanyNotifications(companyId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getCompanyUnreadNotifications(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getCompanyUnreadNotifications(companyId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getCompanyReadNotifications(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getCompanyReadNotifications(companyId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markCompanyNotificationRead(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const { id } = notificationIdParamSchema.parse(req.params);
    const data = await this.service.markCompanyNotificationRead(companyId, id);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markAllCompanyNotificationsRead(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const data = await this.service.markAllCompanyNotificationsRead(companyId);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async registerCompanyDevice(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const payload = companyDeviceTokenSchema.parse(req.body);
    await this.service.registerCompanyDevice(companyId, payload);
    res.status(HTTP_STATUS.OK).json({ status: 'success', message: NOTIFICATION_MESSAGES.DEVICE_TOKEN_REGISTERED });
  }

  public async deactivateCompanyDevice(req: Request, res: Response): Promise<void> {
    const companyId = this.getCompanyId(req, res);
    const { fcmToken } = deactivateCompanyDeviceSchema.parse(req.body);
    await this.service.deactivateCompanyDevice(companyId, fcmToken);
    res.status(HTTP_STATUS.OK).json({ status: 'success', message: NOTIFICATION_MESSAGES.DEVICE_TOKEN_DEACTIVATED });
  }

  // ============================================================================
  // Admin Handlers
  // ============================================================================

  public async getAdminNotifications(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const query = adminListNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getAdminNotifications(userId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getAdminUnreadNotifications(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getAdminUnreadNotifications(userId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async getAdminReadNotifications(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await this.service.getAdminReadNotifications(userId, query);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markAdminNotificationRead(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const { id } = notificationIdParamSchema.parse(req.params);
    const data = await this.service.markAdminNotificationRead(userId, id);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async markAllAdminNotificationsRead(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const data = await this.service.markAllAdminNotificationsRead(userId);
    res.status(HTTP_STATUS.OK).json({ status: 'success', data });
  }

  public async registerAdminDevice(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const payload = companyDeviceTokenSchema.parse(req.body);
    await this.service.registerAdminDevice(userId, payload);
    res.status(200).json({ status: 'success', message: 'Device token registered' });
  }

  public async deactivateAdminDevice(req: Request, res: Response): Promise<void> {
    const userId = this.getAdminUserId(req, res);
    const { fcmToken } = deactivateCompanyDeviceSchema.parse(req.body);
    await this.service.deactivateAdminDevice(userId, fcmToken);
    res.status(200).json({ status: 'success', message: 'Device token deactivated' });
  }
}
