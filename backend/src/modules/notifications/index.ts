/**
 * ==============================================================================
 * Notifications Module Facade & DI Factory
 * File: index.ts
 * ==============================================================================
 */

import {
  NotificationController,
} from './controllers/notification.controller.js';
import {
  createAdminNotificationRouter,
  createCompanyNotificationRouter,
  createDriverNotificationRouter,
} from './routes/notification.routes.js';
import {
  notificationService,
} from './services/notification.service.js';
import {
  INotificationService,
} from './types/notification.types.js';

export * from './types/notification.types.js';
export * from './validations/notification.validation.js';
export * from './repositories/company-device.repository.js';
export * from './repositories/driver-device.repository.js';
export * from './repositories/notification.repository.js';
export * from './services/notification.service.js';
export * from './controllers/notification.controller.js';
export * from './routes/notification.routes.js';

export interface NotificationModule {
  service: INotificationService;
  controller: NotificationController;
  driverRouter: ReturnType<typeof createDriverNotificationRouter>;
  companyRouter: ReturnType<typeof createCompanyNotificationRouter>;
  adminRouter: ReturnType<typeof createAdminNotificationRouter>;
}

export function createNotificationModule(
  service: INotificationService = notificationService
): NotificationModule {
  const controller = new NotificationController(service);
  return {
    service,
    controller,
    driverRouter: createDriverNotificationRouter(controller),
    companyRouter: createCompanyNotificationRouter(controller),
    adminRouter: createAdminNotificationRouter(controller),
  };
}
