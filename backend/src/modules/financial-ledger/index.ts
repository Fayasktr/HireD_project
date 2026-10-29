import { PrismaClient } from '@prisma/client';
import { prisma } from '../../shared/database/prisma.js';
import { FinancialLedgerController } from './controllers/financial-ledger.controller.js';
import { FinancialLedgerService } from './services/financial-ledger.service.js';
import { PrismaFinancialLedgerRepository } from './repositories/financial-ledger.repository.js';
import { createFinancialLedgerRouters } from './routes/financial-ledger.routes.js';

export function createFinancialLedgerModule(db: PrismaClient = prisma) {
  const service = new FinancialLedgerService(new PrismaFinancialLedgerRepository(db));
  const controller = new FinancialLedgerController(service);
  return createFinancialLedgerRouters(controller);
}
