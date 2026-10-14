import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverTripsController } from './driver-trips.controller.js';
import { PrismaDriverTripsRepository } from './driver-trips.repository.js';
import { createDriverTripsRouter } from './driver-trips.routes.js';
import { DriverTripsService } from './driver-trips.service.js';
import { S3DriverDocumentStorage } from '../driver-onboarding/s3-document-storage.service.js';

export function createDriverTripsModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverTripsRepository(db);
  const service = new DriverTripsService(repository, new S3DriverDocumentStorage());
  const controller = new DriverTripsController(service);
  return { repository, service, controller, router: createDriverTripsRouter(controller) };
}
