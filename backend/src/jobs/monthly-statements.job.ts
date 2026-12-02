import { PrismaClient } from '@prisma/client';
import { AdminStatementsService } from '../modules/admin-statements/services/admin-statements.service';
import { PrismaAdminStatementsRepository } from '../modules/admin-statements/repositories/admin-statements.repository';
import { BadRequestError, DuplicateError } from '../shared/errors/app.error';
import { logger } from '../shared/utils/logger.util';

/** Generate the completed UTC calendar month. Existing company/month drafts are never replaced. */
export async function generateMonthlyStatements(db: PrismaClient, now = new Date()): Promise<void> {
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const month = previous.toISOString().slice(0, 7);
  const service = new AdminStatementsService(new PrismaAdminStatementsRepository(db));
  const companies = await db.company.findMany({
    where: { statements: { none: { month } } },
    select: { id: true },
  });
  for (const company of companies) {
    try {
      await service.generateStatementDraft(null, { companyId: company.id, month });
    } catch (error) {
      if (error instanceof DuplicateError || error instanceof BadRequestError || (error as { code?: string }).code === 'P2002') continue;
      logger.error({ error, companyId: company.id, month }, 'Monthly statement generation failed; will retry');
    }
  }
}

/** Run at startup and hourly, including after downtime; database uniqueness makes retries safe. */
export function startMonthlyStatementsJob(db: PrismaClient): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await generateMonthlyStatements(db); }
    catch (error) { logger.error({ error }, 'Monthly statement job failed'); }
    finally { running = false; }
  };
  void run();
  const timer = setInterval(() => void run(), 60 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
