import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverAvailabilityController } from './controllers/driver-availability.controller.js';
import { PrismaDriverAvailabilityRepository } from './repositories/driver-availability.repository.js';
import { createDriverAvailabilityRouter } from './routes/driver-availability.routes.js';
import { DriverAvailabilityService } from './services/driver-availability.service.js';

export function createDriverAvailabilityModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverAvailabilityRepository(db);
  const service = new DriverAvailabilityService(repository);
  const controller = new DriverAvailabilityController(service);
  return { repository, service, controller, router: createDriverAvailabilityRouter(controller) };
}
