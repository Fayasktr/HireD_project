import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { DriverWalletController } from './controllers/driver-wallet.controller.js';
import { PrismaDriverWalletRepository } from './repositories/driver-wallet.repository.js';
import { createDriverWalletRouter } from './routes/driver-wallet.routes.js';
import { DriverWalletService } from './services/driver-wallet.service.js';

export function createDriverWalletModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverWalletRepository(db);
  const service = new DriverWalletService(repository);
  const controller = new DriverWalletController(service);
  return { repository, service, controller, router: createDriverWalletRouter(controller) };
}
