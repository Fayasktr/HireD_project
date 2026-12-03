/**
 * ==============================================================================
 * Admin Drivers Module Facade & DI Factory
 * File: src/modules/admin-drivers/index.ts
 *
 * Provides factory wiring for ADM-007 (US-018).
 * Adheres to Dependency Inversion & Full Dot Notation standards.
 * ==============================================================================
 */

import { MonthlyPayoutRepository } from './payouts/monthly-payout.repository';
import { MonthlyPayoutService } from './payouts/monthly-payout.service';
import { monthlyPayoutRouter } from './payouts/monthly-payout.routes';
import { authenticateAdmin } from './middlewares/admin-drivers.middleware';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { INotificationPublisher, notificationService as defaultNotificationService } from '@modules/notifications/index';
import {
  IAdminDriversRepository,
  IAdminDriversService,
  IAdminDriversController,
} from './types/admin-drivers.types';
import { PrismaAdminDriversRepository } from './repositories/admin-drivers.repository';
import { AdminDriversService } from './services/admin-drivers.service';
import { AdminDriversController } from './controllers/admin-drivers.controller';
import { AdminDriversContractController } from './controllers/admin-drivers.contract.controller';
import {
  createAdminDriversRouter,
  createAdminDriverOnboardingRouter,
} from './routes/admin-drivers.routes';

export * from './types/admin-drivers.types';
export * from './validations/admin-drivers.validation';
export * from './repositories/admin-drivers.repository';
export * from './services/admin-drivers.service';
export * from './controllers/admin-drivers.controller';
export * from './middlewares/admin-drivers.middleware';
export * from './routes/admin-drivers.routes';

export interface AdminDriversModule {
  repository: IAdminDriversRepository;
  service: IAdminDriversService;
  controller: IAdminDriversController;
  router: Router;
  onboardingRouter: Router;
}

export function createAdminDriversModule(
  dbClientOrRepository: PrismaClient | IAdminDriversRepository = defaultPrisma,
  authMiddleware?: RequestHandler,
  notificationService?: INotificationPublisher
): AdminDriversModule {
  const customRepository = 'createDriver' in dbClientOrRepository;
  const repository = customRepository
    ? dbClientOrRepository
    : new PrismaAdminDriversRepository(dbClientOrRepository);
  const notifier = notificationService ?? (customRepository ? undefined : defaultNotificationService);
  const service = new AdminDriversService(repository, undefined, notifier);
  const controller = new AdminDriversController(service);
  const contractController = new AdminDriversContractController(service);
  const router = Router();
  if (typeof (dbClientOrRepository as PrismaClient).$transaction === 'function') {
    router.use('/payouts/monthly', monthlyPayoutRouter(
      new MonthlyPayoutService(
        new MonthlyPayoutRepository(dbClientOrRepository as PrismaClient),
        service.notificationService
      ),
      authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE })
    ));
  }
  router.use(createAdminDriversRouter(controller, authMiddleware, contractController));
  const onboardingRouter = createAdminDriverOnboardingRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
    onboardingRouter,
  };
}
