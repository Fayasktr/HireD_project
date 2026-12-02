import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { argon2PasswordHasher, IPasswordHasher } from '../../shared/security/password-hasher.js';
import { emailUtil, IEmailService } from '../../shared/utils/email.util.js';
import { SuperAdminManagementController } from './controllers/super-admin-management.controller.js';
import { PrismaAdminManagementRepository } from './repositories/super-admin-management.repository.js';
import { createSuperAdminManagementRouter } from './routes/super-admin-management.routes.js';
import { SuperAdminManagementService } from './services/super-admin-management.service.js';
import { IAdminManagementRepository, ISuperAdminManagementService } from './types/super-admin-management.types.js';

export * from './types/super-admin-management.types.js';
export interface SuperAdminManagementModule { repository: IAdminManagementRepository; service: ISuperAdminManagementService; controller: SuperAdminManagementController; router: Router; }
export function createSuperAdminManagementModule(db: PrismaClient | IAdminManagementRepository = defaultPrisma, auth?: RequestHandler, passwordHasher: IPasswordHasher = argon2PasswordHasher, emailService: IEmailService = emailUtil): SuperAdminManagementModule {
  const repository = 'findAndCount' in db ? db : new PrismaAdminManagementRepository(db);
  const service = new SuperAdminManagementService(repository, passwordHasher, emailService);
  const controller = new SuperAdminManagementController(service);
  return { repository, service, controller, router: createSuperAdminManagementRouter(controller, auth) };
}
