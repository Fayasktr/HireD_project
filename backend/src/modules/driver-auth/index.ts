import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import { argon2PasswordHasher } from '@/shared/security/password-hasher.js';
import { onboardingTokenService } from '@/modules/driver-onboarding/services/onboarding-token.service.js';
import { PrismaDriverAuthRepository } from './repositories/driver-auth.repository.js';
import { DriverAuthController } from './controllers/driver-auth.controller.js';
import { createDriverAuthRouter } from './routes/driver-auth.routes.js';
import { DriverAuthService } from './services/driver-auth.service.js';
import { DriverPasswordResetService } from './services/driver-password-reset.service.js';
import { DriverSessionService } from './services/driver-session.service.js';
import { createPhoneOtpVerifier } from './services/phone-otp.verifier.js';
import { driverTokenService } from './services/driver-token.service.js';

export function createDriverAuthModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverAuthRepository(db);
  const passwordHasher = argon2PasswordHasher;
  const otpVerifier = createPhoneOtpVerifier();
  const sessionService = new DriverSessionService(repository, driverTokenService);
  const passwordResetService = new DriverPasswordResetService(repository, otpVerifier, passwordHasher);
  const service = new DriverAuthService(
    repository,
    onboardingTokenService,
    driverTokenService,
    otpVerifier,
    passwordHasher,
    sessionService,
    passwordResetService,
  );
  const controller = new DriverAuthController(service);
  return { repository, service, controller, router: createDriverAuthRouter(controller) };
}
