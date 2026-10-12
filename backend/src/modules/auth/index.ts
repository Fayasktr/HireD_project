// ==============================================================================
// Auth Module Public Facade & Factory Wiring
// Modular Monolithic architecture: wires Repository, Service, Controller & Router
// ==============================================================================

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { IAuthRepository, PrismaAuthRepository } from './repositories/auth.repository.js';
import { IAuthService, AuthService } from './services/auth.service.js';
import { IAuthController, AuthController } from './controllers/auth.controller.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { Router } from 'express';

export * from './types/auth.types.js';
export * from './repositories/auth.repository.js';
export * from './services/auth.service.js';
export * from './controllers/auth.controller.js';
export * from './routes/auth.routes.js';
export * from './validations/auth.schemas.js';
export * from './validations/auth.validation.js';
export * from './middlewares/auth.middleware.js';

export interface AuthModule {
  repository: IAuthRepository;
  service: IAuthService;
  controller: IAuthController;
  router: Router;
}

export function createAuthModule(
  customRepo?: IAuthRepository,
  dbClient: PrismaClient = defaultPrisma
): AuthModule {
  const repository = customRepo ?? new PrismaAuthRepository(dbClient);
  const service = new AuthService(repository);
  const controller = new AuthController(service);
  const router = createAuthRouter(controller);

  return {
    repository,
    service,
    controller,
    router,
  };
}
