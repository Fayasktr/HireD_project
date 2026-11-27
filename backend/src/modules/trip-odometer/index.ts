import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { TripOdometerController } from './controllers/trip-odometer.controller.js';
import { TripOdometerRepository } from './repositories/trip-odometer.repository.js';
import {
  createDriverOdometerRouter,
  createStaffOdometerRouter,
} from './routes/trip-odometer.routes.js';
import { TripOdometerService } from './services/trip-odometer.service.js';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port.js';

export interface TripOdometerModule {
  driverRouter: Router;
  staffRouter: Router;
  service: TripOdometerService;
  controller: TripOdometerController;
  repository: TripOdometerRepository;
}

export function createTripOdometerModule(
  prisma: PrismaClient,
  activityLogger?: ITripActivityLogger,
): TripOdometerModule {
  const repository = new TripOdometerRepository(prisma);
  const service = new TripOdometerService(repository, activityLogger);
  const controller = new TripOdometerController(service);
  const driverRouter = createDriverOdometerRouter(controller);
  const staffRouter = createStaffOdometerRouter(controller);

  return {
    driverRouter,
    staffRouter,
    service,
    controller,
    repository,
  };
}
