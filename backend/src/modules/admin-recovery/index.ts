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
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import type { INotificationPublisher } from '@modules/notifications/index';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';
import {
  IAdminRecoveryRepository,
  IAdminRecoveryService,
  IAdminRecoveryController,
} from './types/admin-recovery.types';
import { PrismaAdminRecoveryRepository } from './repositories/admin-recovery.repository';
import { AdminRecoveryService } from './services/admin-recovery.service';
import { AdminRecoveryController } from './controllers/admin-recovery.controller';
import { createAdminRecoveryRouter } from './routes/admin-recovery.routes';

export * from './types/admin-recovery.types';
export * from './validations/admin-recovery.validation';
export * from './repositories/admin-recovery.repository';
export * from './services/admin-recovery.service';
export * from './controllers/admin-recovery.controller';
export * from './middlewares/admin-recovery.middleware';
export * from './routes/admin-recovery.routes';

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
  notificationService?: INotificationPublisher,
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
