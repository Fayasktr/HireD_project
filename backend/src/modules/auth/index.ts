// ==============================================================================
// Auth Module Public Facade & Factory Wiring
// Modular Monolithic architecture: wires Repository, Service, Controller & Router
// ==============================================================================

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { IAuthRepository, PrismaAuthRepository } from './repositories/auth.repository.js';
import { IAuthService, AuthService } from './services/auth.service.js';
import { IAuthController, AuthController } from './controllers/auth.controller.js';
import { createAdminAuthRouter, createAuthRouter } from './routes/auth.routes.js';
import { Argon2PasswordHasher } from './services/argon2-password-hasher.js';
import { JwtAccessTokenIssuer } from './services/access-token-issuer.js';
import { InMemoryLoginLockoutStore } from './services/login-lockout-store.js';
import { Router } from 'express';

export * from './types/auth.types.js';
export * from './repositories/auth.repository.js';
export * from './services/auth.service.js';
export * from './services/argon2-password-hasher.js';
export * from './services/access-token-issuer.js';
export * from './services/login-lockout-store.js';
export * from './controllers/auth.controller.js';
export * from './routes/auth.routes.js';
export * from './validations/auth.schemas.js';
export * from './validations/auth.validation.js';
export * from './middlewares/auth.middleware.js';
export type { IPasswordHasher } from '../../shared/security/password-hasher.js';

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
