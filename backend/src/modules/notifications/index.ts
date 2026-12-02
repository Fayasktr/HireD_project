/**
 * ==============================================================================
 * Notifications Module Facade & DI Factory
 * File: index.ts
 * ==============================================================================
 */

import {
  NotificationController,
} from './controllers/notification.controller';
import {
  createAdminNotificationRouter,
  createCompanyNotificationRouter,
  createDriverNotificationRouter,
} from './routes/notification.routes';
import {
  notificationService,
} from './services/notification.service';
import {
  INotificationService,
} from './types/notification.types';

export * from './types/notification.types';
export * from './validations/notification.validation';
export * from './repositories/company-device.repository';
export * from './repositories/driver-device.repository';
export * from './repositories/notification.repository';
export * from './services/notification.service';
export * from './controllers/notification.controller';
export * from './routes/notification.routes';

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
