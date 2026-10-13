/**
 * ==============================================================================
 * Companies Module Public Facade & Factory Wiring
 * File: index.ts (Full Dot Notation per agent.md)
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { IEmailService } from '../../shared/services/email/email.types.js';
import { brevoEmailService } from '../../shared/services/email/brevo.email.service.js';
import { ICompaniesRepository, ICompaniesService } from './types/companies.types.js';
import { PrismaCompaniesRepository } from './repositories/companies.repository.js';
import { CompaniesService } from './services/companies.service.js';
import { ICompaniesController, CompaniesController } from './controllers/companies.controller.js';
import { createCompaniesRouter } from './routes/companies.routes.js';

export * from './types/companies.types.js';
export * from './repositories/companies.repository.js';
export * from './services/companies.service.js';
export * from './controllers/companies.controller.js';
export * from './routes/companies.routes.js';
export * from './validations/companies.validation.js';
export * from './middlewares/companies.middleware.js';

export interface CompaniesModule {
  repository: ICompaniesRepository;
  service: ICompaniesService;
  controller: ICompaniesController;
  router: Router;
}

export function createCompaniesModule(
  dbClientOrRepository: PrismaClient | ICompaniesRepository = defaultPrisma,
  emailService: IEmailService = brevoEmailService
): CompaniesModule {
  const repository =
    typeof (dbClientOrRepository as ICompaniesRepository).create === 'function'
      ? (dbClientOrRepository as ICompaniesRepository)
      : new PrismaCompaniesRepository(dbClientOrRepository as PrismaClient);

  const service = new CompaniesService(repository, emailService);
  const controller = new CompaniesController(service);
  const router = createCompaniesRouter(controller);

  return {
    repository,
    service,
    controller,
    router,
  };
}
