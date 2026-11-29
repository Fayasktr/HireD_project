import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
try {
  const [result] = await db.$queryRaw<Array<{ publishedStatements: number; missingCharges: number }>>`
    SELECT COUNT(*)::int AS "publishedStatements",
           COUNT(*) FILTER (WHERE f.id IS NULL)::int AS "missingCharges"
    FROM statements s
    LEFT JOIN financial_transactions f ON f.idempotency_key = 'invoice:' || s.id::text
    WHERE s.status IN ('PUBLISHED', 'PAID')
      AND COALESCE((to_jsonb(s)->>'invoice_total')::numeric, s.total_trip_amount) > 0
  `;
  console.log(JSON.stringify(result));
} catch {
  console.error('The statement ledger audit could not read the configured database.');
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
