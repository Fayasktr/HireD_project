import { PrismaClient } from '@prisma/client';
import { prisma } from '../../shared/database/prisma';
import { FinancialLedgerController } from './controllers/financial-ledger.controller';
import { FinancialLedgerService } from './services/financial-ledger.service';
import { PrismaFinancialLedgerRepository } from './repositories/financial-ledger.repository';
import { createFinancialLedgerRouters } from './routes/financial-ledger.routes';

export function createFinancialLedgerModule(db: PrismaClient = prisma) {
  const service = new FinancialLedgerService(new PrismaFinancialLedgerRepository(db));
  const controller = new FinancialLedgerController(service);
  return createFinancialLedgerRouters(controller);
}
