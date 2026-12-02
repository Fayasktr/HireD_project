import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { argon2PasswordHasher, IPasswordHasher } from '../../shared/security/password-hasher';
import { emailUtil, IEmailService } from '../../shared/utils/email.util';
import { SuperAdminManagementController } from './controllers/super-admin-management.controller';
import { PrismaAdminManagementRepository } from './repositories/super-admin-management.repository';
import { createSuperAdminManagementRouter } from './routes/super-admin-management.routes';
import { SuperAdminManagementService } from './services/super-admin-management.service';
import { IAdminManagementRepository, ISuperAdminManagementService } from './types/super-admin-management.types';

export * from './types/super-admin-management.types';
export interface SuperAdminManagementModule { repository: IAdminManagementRepository; service: ISuperAdminManagementService; controller: SuperAdminManagementController; router: Router; }
export function createSuperAdminManagementModule(db: PrismaClient | IAdminManagementRepository = defaultPrisma, auth?: RequestHandler, passwordHasher: IPasswordHasher = argon2PasswordHasher, emailService: IEmailService = emailUtil): SuperAdminManagementModule {
  const repository = 'findAndCount' in db ? db : new PrismaAdminManagementRepository(db);
  const service = new SuperAdminManagementService(repository, passwordHasher, emailService);
  const controller = new SuperAdminManagementController(service);
  return { repository, service, controller, router: createSuperAdminManagementRouter(controller, auth) };
}
