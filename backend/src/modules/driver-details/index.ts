import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverDetailsController } from './controllers/driver-details.controller.js';
import { PrismaDriverDetailsRepository } from './repositories/driver-details.repository.js';
import { createDriverDetailsRouter } from './routes/driver-details.routes.js';
import { DriverDetailsService } from './services/driver-details.service.js';
import { S3DriverDocumentStorage } from '../driver-onboarding/services/s3-document-storage.service.js';
import { S3DriverProfileImageStorage } from './services/s3-profile-image-storage.service.js';

export function createDriverDetailsModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverDetailsRepository(db);
  const service = new DriverDetailsService(repository, new S3DriverDocumentStorage(), new S3DriverProfileImageStorage());
  const controller = new DriverDetailsController(service);
  return { repository, service, controller, router: createDriverDetailsRouter(controller) };
}
