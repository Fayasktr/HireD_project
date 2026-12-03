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
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { INotificationPublisher, notificationService as defaultNotificationService } from '@modules/notifications/index';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';
import {
  IAdminOrdersRepository,
  IAdminOrdersService,
  IAdminOrdersController,
} from './types/admin-orders.types';
import { PrismaAdminOrdersRepository } from './repositories/admin-orders.repository';
import { AdminOrdersService } from './services/admin-orders.service';
import { AdminOrdersController } from './controllers/admin-orders.controller';
import { createAdminOrdersRouter, createAdminDashboardRouter } from './routes/admin-orders.routes';
import { createAdminTripsRouter } from './routes/admin-trips.routes';
import { IEmailService } from '@shared/utils/email.util';

export * from './types/admin-orders.types';
export * from './validations/admin-orders.validation';
export * from './repositories/admin-orders.repository';
export * from './services/admin-orders.service';
export * from './controllers/admin-orders.controller';
export * from './middlewares/admin-orders.middleware';
export * from './routes/admin-orders.routes';
export * from './routes/admin-trips.routes';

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
  notificationService?: INotificationPublisher,
  activityLogger?: ITripActivityLogger
): AdminOrdersModule {
  const customRepository = 'createOrder' in dbClientOrRepository;
  const repository = customRepository
    ? dbClientOrRepository
    : new PrismaAdminOrdersRepository(dbClientOrRepository);
  const notifier = notificationService ?? (customRepository ? undefined : defaultNotificationService);
  const service = new AdminOrdersService(repository, emailService, notifier, activityLogger);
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
