import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverTripsController } from './controllers/driver-trips.controller.js';
import { PrismaDriverTripsRepository } from './repositories/driver-trips.repository.js';
import { createDriverTripHistoryRouter, createDriverTripsRouter } from './routes/driver-trips.routes.js';
import { DriverTripsService } from './services/driver-trips.service.js';
import { S3DriverDocumentStorage } from '../driver-onboarding/services/s3-document-storage.service.js';

export function createDriverTripsModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverTripsRepository(db);
  const service = new DriverTripsService(repository, new S3DriverDocumentStorage());
  const controller = new DriverTripsController(service);
  return {
    repository, service, controller,
    router: createDriverTripsRouter(controller),
    historyRouter: createDriverTripHistoryRouter(controller),
    driverRouter: createDriverDriverRouter(controller),
  };
}

import { Router } from 'express';
import { createDriverAccessTokenMiddleware } from '../driver-auth/middlewares/driver-auth.middleware.js';
import { asyncHandler } from '../../shared/utils/async.handler.util.js';

function createDriverDriverRouter(controller: DriverTripsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/concerns/:concernId', asyncHandler(controller.getConcern.bind(controller)));
  router.get('/support-contact', asyncHandler(controller.getSupportContact.bind(controller)));
  return router;
}
