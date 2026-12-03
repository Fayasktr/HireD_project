import { firebaseMessaging } from '@config/firebase.config';
import { NotificationController } from './controllers/notification.controller';
import { PrismaAdminDeviceRepository } from './repositories/admin-device.repository';
import { PrismaCompanyDeviceRepository } from './repositories/company-device.repository';
import { PrismaDriverDeviceRepository } from './repositories/driver-device.repository';
import { PrismaNotificationRepository } from './repositories/notification.repository';
import {
  createAdminNotificationRouter,
  createCompanyNotificationRouter,
  createDriverNotificationRouter,
} from './routes/notification.routes';
import { NotificationService } from './services/notification.service';
import type { INotificationPublisher, INotificationService } from './types/notification.types';

export const notificationService = new NotificationService(
  new PrismaDriverDeviceRepository(),
  new PrismaNotificationRepository(),
  firebaseMessaging,
  new PrismaCompanyDeviceRepository(),
  new PrismaAdminDeviceRepository(),
);

export const noopNotificationService: INotificationPublisher = {
  async sendToDriver() { return false; },
  async sendToDrivers() { return 0; },
  async sendToCompany() { return false; },
  async sendToAdmin() { return false; },
};

export * from './types/notification.types';
export * from './validations/notification.validation';
export * from './repositories/admin-device.repository';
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
