/**
 * ==============================================================================
 * Admin Reports Module Public Facade & DI Factory Wiring (EPIC-17)
 * File: src/modules/admin-reports/index.ts
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import {
  IAdminReportsRepository,
  IAdminReportsService,
  IAdminReportsController,
} from './types/admin-reports.types';
import { PrismaAdminReportsRepository } from './repositories/admin-reports.repository';
import { AdminReportsService } from './services/admin-reports.service';
import { AdminReportsController } from './controllers/admin-reports.controller';
import { createAdminReportsRouter } from './routes/admin-reports.routes';

export * from './types/admin-reports.types';
export * from './validations/admin-reports.validation';
export * from './middlewares/admin-reports.middleware';
export * from './repositories/admin-reports.repository';
export * from './services/admin-reports.service';
export * from './services/reports/index';
export * from './controllers/admin-reports.controller';
export * from './routes/admin-reports.routes';


export interface AdminReportsModule {
  repository: IAdminReportsRepository;
  service: IAdminReportsService;
  controller: IAdminReportsController;
  router: Router;
}

/**
 * Dependency Injection Module Factory
 */
export function createAdminReportsModule(
  dbClientOrRepository: PrismaClient | IAdminReportsRepository = defaultPrisma,
  authMiddleware?: RequestHandler
): AdminReportsModule {
  const repository =
    typeof (dbClientOrRepository as IAdminReportsRepository).findTripsForReports === 'function'
      ? (dbClientOrRepository as IAdminReportsRepository)
      : new PrismaAdminReportsRepository(dbClientOrRepository as PrismaClient);

  const service = new AdminReportsService(repository);
  const controller = new AdminReportsController(service);
  const router = createAdminReportsRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}
