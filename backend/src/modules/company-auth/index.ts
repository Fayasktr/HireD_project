/**
 * ==============================================================================
 * Company Auth Module Facade
 * File: index.ts
 * Exports the factory function createCompanyAuthModule() and all relevant types,
 * schemas, services, and middlewares for clean architectural decoupling.
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { IEmailService, emailUtil } from '../../shared/utils/email.util';
import {
  argon2PasswordHasher,
  IPasswordHasher,
} from '../../shared/security/password-hasher';
import { PrismaCompanyAuthRepository } from './repositories/company-auth.repository';
import { CompanyAuthService } from './services/company-auth.service';
import { CompanyPasskeyService } from './services/company-passkey.service';
import { CompanyPasswordResetService } from './services/company-password-reset.service';
import { CompanyAuthController } from './controllers/company-auth.controller';
import { createCompanyAuthRouter, createCompanyProfileRouter } from './routes/company-auth.routes';
import { CompanyTokenService, companyTokenService } from './services/company-token.service';
import type {
  CompanyAuthModule,
  ICompanyAuthRepository,
  ICompanyTokenService,
} from './types/company-auth.types';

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

export * from './types/company-auth.types';
export * from './validations/company-auth.validation';
export * from './middlewares/company-auth.middleware';
export { PrismaCompanyAuthRepository } from './repositories/company-auth.repository';
export { CompanyAuthService } from './services/company-auth.service';
export { CompanyPasswordResetService } from './services/company-password-reset.service';
export { CompanyPasskeyService } from './services/company-passkey.service';
export { CompanyAuthController } from './controllers/company-auth.controller';
export { createCompanyAuthRouter, createCompanyProfileRouter } from './routes/company-auth.routes';
export { CompanyTokenService, companyTokenService };
