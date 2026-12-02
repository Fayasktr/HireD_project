import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { prismaService } from '@/shared/database/prisma.js';
import type { ITripActivityLogger } from '@/shared/ports/trip-activity-logger.port.js';
import { TripLogsController } from './controllers/trip-logs.controller.js';
import { TripLogsRepository } from './repositories/trip-logs.repository.js';
import { createTripLogsRouter, createTripTimelineRouter } from './routes/trip-logs.routes.js';
import { TripLogsService } from './services/trip-logs.service.js';

export interface TripLogsModule {
  router: Router;
  tripsRouter: Router;
  service: TripLogsService;
  activityLogger: ITripActivityLogger;
  controller: TripLogsController;
}

export function createTripLogsModule(
  prisma: PrismaClient = prismaService.client,
): TripLogsModule {
  const repository = new TripLogsRepository(prisma);
  const service = new TripLogsService(repository);
  const controller = new TripLogsController(service);

  return {
    router: createTripLogsRouter(controller),
    tripsRouter: createTripTimelineRouter(controller),
    service,
    activityLogger: service,
    controller,
  };
}
