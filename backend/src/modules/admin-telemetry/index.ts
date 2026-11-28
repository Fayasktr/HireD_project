/**
 * ==============================================================================
 * Admin Telemetry Module Public Facade & DI Factory Wiring (ADM-020 / ADM-021 / ADM-CONCERNS)
 * File: index.ts (Full Dot Notation per agent.md)
 * Modular Monolith facade: Wires Repositories, Services, Controllers & Router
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
import {
  IAdminVehicleReplacementRepository,
  IAdminVehicleReplacementService,
  IAdminVehicleReplacementController,
} from './types/admin-vehicle-replacement.types.js';
import {
  IAdminConcernsRepository,
  IAdminConcernsService,
  IAdminConcernsController,
} from './types/admin-concerns.types.js';
import { PrismaAdminTelemetryRepository } from './repositories/admin-telemetry.repository.js';
import { PrismaAdminVehicleReplacementRepository } from './repositories/admin-vehicle-replacement.repository.js';
import { PrismaAdminConcernsRepository } from './repositories/admin-concerns.repository.js';
import { AdminTelemetryService } from './services/admin-telemetry.service.js';
import { AdminTelemetryController } from './controllers/admin-telemetry.controller.js';
import { AdminVehicleReplacementService } from './services/admin-vehicle-replacement.service.js';
import { AdminVehicleReplacementController } from './controllers/admin-vehicle-replacement.controller.js';
import { AdminConcernsService } from './services/admin-concerns.service.js';
import { AdminConcernsController } from './controllers/admin-concerns.controller.js';
import { createAdminTelemetryRouter } from './routes/admin-telemetry.routes.js';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage.js';

export * from './types/admin-telemetry.types.js';
export * from './types/admin-vehicle-replacement.types.js';
export * from './types/admin-concerns.types.js';
export * from './validations/admin-telemetry.validation.js';
export * from './validations/admin-vehicle-replacement.validation.js';
export * from './validations/admin-concerns.validation.js';
export * from './middlewares/admin-telemetry.middleware.js';
export * from './repositories/admin-telemetry.repository.js';
export * from './repositories/admin-vehicle-replacement.repository.js';
export * from './repositories/admin-concerns.repository.js';
export * from './services/admin-telemetry.service.js';
export * from './services/admin-vehicle-replacement.service.js';
export * from './services/admin-concerns.service.js';
export * from './controllers/admin-telemetry.controller.js';
export * from './controllers/admin-vehicle-replacement.controller.js';
export * from './controllers/admin-concerns.controller.js';
export * from './routes/admin-telemetry.routes.js';

export interface AdminTelemetryModule {
  repository: IAdminTelemetryRepository;
  service: IAdminTelemetryService;
  controller: IAdminTelemetryController;
  vehicleReplacementRepository: IAdminVehicleReplacementRepository;
  vehicleReplacementService: IAdminVehicleReplacementService;
  vehicleReplacementController: IAdminVehicleReplacementController;
  concernsRepository: IAdminConcernsRepository;
  concernsService: IAdminConcernsService;
  concernsController: IAdminConcernsController;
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
  customConcernsRepo?: IAdminConcernsRepository,
  activityLogger?: ITripActivityLogger,
  storage?: PrivateObjectStorage,
): AdminTelemetryModule {
  const isTelemetryRepo =
    typeof (dbClientOrRepository as IAdminTelemetryRepository).findLiveTrips === 'function';

  const repository = isTelemetryRepo
    ? (dbClientOrRepository as IAdminTelemetryRepository)
    : new PrismaAdminTelemetryRepository(dbClientOrRepository as PrismaClient);

  let vehicleReplacementRepository: IAdminVehicleReplacementRepository;

  if (customVehicleReplacementRepo) {
    vehicleReplacementRepository = customVehicleReplacementRepo;
  } else if (
    isTelemetryRepo &&
    typeof (dbClientOrRepository as unknown as IAdminVehicleReplacementRepository).findTripForReplacement === 'function'
  ) {
    vehicleReplacementRepository = dbClientOrRepository as unknown as IAdminVehicleReplacementRepository;
  } else if (isTelemetryRepo) {
    // Safe fallback for testing environments where vehicle replacement is not the focus
    vehicleReplacementRepository = {
      findTripForReplacement: async () => null,
      findVehicleById: async () => null,
      isVehicleEngagedInActiveTrip: async () => false,
      executeVehicleReplacement: async () => {
        throw new Error('Vehicle replacement repository not configured in mock environment');
      },
    };
  } else {
    vehicleReplacementRepository = new PrismaAdminVehicleReplacementRepository(
      dbClientOrRepository as PrismaClient
    );
  }

  let concernsRepository: IAdminConcernsRepository;

  if (customConcernsRepo) {
    concernsRepository = customConcernsRepo;
  } else if (
    isTelemetryRepo &&
    typeof (dbClientOrRepository as unknown as IAdminConcernsRepository).findConcerns === 'function'
  ) {
    concernsRepository = dbClientOrRepository as unknown as IAdminConcernsRepository;
  } else if (isTelemetryRepo) {
    // In-memory fallback for test environments where concerns repository is not provided
    concernsRepository = {
      findConcerns: async (_query) => {
        return {
          items: [],
          total: 0,
          summary: {
            totalConcerns: 0,
            pendingCount: 0,
            emergencyCount: 0,
            preTripCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
          },
        };
      },
      findConcernById: async () => null,
      approveConcern: async () => {
        throw new Error('Concerns repository not configured in mock environment');
      },
      rejectConcern: async () => {
        throw new Error('Concerns repository not configured in mock environment');
      },
    };
  } else {
    concernsRepository = new PrismaAdminConcernsRepository(
      dbClientOrRepository as PrismaClient
    );
  }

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

  const vehicleReplacementService = new AdminVehicleReplacementService(
    vehicleReplacementRepository,
    activityLogger
  );
  const vehicleReplacementController = new AdminVehicleReplacementController(vehicleReplacementService);

  const concernsService = new AdminConcernsService(concernsRepository, activityLogger);
  const concernsController = new AdminConcernsController(concernsService);

  const router = createAdminTelemetryRouter(
    controller,
    vehicleReplacementController,
    concernsController,
    authMiddleware
  );

  return {
    repository,
    service,
    controller,
    vehicleReplacementRepository,
    vehicleReplacementService,
    vehicleReplacementController,
    concernsRepository,
    concernsService,
    concernsController,
    router,
  };
}
