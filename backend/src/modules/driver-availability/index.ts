import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import {
  createLeaveRequestsModule,
  ILeaveRequestService,
} from '@modules/leave-requests/index';
import { DriverAvailabilityController } from './controllers/driver-availability.controller';
import { PrismaDriverAvailabilityRepository } from './repositories/driver-availability.repository';
import { createDriverAvailabilityRouter } from './routes/driver-availability.routes';
import { DriverAvailabilityService } from './services/driver-availability.service';

export function createDriverAvailabilityModule(
  db: PrismaClient = defaultPrisma,
  leaveRequestService?: ILeaveRequestService,
) {
  const leaveService = leaveRequestService ?? createLeaveRequestsModule(db).service;
  const repository = new PrismaDriverAvailabilityRepository(db);
  const service = new DriverAvailabilityService(repository, leaveService);
  const controller = new DriverAvailabilityController(service);
  return {
    repository,
    service,
    controller,
    router: createDriverAvailabilityRouter(controller),
  };
}
