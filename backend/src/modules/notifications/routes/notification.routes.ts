/**
 * ==============================================================================
 * Notification Route Definitions
 * File: notification.routes.ts
 *
 * Exposes role-scoped routers for Drivers, Companies, and Admins.
 * ==============================================================================
 */

import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware';
import { asyncHandler } from '../../../shared/utils/async.handler.util';
import { NotificationController } from '../controllers/notification.controller';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware';
import { createCompanyAuthMiddleware } from '../../company-auth/middlewares/company-auth.middleware';

export function createDriverNotificationRouter(
  controller: NotificationController,
  applyAuth = true
): Router {
  const router = Router();
  if (applyAuth) {
    router.use(createDriverAccessTokenMiddleware());
  }

  router.get('/unread', asyncHandler(controller.getDriverUnreadNotifications.bind(controller)));
  router.get('/read', asyncHandler(controller.getDriverReadNotifications.bind(controller)));
  router.get('/', asyncHandler(controller.getDriverNotifications.bind(controller)));
  router.patch('/mark-all-read', asyncHandler(controller.markAllDriverNotificationsRead.bind(controller)));
  router.patch('/:id/read', asyncHandler(controller.markDriverNotificationRead.bind(controller)));

  return router;
}

export function createCompanyNotificationRouter(
  controller: NotificationController,
  applyAuth = true
): Router {
  const router = Router();
  if (applyAuth) {
    router.use(createCompanyAuthMiddleware());
  }

  router.get('/unread', asyncHandler(controller.getCompanyUnreadNotifications.bind(controller)));
  router.get('/read', asyncHandler(controller.getCompanyReadNotifications.bind(controller)));
  router.get('/', asyncHandler(controller.getCompanyNotifications.bind(controller)));
  router.patch('/mark-all-read', asyncHandler(controller.markAllCompanyNotificationsRead.bind(controller)));
  router.patch('/:id/read', asyncHandler(controller.markCompanyNotificationRead.bind(controller)));
  router.post('/device-token', asyncHandler(controller.registerCompanyDevice.bind(controller)));
  router.delete('/device-token', asyncHandler(controller.deactivateCompanyDevice.bind(controller)));

  return router;
}

export function createAdminNotificationRouter(controller: NotificationController): Router {
  const router = Router();
  router.use(authenticateAdmin());

  router.get('/unread', asyncHandler(controller.getAdminUnreadNotifications.bind(controller)));
  router.get('/read', asyncHandler(controller.getAdminReadNotifications.bind(controller)));
  router.get('/', asyncHandler(controller.getAdminNotifications.bind(controller)));
  router.patch('/mark-all-read', asyncHandler(controller.markAllAdminNotificationsRead.bind(controller)));
  router.patch('/:id/read', asyncHandler(controller.markAdminNotificationRead.bind(controller)));
  router.post('/device-token', asyncHandler(controller.registerAdminDevice.bind(controller)));
  router.delete('/device-token', asyncHandler(controller.deactivateAdminDevice.bind(controller)));

  return router;
}
