/**
 * ==============================================================================
 * Admin Orders Module Facade & DI Factory
 * File: index.ts
 *
 * Provides factory wiring for ADM-012 (US-032).
 * Adheres strictly to GEMINI.md Dependency Inversion & Full Dot Notation standards.
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import { INotificationService } from '@/modules/notifications/index.js';
import type { ITripActivityLogger } from '@/shared/ports/trip-activity-logger.port.js';
import {
  IAdminOrdersRepository,
  IAdminOrdersService,
  IAdminOrdersController,
} from './types/admin-orders.types.js';
import { PrismaAdminOrdersRepository } from './repositories/admin-orders.repository.js';
import { AdminOrdersService } from './services/admin-orders.service.js';
import { AdminOrdersController } from './controllers/admin-orders.controller.js';
import { createAdminOrdersRouter, createAdminDashboardRouter } from './routes/admin-orders.routes.js';
import { createAdminTripsRouter } from './routes/admin-trips.routes.js';
import { IEmailService } from '@/shared/utils/email.util.js';

export * from './types/admin-orders.types.js';
export * from './validations/admin-orders.validation.js';
export * from './repositories/admin-orders.repository.js';
export * from './services/admin-orders.service.js';
export * from './controllers/admin-orders.controller.js';
export * from './middlewares/admin-orders.middleware.js';
export * from './routes/admin-orders.routes.js';
export * from './routes/admin-trips.routes.js';

/**
 * Composite container for the Admin Orders Module
 */
export interface AdminOrdersModule {
  repository: IAdminOrdersRepository;
  service: IAdminOrdersService;
  controller: IAdminOrdersController;
  router: Router;
  tripsRouter: Router;
  dashboardRouter: Router;
}

/**
 * Factory creating and wiring the Admin Orders module components with DI
 */
export function createAdminOrdersModule(
  dbClientOrRepository: PrismaClient | IAdminOrdersRepository = defaultPrisma,
  emailService?: IEmailService,
  authMiddleware?: RequestHandler,
  notificationService?: INotificationService,
  activityLogger?: ITripActivityLogger
): AdminOrdersModule {
  const repository =
    typeof (dbClientOrRepository as IAdminOrdersRepository).createOrder === 'function'
      ? (dbClientOrRepository as IAdminOrdersRepository)
      : new PrismaAdminOrdersRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminOrdersService(repository, emailService, notificationService, activityLogger);
  const controller = new AdminOrdersController(service);
  const router = createAdminOrdersRouter(controller, authMiddleware);
  const tripsRouter = createAdminTripsRouter(controller, authMiddleware);
  const dashboardRouter = createAdminDashboardRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
    tripsRouter,
    dashboardRouter,
  };
}
