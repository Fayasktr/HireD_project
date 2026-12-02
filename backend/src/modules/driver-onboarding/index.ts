import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import type { DriverDocumentStorage } from '@/shared/storage/private-object-storage.js';
import { S3DriverDocumentStorage } from '@/infrastructure/storage/s3-private-object-storage.js';
import { DriverOnboardingController } from './controllers/driver-onboarding.controller.js';
import { PrismaDriverOnboardingRepository } from './repositories/driver-onboarding.repository.js';
import { createDriverOnboardingRouter } from './routes/driver-onboarding.routes.js';
import { DriverOnboardingService } from './services/driver-onboarding.service.js';
import { PrismaDriverAuthRepository } from '@/modules/driver-auth/repositories/driver-auth.repository.js';
import { DriverSessionService } from '@/modules/driver-auth/services/driver-session.service.js';
import type { DriverDetailsController } from '@/modules/driver-details/controllers/driver-details.controller.js';
import { createDriverDetailsModule } from '@/modules/driver-details/index.js';
import { PrismaRegionRepository } from '@/modules/regions/repositories/region.repository.js';

export type DriverOnboardingModuleDeps = {
  storage?: DriverDocumentStorage;
  profilePictureController?: DriverDetailsController;
};

export function createDriverOnboardingModule(
  db: PrismaClient = defaultPrisma,
  deps: DriverOnboardingModuleDeps = {},
) {
  const repository = new PrismaDriverOnboardingRepository(db);
  const sessionIssuer = new DriverSessionService(new PrismaDriverAuthRepository(db));
  const storage = deps.storage ?? new S3DriverDocumentStorage();
  const regions = new PrismaRegionRepository(db);
  const service = new DriverOnboardingService(repository, storage, sessionIssuer, regions);
  const controller = new DriverOnboardingController(service);
  const profilePictureController = deps.profilePictureController ?? createDriverDetailsModule(db).controller;
  return {
    repository,
    service,
    controller,
    router: createDriverOnboardingRouter(controller, profilePictureController),
  };
}
