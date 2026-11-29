/**
 * ==============================================================================
 * Admin Statements Module Public Facade & DI Factory Wiring (EPIC-16)
 * File: src/modules/admin-statements/index.ts
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import {
  IAdminStatementsRepository,
  IAdminStatementsService,
  IAdminStatementsController,
} from './types/admin-statements.types.js';
import { PrismaAdminStatementsRepository } from './repositories/admin-statements.repository.js';
import { AdminStatementsService } from './services/admin-statements.service.js';
import { AdminStatementsController } from './controllers/admin-statements.controller.js';
import { createAdminStatementsRouter } from './routes/admin-statements.routes.js';
import { StatementBillingCalculator } from './services/statement-billing-calculator.js';
import { HtmlStatementInvoicePresenter } from './services/statement-invoice-presenter.js';
import { StatementExportPresenter } from './services/statement-export-presenter.js';
import { IEmailService, emailUtil } from '../../shared/utils/email.util.js';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '../notifications/index.js';
import type { IApprovalsService } from '../admin-approvals/index.js';

export * from './types/admin-statements.types.js';
export * from './validations/admin-statements.validation.js';
export * from './middlewares/admin-statements.middleware.js';
export * from './repositories/admin-statements.repository.js';
export * from './services/admin-statements.service.js';
export * from './services/statement-billing-calculator.js';
export * from './services/statement-invoice-presenter.js';
export * from './services/statement-export-presenter.js';
export * from './controllers/admin-statements.controller.js';
export * from './routes/admin-statements.routes.js';

export interface AdminStatementsModule {
  repository: IAdminStatementsRepository;
  service: IAdminStatementsService;
  controller: IAdminStatementsController;
  router: Router;
}

/**
 * Dependency Injection Module Factory
 */
export function createAdminStatementsModule(
  dbClientOrRepository: PrismaClient | IAdminStatementsRepository = defaultPrisma,
  emailService: IEmailService = emailUtil,
  authMiddleware?: RequestHandler,
  notificationService?: INotificationService,
  approvalsService?: IApprovalsService
): AdminStatementsModule {
  const repository =
    typeof (dbClientOrRepository as IAdminStatementsRepository).findByCompanyAndMonth === 'function'
      ? (dbClientOrRepository as IAdminStatementsRepository)
      : new PrismaAdminStatementsRepository(dbClientOrRepository as PrismaClient);

  const resolvedNotifier =
    notificationService ??
    (repository instanceof PrismaAdminStatementsRepository
      ? defaultNotificationService
      : noopNotificationService);

  const billingCalculator = new StatementBillingCalculator();
  const invoicePresenter = new HtmlStatementInvoicePresenter();
  const service = new AdminStatementsService(
    repository,
    emailService,
    billingCalculator,
    invoicePresenter,
    new StatementExportPresenter(),
    resolvedNotifier,
    approvalsService
  );
  const controller = new AdminStatementsController(service);
  const router = createAdminStatementsRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}
