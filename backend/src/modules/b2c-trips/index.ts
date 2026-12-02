import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { B2CTripsController } from './controllers/b2c-trips.controller.js';
import { B2CTripsRepository } from './repositories/b2c-trips.repository.js';
import { createPublicTrackingRouter, createStaffB2CRouter } from './routes/b2c-trips.routes.js';
import { B2CTripsService } from './services/b2c-trips.service.js';
import type { ITripActivityLogger } from '@/shared/ports/trip-activity-logger.port.js';
import type { IApprovalsService } from '@/modules/admin-approvals/types/approvals.types.js';

export interface B2CTripsModule {
  staffRouter: Router;
  trackingRouter: Router;
  service: B2CTripsService;
  controller: B2CTripsController;
  repository: B2CTripsRepository;
}

export function createB2CTripsModule(
  prisma: PrismaClient,
  activityLogger?: ITripActivityLogger,
  approvalsService?: IApprovalsService,
): B2CTripsModule {
  const repository = new B2CTripsRepository(prisma);
  const service = new B2CTripsService(repository, activityLogger, approvalsService);
  const controller = new B2CTripsController(service);
  const staffRouter = createStaffB2CRouter(controller);
  const trackingRouter = createPublicTrackingRouter(controller);

  return {
    staffRouter,
    trackingRouter,
    service,
    controller,
    repository,
  };
}
