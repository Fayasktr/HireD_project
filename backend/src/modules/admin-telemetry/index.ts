/**
 * ==============================================================================
 * Admin Telemetry Module Public Facade & DI Factory Wiring (ADM-020 / US-047)
 * File: index.ts (Full Dot Notation per agent.md)
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import {
  IAdminTelemetryRepository,
  IAdminTelemetryService,
  IAdminTelemetryController,
} from './types/admin-telemetry.types.js';
import { PrismaAdminTelemetryRepository } from './repositories/admin-telemetry.repository.js';
import { AdminTelemetryService } from './services/admin-telemetry.service.js';
import { AdminTelemetryController } from './controllers/admin-telemetry.controller.js';
import { createAdminTelemetryRouter } from './routes/admin-telemetry.routes.js';

export * from './types/admin-telemetry.types.js';
export * from './validations/admin-telemetry.validation.js';
export * from './middlewares/admin-telemetry.middleware.js';
export * from './repositories/admin-telemetry.repository.js';
export * from './services/admin-telemetry.service.js';
export * from './controllers/admin-telemetry.controller.js';
export * from './routes/admin-telemetry.routes.js';

export interface AdminTelemetryModule {
  repository: IAdminTelemetryRepository;
  service: IAdminTelemetryService;
  controller: IAdminTelemetryController;
  router: Router;
}

/**
 * Dependency Injection Module Factory
 */
export function createAdminTelemetryModule(
  dbClientOrRepository: PrismaClient | IAdminTelemetryRepository = defaultPrisma,
  authMiddleware?: RequestHandler
): AdminTelemetryModule {
  const repository =
    typeof (dbClientOrRepository as IAdminTelemetryRepository).findLiveTrips === 'function'
      ? (dbClientOrRepository as IAdminTelemetryRepository)
      : new PrismaAdminTelemetryRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminTelemetryService(repository);
  const controller = new AdminTelemetryController(service);
  const router = createAdminTelemetryRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}
