import { Router } from 'express';
import { prisma } from '../../shared/database/prisma.js';
import { DriverNotificationController } from './controllers/driver-notification.controller.js';
import { PrismaDriverDeviceRepository } from './repositories/driver-device.repository.js';
import { createDriverNotificationRouter } from './routes/driver-notification.routes.js';
import { DriverNotificationService } from './services/driver-notification.service.js';

export function createDriverNotificationModule(): { router: Router } {
  const repository = new PrismaDriverDeviceRepository(prisma);
  const service = new DriverNotificationService(repository);
  return { router: createDriverNotificationRouter(new DriverNotificationController(service)) };
}
