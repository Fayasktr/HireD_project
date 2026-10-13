// ==============================================================================
// Auth Module Public Facade & Factory Wiring
// Modular Monolithic architecture: wires Repository, Service, Controller & Router
// ==============================================================================

import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { IAuthRepository, PrismaAuthRepository } from './auth.repository.js';
import { IAuthService, AuthService } from './auth.service.js';
import { IAuthController, AuthController } from './auth.controller.js';
import { createAuthRouter } from './auth.routes.js';
import { Router } from 'express';

export * from './auth.types.js';
export * from './auth.repository.js';
export * from './auth.service.js';
export * from './auth.controller.js';
export * from './auth.routes.js';
export * from './auth.schemas.js';
export * from './auth.validation.js';
export * from './auth.middleware.js';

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
