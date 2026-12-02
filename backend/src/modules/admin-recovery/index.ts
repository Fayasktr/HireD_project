/**
 * ==============================================================================
 * Admin Recovery Module Facade & DI Factory (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/index.ts
 *
 * Provides factory wiring for Breakdown, Interruption & Recovery Lifecycle.
 * Adheres strictly to GEMINI.md Dependency Inversion & Full Dot Notation standards.
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import type { INotificationService } from '@modules/notifications/index.js';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port.js';
import {
  IAdminRecoveryRepository,
  IAdminRecoveryService,
  IAdminRecoveryController,
} from './types/admin-recovery.types.js';
import { PrismaAdminRecoveryRepository } from './repositories/admin-recovery.repository.js';
import { AdminRecoveryService } from './services/admin-recovery.service.js';
import { AdminRecoveryController } from './controllers/admin-recovery.controller.js';
import { createAdminRecoveryRouter } from './routes/admin-recovery.routes.js';

export * from './types/admin-recovery.types.js';
export * from './validations/admin-recovery.validation.js';
export * from './repositories/admin-recovery.repository.js';
export * from './services/admin-recovery.service.js';
export * from './controllers/admin-recovery.controller.js';
export * from './middlewares/admin-recovery.middleware.js';
export * from './routes/admin-recovery.routes.js';

/**
 * Composite container for the Admin Recovery Module
 */
export interface AdminRecoveryModule {
  repository: IAdminRecoveryRepository;
  service: IAdminRecoveryService;
  controller: IAdminRecoveryController;
  router: Router;
}

/**
 * Factory creating and wiring the Admin Recovery module components with DI
 */
export function createAdminRecoveryModule(
  dbClientOrRepository: PrismaClient | IAdminRecoveryRepository = defaultPrisma,
  authMiddleware?: RequestHandler,
  activityLogger?: ITripActivityLogger,
  notificationService?: INotificationService,
): AdminRecoveryModule {
  const repository =
    typeof (dbClientOrRepository as IAdminRecoveryRepository).interruptTrip === 'function'
      ? (dbClientOrRepository as IAdminRecoveryRepository)
      : new PrismaAdminRecoveryRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminRecoveryService(repository, activityLogger, notificationService);
  const controller = new AdminRecoveryController(service);
  const router = createAdminRecoveryRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}
