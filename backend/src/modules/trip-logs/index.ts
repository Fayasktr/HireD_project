import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { prismaService } from '@shared/database/prisma';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';
import { TripLogsController } from './controllers/trip-logs.controller';
import { TripLogsRepository } from './repositories/trip-logs.repository';
import { createTripTimelineRouter } from './routes/trip-logs.routes';
import { TripLogsService } from './services/trip-logs.service';

export interface TripLogsModule {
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
    tripsRouter: createTripTimelineRouter(controller),
    service,
    activityLogger: service,
    controller,
  };
}
