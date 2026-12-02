/**
 * ==============================================================================
 * Admin Drivers Module Facade & DI Factory
 * File: src/modules/admin-drivers/index.ts
 *
 * Provides factory wiring for ADM-007 (US-018).
 * Adheres to Dependency Inversion & Full Dot Notation standards.
 * ==============================================================================
 */

import { MonthlyPayoutRepository } from './payouts/monthly-payout.repository.js';
import { MonthlyPayoutService } from './payouts/monthly-payout.service.js';
import { monthlyPayoutRouter } from './payouts/monthly-payout.routes.js';
import { authenticateAdmin } from './middlewares/admin-drivers.middleware.js';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import { INotificationService } from '@/modules/notifications/index.js';
import {
  IAdminDriversRepository,
  IAdminDriversService,
  IAdminDriversController,
} from './types/admin-drivers.types.js';
import { PrismaAdminDriversRepository } from './repositories/admin-drivers.repository.js';
import { AdminDriversService } from './services/admin-drivers.service.js';
import { AdminDriversController } from './controllers/admin-drivers.controller.js';
import { AdminDriversContractController } from './controllers/admin-drivers.contract.controller.js';
import {
  createAdminDriversRouter,
  createAdminDriverOnboardingRouter,
} from './routes/admin-drivers.routes.js';

export * from './types/admin-drivers.types.js';
export * from './validations/admin-drivers.validation.js';
export * from './repositories/admin-drivers.repository.js';
export * from './services/admin-drivers.service.js';
export * from './controllers/admin-drivers.controller.js';
export * from './middlewares/admin-drivers.middleware.js';
export * from './routes/admin-drivers.routes.js';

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
  notificationService?: INotificationService
): AdminDriversModule {
  const repository =
    typeof (dbClientOrRepository as IAdminDriversRepository).createDriver === 'function'
      ? (dbClientOrRepository as IAdminDriversRepository)
      : new PrismaAdminDriversRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminDriversService(repository, undefined, notificationService);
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
