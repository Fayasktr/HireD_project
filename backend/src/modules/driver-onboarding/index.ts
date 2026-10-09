import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverOnboardingController } from './driver-onboarding.controller.js';
import { PrismaDriverOnboardingRepository } from './driver-onboarding.repository.js';
import { createDriverOnboardingRouter } from './driver-onboarding.routes.js';
import { DriverOnboardingService } from './driver-onboarding.service.js';
import { S3DriverDocumentStorage } from './s3-document-storage.service.js';

export function createDriverOnboardingModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverOnboardingRepository(db);
  const service = new DriverOnboardingService(repository, new S3DriverDocumentStorage());
  const controller = new DriverOnboardingController(service);
  return { repository, service, controller, router: createDriverOnboardingRouter(controller) };
}
