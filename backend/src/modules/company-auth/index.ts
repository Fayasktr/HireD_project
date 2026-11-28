/**
 * ==============================================================================
 * Company Auth Module Facade
 * File: index.ts
 * Exports the factory function createCompanyAuthModule() and all relevant types,
 * schemas, services, and middlewares for clean architectural decoupling.
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { IEmailService, emailUtil } from '../../shared/utils/email.util.js';
import {
  argon2PasswordHasher,
  IPasswordHasher,
} from '../../shared/security/password-hasher.js';
import { PrismaCompanyAuthRepository } from './repositories/company-auth.repository.js';
import { CompanyAuthService } from './services/company-auth.service.js';
import { CompanyPasskeyService } from './services/company-passkey.service.js';
import { CompanyPasswordResetService } from './services/company-password-reset.service.js';
import { CompanyAuthController } from './controllers/company-auth.controller.js';
import { createCompanyAuthRouter, createCompanyProfileRouter } from './routes/company-auth.routes.js';
import { CompanyTokenService, companyTokenService } from './services/company-token.service.js';
import type {
  CompanyAuthModule,
  ICompanyAuthRepository,
  ICompanyTokenService,
} from './types/company-auth.types.js';

export function createCompanyAuthModule(
  dbClientOrRepository: PrismaClient | ICompanyAuthRepository = defaultPrisma,
  tokenService: ICompanyTokenService = companyTokenService,
  emailService: IEmailService = emailUtil,
  passwordHasher: IPasswordHasher = argon2PasswordHasher
): CompanyAuthModule {
  const repository =
    typeof (dbClientOrRepository as ICompanyAuthRepository).findCompanyByEmail === 'function'
      ? (dbClientOrRepository as ICompanyAuthRepository)
      : new PrismaCompanyAuthRepository(dbClientOrRepository as PrismaClient);

  const passwordResetService = new CompanyPasswordResetService(
    repository,
    emailService,
    passwordHasher
  );
  const authService = new CompanyAuthService(
    repository,
    tokenService,
    emailService,
    passwordHasher,
    passwordResetService
  );
  const passkeyService = new CompanyPasskeyService(repository, tokenService);
  const controller = new CompanyAuthController(authService, passkeyService);
  const router = createCompanyAuthRouter(controller, tokenService);
  const profileRouter = createCompanyProfileRouter(controller, tokenService);

  return {
    repository,
    authService,
    passkeyService,
    controller,
    router,
    profileRouter,
  };
}

export * from './types/company-auth.types.js';
export * from './validations/company-auth.validation.js';
export * from './middlewares/company-auth.middleware.js';
export { PrismaCompanyAuthRepository } from './repositories/company-auth.repository.js';
export { CompanyAuthService } from './services/company-auth.service.js';
export { CompanyPasswordResetService } from './services/company-password-reset.service.js';
export { CompanyPasskeyService } from './services/company-passkey.service.js';
export { CompanyAuthController } from './controllers/company-auth.controller.js';
export { createCompanyAuthRouter, createCompanyProfileRouter } from './routes/company-auth.routes.js';
export { CompanyTokenService, companyTokenService };
