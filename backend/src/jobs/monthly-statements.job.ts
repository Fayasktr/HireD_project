import { PrismaClient } from '@prisma/client';
import { createAdminStatementsModule } from '../modules/admin-statements/index';
import { BadRequestError, DuplicateError } from '../shared/errors/app.error';
import { logger } from '../shared/utils/logger.util';

export interface IStatementDraftGenerator {
  generateStatementDraft(actor: null, input: { companyId: string; month: string }): Promise<unknown>;
}

/** Generate the completed UTC calendar month. Existing company/month drafts are never replaced. */
export async function generateMonthlyStatements(
  db: PrismaClient,
  now = new Date(),
  statementService?: IStatementDraftGenerator,
): Promise<void> {
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const month = previous.toISOString().slice(0, 7);
  const service = statementService ?? createAdminStatementsModule(db).service;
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
export function startMonthlyStatementsJob(
  db: PrismaClient,
  statementService?: IStatementDraftGenerator,
): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await generateMonthlyStatements(db, new Date(), statementService); }
    catch (error) { logger.error({ error }, 'Monthly statement job failed'); }
    finally { running = false; }
  };
  void run();
  const timer = setInterval(() => void run(), 60 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
