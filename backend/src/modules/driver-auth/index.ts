import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { PrismaDriverAuthRepository } from './repositories/driver-auth.repository.js';
import { DriverAuthService } from './services/driver-auth.service.js';
import { DriverAuthController } from './controllers/driver-auth.controller.js';
import { createDriverAuthRouter } from './routes/driver-auth.routes.js';
export function createDriverAuthModule(db: PrismaClient = defaultPrisma) { const repository = new PrismaDriverAuthRepository(db); const service = new DriverAuthService(repository); const controller = new DriverAuthController(service); return { repository, service, controller, router: createDriverAuthRouter(controller) }; }
