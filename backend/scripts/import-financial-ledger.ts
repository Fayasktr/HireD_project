import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { importHistoricalLedger } from '../src/modules/financial-ledger/services/historical-ledger-import.js';

const args = process.argv.slice(2);
if (args.some(arg => arg !== '--apply')) throw new Error('Usage: npx tsx scripts/import-financial-ledger.ts [--apply]');
const db = new PrismaClient();
try {
  console.log(JSON.stringify(await importHistoricalLedger(db, args.includes('--apply'))));
} catch {
  console.error('Ledger import failed and was rolled back. Reconcile source records and retry.');
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
