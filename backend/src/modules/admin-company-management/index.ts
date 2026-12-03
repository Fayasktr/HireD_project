/**
 * ==============================================================================
 * Companies Module Public Facade & Factory Wiring
 * File: index.ts (Full Dot Notation per agent.md)
 * Modular Monolith facade: Wires Repository, Service, Controller & Router
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { IEmailService, emailUtil } from '../../shared/utils/email.util';
import { IPasswordHasher, argon2PasswordHasher } from '../../shared/security/index';
import { ICompaniesRepository, ICompaniesService } from './types/companies.types';
import { PrismaCompaniesRepository } from './repositories/companies.repository';
import { CompaniesService } from './services/companies.service';
import { ICompaniesController, CompaniesController } from './controllers/companies.controller';
import { createCompaniesRouter } from './routes/companies.routes';

export * from './types/companies.types';
export * from './repositories/companies.repository';
export * from './services/companies.service';
export * from './controllers/companies.controller';
export * from './routes/companies.routes';
export * from './validations/companies.validation';
export * from './middlewares/companies.middleware';

export interface AdminCompanyManagementModule {
  repository: ICompaniesRepository;
  service: ICompaniesService;
  controller: ICompaniesController;
  router: Router;
}

export type CompaniesModule = AdminCompanyManagementModule;

export function createAdminCompanyManagementModule(
  dbClientOrRepository: PrismaClient | ICompaniesRepository = defaultPrisma,
  emailService: IEmailService = emailUtil,
  passwordHasher: IPasswordHasher = argon2PasswordHasher,
  authMiddleware?: RequestHandler,
): AdminCompanyManagementModule {
  const repository =
    typeof (dbClientOrRepository as ICompaniesRepository).create === 'function'
      ? (dbClientOrRepository as ICompaniesRepository)
      : new PrismaCompaniesRepository(dbClientOrRepository as PrismaClient);

  const service = new CompaniesService(repository, emailService, passwordHasher);
  const controller = new CompaniesController(service);
  const router = createCompaniesRouter(controller, authMiddleware);

  return {
    repository,
    service,
    controller,
    router,
  };
}

export const createCompaniesModule = createAdminCompanyManagementModule;
