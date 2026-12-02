import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import type { DriverDocumentStorage } from '../../shared/storage/private-object-storage';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage';
import { DriverOnboardingController } from './controllers/driver-onboarding.controller';
import { PrismaDriverOnboardingRepository } from './repositories/driver-onboarding.repository';
import { createDriverOnboardingRouter } from './routes/driver-onboarding.routes';
import { DriverOnboardingService } from './services/driver-onboarding.service';
import { PrismaDriverAuthRepository } from '../driver-auth/repositories/driver-auth.repository';
import { DriverSessionService } from '../driver-auth/services/driver-session.service';
import type { DriverDetailsController } from '../driver-details/controllers/driver-details.controller';
import { createDriverDetailsModule } from '../driver-details/index';
import { PrismaRegionRepository } from '../regions/repositories/region.repository';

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
