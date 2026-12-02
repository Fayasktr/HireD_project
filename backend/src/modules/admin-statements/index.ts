/**
 * ==============================================================================
 * Admin Statements Module Public Facade & DI Factory Wiring (EPIC-16)
 * File: src/modules/admin-statements/index.ts
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import {
  IAdminStatementsRepository,
  IAdminStatementsService,
  IAdminStatementsController,
} from './types/admin-statements.types';
import { PrismaAdminStatementsRepository } from './repositories/admin-statements.repository';
import { AdminStatementsService } from './services/admin-statements.service';
import { AdminStatementsController } from './controllers/admin-statements.controller';
import { createAdminStatementsRouter } from './routes/admin-statements.routes';
import { StatementBillingCalculator } from './services/statement-billing-calculator';
import { HtmlStatementInvoicePresenter } from './services/statement-invoice-presenter';
import { StatementExportPresenter } from './services/statement-export-presenter';
import { IEmailService, emailUtil } from '../../shared/utils/email.util';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '../notifications/index';

export * from './types/admin-statements.types';
export * from './validations/admin-statements.validation';
export * from './middlewares/admin-statements.middleware';
export * from './repositories/admin-statements.repository';
export * from './services/admin-statements.service';
export * from './services/statement-billing-calculator';
export * from './services/statement-invoice-presenter';
export * from './services/statement-export-presenter';
export * from './controllers/admin-statements.controller';
export * from './routes/admin-statements.routes';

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
  notificationService?: INotificationService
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
    resolvedNotifier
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
