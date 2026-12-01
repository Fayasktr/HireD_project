import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { env } from '@config/env.config.js';
import { prisma as defaultPrisma } from '@shared/database/prisma.js';
import { getSharedRouteDistanceProvider } from '@shared/routing/cached-route-distance.provider.js';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { asyncHandler } from '@shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '@modules/driver-auth/middlewares/driver-auth.middleware.js';
import { INotificationService, notificationService as defaultNotificationService } from '@modules/notifications/index.js';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port.js';
import type { ITripSupportContactResolver } from '@shared/ports/trip-support-contact.port.js';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage.js';
import { DriverTripsController } from './controllers/driver-trips.controller.js';
import { PrismaDriverTripsRepository } from './repositories/driver-trips.repository.js';
import { createDriverTripHistoryRouter, createDriverTripsRouter } from './routes/driver-trips.routes.js';
import { DriverTripsService } from './services/driver-trips.service.js';
import { TripOtpEmailRepository } from './repositories/trip-otp-email.repository.js';
import { createTripOtpLinkRouter } from './routes/trip-otp-link.routes.js';

export { TripOtpEmailRepository };
export { signTripOtpLink } from './services/trip-otp-link.service.js';

export type DriverTripsModuleDeps = {
  storage?: PrivateObjectStorage;
  notificationService?: INotificationService;
  routeDistanceProvider?: IRouteDistanceProvider;
  activityLogger?: ITripActivityLogger;
  tripSupportContactResolver?: ITripSupportContactResolver;
};

export function createDriverTripsModule(
  db: PrismaClient = defaultPrisma,
  deps: DriverTripsModuleDeps = {},
) {
  const repository = new PrismaDriverTripsRepository(db, undefined, Boolean(env.TRIP_OTP_LINK_SECRET));
  const storage = deps.storage ?? new S3DriverDocumentStorage();
  const notifier = deps.notificationService ?? defaultNotificationService;
  const mapsApiKey = (env.MAP_API ?? env.GOOGLE_MAPS_API_KEY)?.trim();
  const routeDistanceProvider =
    deps.routeDistanceProvider ??
    (mapsApiKey ? getSharedRouteDistanceProvider() : undefined);
  const service = new DriverTripsService(
    repository,
    storage,
    undefined,
    notifier,
    routeDistanceProvider,
    deps.activityLogger,
    deps.tripSupportContactResolver,
  );
  const controller = new DriverTripsController(service);
  return {
    repository, service, controller,
    router: createDriverTripsRouter(controller),
    historyRouter: createDriverTripHistoryRouter(controller),
    driverRouter: createDriverDriverRouter(controller),
    otpLinkRouter: env.TRIP_OTP_LINK_SECRET
      ? createTripOtpLinkRouter(new TripOtpEmailRepository(db), env.TRIP_OTP_LINK_SECRET)
      : null,
  };
}

function createDriverDriverRouter(controller: DriverTripsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/concerns/:concernId', asyncHandler(controller.getConcern.bind(controller)));
  return router;
}
