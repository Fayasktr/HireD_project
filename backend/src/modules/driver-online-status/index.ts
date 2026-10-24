import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverOnlineStatusController } from './controllers/driver-online-status.controller.js';
import { PrismaDriverOnlineStatusRepository } from './repositories/driver-online-status.repository.js';
import { createDriverOnlineStatusRouter } from './routes/driver-online-status.routes.js';
import { DriverOnlineStatusService } from './services/driver-online-status.service.js';

export function createDriverOnlineStatusModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverOnlineStatusRepository(db);
  const service = new DriverOnlineStatusService(repository);
  const controller = new DriverOnlineStatusController(service);
  return {
    repository,
    service,
    controller,
    router: createDriverOnlineStatusRouter(controller),
  };
}
