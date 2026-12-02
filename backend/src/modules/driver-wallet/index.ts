import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { DriverWalletController } from './controllers/driver-wallet.controller';
import { PrismaDriverWalletRepository } from './repositories/driver-wallet.repository';
import { createDriverWalletRouter } from './routes/driver-wallet.routes';
import { DriverWalletService } from './services/driver-wallet.service';

export function createDriverWalletModule(db: PrismaClient = defaultPrisma) {
  const repository = new PrismaDriverWalletRepository(db);
  const service = new DriverWalletService(repository);
  const controller = new DriverWalletController(service);
  return { repository, service, controller, router: createDriverWalletRouter(controller) };
}
