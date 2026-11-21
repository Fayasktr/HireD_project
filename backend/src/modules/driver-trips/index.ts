import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { prisma as defaultPrisma } from '@shared/database/prisma.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { asyncHandler } from '@shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '@modules/driver-auth/middlewares/driver-auth.middleware.js';
import { INotificationService, notificationService as defaultNotificationService } from '@modules/notifications/index.js';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage.js';
import { DriverTripsController } from './controllers/driver-trips.controller.js';
import { PrismaDriverTripsRepository } from './repositories/driver-trips.repository.js';
import { createDriverTripHistoryRouter, createDriverTripsRouter } from './routes/driver-trips.routes.js';
import { DriverTripsService } from './services/driver-trips.service.js';

export type DriverTripsModuleDeps = {
  storage?: PrivateObjectStorage;
  notificationService?: INotificationService;
};

export function createDriverTripsModule(
  db: PrismaClient = defaultPrisma,
  deps: DriverTripsModuleDeps = {},
) {
  const repository = new PrismaDriverTripsRepository(db);
  const storage = deps.storage ?? new S3DriverDocumentStorage();
  const notifier = deps.notificationService ?? defaultNotificationService;
  const service = new DriverTripsService(repository, storage, undefined, notifier);
  const controller = new DriverTripsController(service);
  return {
    repository, service, controller,
    router: createDriverTripsRouter(controller),
    historyRouter: createDriverTripHistoryRouter(controller),
    driverRouter: createDriverDriverRouter(controller),
  };
}

function createDriverDriverRouter(controller: DriverTripsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/concerns/:concernId', asyncHandler(controller.getConcern.bind(controller)));
  return router;
}
