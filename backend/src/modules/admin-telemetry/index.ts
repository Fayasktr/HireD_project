/**
 * ==============================================================================
 * Admin Telemetry Module Public Facade & DI Factory Wiring (ADM-020 / ADM-021)
 * File: index.ts (Full Dot Notation per agent.md)
 * Modular Monolith facade: Wires Repositories, Services, Controllers & Router
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import {
  IAdminTelemetryRepository,
  IAdminTelemetryService,
  IAdminTelemetryController,
} from './types/admin-telemetry.types';
import {
  IAdminVehicleReplacementRepository,
  IAdminVehicleReplacementService,
  IAdminVehicleReplacementController,
} from './types/admin-vehicle-replacement.types';
import { PrismaAdminTelemetryRepository } from './repositories/admin-telemetry.repository';
import { PrismaAdminVehicleReplacementRepository } from './repositories/admin-vehicle-replacement.repository';
import { AdminTelemetryService } from './services/admin-telemetry.service';
import { AdminTelemetryController } from './controllers/admin-telemetry.controller';
import { AdminVehicleReplacementService } from './services/admin-vehicle-replacement.service';
import { AdminVehicleReplacementController } from './controllers/admin-vehicle-replacement.controller';
import { createAdminTelemetryRouter } from './routes/admin-telemetry.routes';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage';

export * from './types/admin-telemetry.types';
export * from './types/admin-vehicle-replacement.types';
export * from './validations/admin-telemetry.validation';
export * from './validations/admin-vehicle-replacement.validation';
export * from './middlewares/admin-telemetry.middleware';
export * from './repositories/admin-telemetry.repository';
export * from './repositories/admin-vehicle-replacement.repository';
export * from './services/admin-telemetry.service';
export * from './services/admin-vehicle-replacement.service';
export * from './controllers/admin-telemetry.controller';
export * from './controllers/admin-vehicle-replacement.controller';
export * from './routes/admin-telemetry.routes';

export interface AdminTelemetryModule {
  repository: IAdminTelemetryRepository;
  service: IAdminTelemetryService;
  controller: IAdminTelemetryController;
  vehicleReplacementRepository?: IAdminVehicleReplacementRepository;
  vehicleReplacementService?: IAdminVehicleReplacementService;
  vehicleReplacementController?: IAdminVehicleReplacementController;
  router: Router;
}

/**
 * Dependency Injection Module Factory
 * Maintains 100% backwards compatibility with existing tests passing
 * InMemoryAdminTelemetryRepository as the sole argument.
 */
export function createAdminTelemetryModule(
  dbClientOrRepository: PrismaClient | IAdminTelemetryRepository = defaultPrisma,
  authMiddleware?: RequestHandler,
  customVehicleReplacementRepo?: IAdminVehicleReplacementRepository,
  activityLogger?: ITripActivityLogger,
  storage?: PrivateObjectStorage,
): AdminTelemetryModule {
  const isTelemetryRepo = 'findLiveTrips' in dbClientOrRepository;
  const repository = isTelemetryRepo
    ? dbClientOrRepository
    : new PrismaAdminTelemetryRepository(dbClientOrRepository);
  const vehicleReplacementRepository = customVehicleReplacementRepo
    ?? (isTelemetryRepo ? undefined : new PrismaAdminVehicleReplacementRepository(dbClientOrRepository));

  let resolvedStorage = storage;
  if (!resolvedStorage && !isTelemetryRepo) {
    try {
      resolvedStorage = new S3DriverDocumentStorage();
    } catch {
      resolvedStorage = undefined;
    }
  }

  const service = new AdminTelemetryService(repository, resolvedStorage);
  const controller = new AdminTelemetryController(service);

  const vehicleReplacementService = vehicleReplacementRepository
    ? new AdminVehicleReplacementService(vehicleReplacementRepository, activityLogger)
    : undefined;
  const vehicleReplacementController = vehicleReplacementService
    ? new AdminVehicleReplacementController(vehicleReplacementService)
    : undefined;

  const router = createAdminTelemetryRouter(
    controller,
    vehicleReplacementController,
    authMiddleware
  );

  return {
    repository,
    service,
    controller,
    vehicleReplacementRepository,
    vehicleReplacementService,
    vehicleReplacementController,
    router,
  };
}
