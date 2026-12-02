import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { argon2PasswordHasher } from '../../shared/security/index';
import { onboardingTokenService } from '../driver-onboarding/services/onboarding-token.service';
import { PrismaDriverAuthRepository } from './repositories/driver-auth.repository';
import { DriverAuthController } from './controllers/driver-auth.controller';
import { createDriverAuthRouter } from './routes/driver-auth.routes';
import { DriverAuthService } from './services/driver-auth.service';
import { DriverPasswordResetService } from './services/driver-password-reset.service';
import { DriverSessionService } from './services/driver-session.service';
import { createPhoneOtpVerifier } from './services/phone-otp.verifier';
import { driverTokenService } from './services/driver-token.service';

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
