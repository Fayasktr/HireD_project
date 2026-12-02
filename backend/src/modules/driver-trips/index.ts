import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { env, isBrevoEmailConfigured } from '@config/env.config';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { getSharedRouteDistanceProvider } from '@shared/routing/cached-route-distance.provider';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';
import { asyncHandler } from '@shared/utils/async.handler.util';
import { createDriverAccessTokenMiddleware } from '@modules/driver-auth/middlewares/driver-auth.middleware';
import { INotificationPublisher, notificationService as defaultNotificationService } from '@modules/notifications/index';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';
import type { ITripSupportContactResolver } from '@shared/ports/trip-support-contact.port';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage';
import { DriverTripsController } from './controllers/driver-trips.controller';
import { PrismaDriverTripsRepository } from './repositories/driver-trips.repository';
import { createDriverTripHistoryRouter, createDriverTripsRouter } from './routes/driver-trips.routes';
import { DriverTripsService } from './services/driver-trips.service';
import { TripOtpEmailRepository } from './repositories/trip-otp-email.repository';
import { createTripOtpLinkRouter } from './routes/trip-otp-link.routes';

export { TripOtpEmailRepository };

export type DriverTripsModuleDeps = {
  storage?: PrivateObjectStorage;
  notificationService?: INotificationPublisher;
  routeDistanceProvider?: IRouteDistanceProvider;
  activityLogger?: ITripActivityLogger;
  tripSupportContactResolver?: ITripSupportContactResolver;
};

export function createDriverTripsModule(
  db: PrismaClient = defaultPrisma,
  deps: DriverTripsModuleDeps = {},
) {
  const repository = new PrismaDriverTripsRepository(db, undefined, isBrevoEmailConfigured);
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
