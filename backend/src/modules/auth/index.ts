// ==============================================================================
// Auth Module Public Facade & Factory Wiring
// Modular Monolithic architecture: wires Repository, Service, Controller & Router
// ==============================================================================

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { IAuthRepository, PrismaAuthRepository } from './repositories/auth.repository';
import { IAuthService, AuthService } from './services/auth.service';
import { IAuthController, AuthController } from './controllers/auth.controller';
import { createAdminAuthRouter, createAuthRouter } from './routes/auth.routes';
import { Argon2PasswordHasher } from './services/argon2-password-hasher';
import { JwtAccessTokenIssuer } from './services/access-token-issuer';
import { InMemoryLoginLockoutStore } from './services/login-lockout-store';
import { Router } from 'express';

export * from './types/auth.types';
export * from './repositories/auth.repository';
export * from './services/auth.service';
export * from './services/argon2-password-hasher';
export * from './services/access-token-issuer';
export * from './services/login-lockout-store';
export * from './controllers/auth.controller';
export * from './routes/auth.routes';
export * from './validations/auth.schemas';
export * from './validations/auth.validation';
export * from './middlewares/auth.middleware';
export type { IPasswordHasher } from '../../shared/security/password-hasher';

export interface AuthModule {
  repository: IAuthRepository;
  service: IAuthService;
  controller: IAuthController;
  router: Router;
  adminRouter: Router;
}

export function createAuthModule(
  customRepo?: IAuthRepository,
  dbClient: PrismaClient = defaultPrisma
): AuthModule {
  const repository = customRepo ?? new PrismaAuthRepository(dbClient);
  const passwordHasher = new Argon2PasswordHasher();
  const tokenIssuer = new JwtAccessTokenIssuer();
  const lockoutStore = new InMemoryLoginLockoutStore();
  const service = new AuthService(repository, undefined, passwordHasher, tokenIssuer, lockoutStore);
  const controller = new AuthController(service);
  const router = createAuthRouter(controller);
  const adminRouter = createAdminAuthRouter(controller);

  return {
    repository,
    service,
    controller,
    router,
    adminRouter,
  };
}
