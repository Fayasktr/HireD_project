/**
 * ==============================================================================
 * Admin Expenses Module Facade & DI Factory (ADM-023 / US-055)
 * File: src/modules/admin-expenses/index.ts
 *
 * Provides factory wiring for In-Transit Trip Expense Audit & Receipt Approval desk.
 * Adheres strictly to GEMINI.md Dependency Inversion & Full Dot Notation standards.
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import {
  IAdminExpensesRepository,
  IAdminExpensesService,
  IAdminExpensesController,
} from './types/admin-expenses.types.js';
import { PrismaAdminExpensesRepository } from './repositories/admin-expenses.repository.js';
import { AdminExpensesService } from './services/admin-expenses.service.js';
import { AdminExpensesController } from './controllers/admin-expenses.controller.js';
import { createAdminExpensesRouter } from './routes/admin-expenses.routes.js';

export * from './types/admin-expenses.types.js';
export * from './validations/admin-expenses.validation.js';
export * from './repositories/admin-expenses.repository.js';
export * from './services/admin-expenses.service.js';
export * from './controllers/admin-expenses.controller.js';
export * from './middlewares/admin-expenses.middleware.js';
export * from './routes/admin-expenses.routes.js';

/**
 * Composite container for the Admin Expenses Module
 */
export interface AdminExpensesModule {
  repository: IAdminExpensesRepository;
  service: IAdminExpensesService;
  controller: IAdminExpensesController;
  router: Router;
}

/**
 * Factory creating and wiring the Admin Expenses module components with DI
 */
export function createAdminExpensesModule(
  dbClientOrRepository: PrismaClient | IAdminExpensesRepository = defaultPrisma,
  authMiddleware?: RequestHandler
): AdminExpensesModule {
  const repository =
    typeof (dbClientOrRepository as IAdminExpensesRepository).updateReview === 'function'
      ? (dbClientOrRepository as IAdminExpensesRepository)
      : new PrismaAdminExpensesRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminExpensesService(repository);
  const controller = new AdminExpensesController(service);
  const router = createAdminExpensesRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}
