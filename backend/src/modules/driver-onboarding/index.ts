import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverOnboardingController } from './controllers/driver-onboarding.controller.js';
import { PrismaDriverOnboardingRepository } from './repositories/driver-onboarding.repository.js';
import { createDriverOnboardingRouter } from './routes/driver-onboarding.routes.js';
import { DriverOnboardingService } from './services/driver-onboarding.service.js';
import { S3DriverDocumentStorage } from './services/s3-document-storage.service.js';
import { PrismaDriverAuthRepository } from '../driver-auth/repositories/driver-auth.repository.js';
import { DriverSessionService } from '../driver-auth/services/driver-session.service.js';

export function createDriverOnboardingModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverOnboardingRepository(db);
  const sessionIssuer = new DriverSessionService(new PrismaDriverAuthRepository(db));
  const service = new DriverOnboardingService(repository, new S3DriverDocumentStorage(), sessionIssuer);
  const controller = new DriverOnboardingController(service);
  return { repository, service, controller, router: createDriverOnboardingRouter(controller) };
}
