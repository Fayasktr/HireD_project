import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma } from '@/shared/database/prisma.js';
import { createCompanyAuthMiddleware } from '@/modules/company-auth/middlewares/company-auth.middleware.js';
import { requireCompanyTenant } from '@/modules/company-trip-requests/middlewares/company-tenant.middleware.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { sendSuccess } from '@/shared/utils/response.util.js';
import { NotFoundError } from '@/shared/errors/app.error.js';
import { listStatementsQuerySchema, statementIdParamSchema } from '@/modules/admin-statements/validations/admin-statements.validation.js';
import { AdminStatementsService } from '@/modules/admin-statements/services/admin-statements.service.js';
import { PrismaAdminStatementsRepository } from '@/modules/admin-statements/repositories/admin-statements.repository.js';

export function createCompanyStatementsRouter(db: PrismaClient = prisma): Router {
  const router = Router();
  const service = new AdminStatementsService(new PrismaAdminStatementsRepository(db));
  router.use(createCompanyAuthMiddleware(), requireCompanyTenant());
  router.get('/', asyncHandler(async (req, res) => {
    const { month, page, limit } = listStatementsQuerySchema.parse(req.query);
    const where = { companyId: res.locals.companyId as string, month, status: { in: ['PUBLISHED', 'PAID'] as Array<'PUBLISHED' | 'PAID'> } };
    const [records, total] = await db.$transaction([
      db.statement.findMany({ where, select: { id: true }, orderBy: { month: 'desc' }, skip: (page - 1) * limit, take: limit }),
      db.statement.count({ where }),
    ]);
    const statements = await Promise.all(records.map(record => service.getStatementById(record.id)));
    sendSuccess(res, { statements, total, page, limit, totalPages: Math.ceil(total / limit) || 1 });
  }));
  router.get('/:id', asyncHandler(async (req, res) => {
    const { id } = statementIdParamSchema.parse(req.params);
    const visible = await db.statement.findFirst({ where: { id, companyId: res.locals.companyId, status: { in: ['PUBLISHED', 'PAID'] } }, select: { id: true } });
    if (!visible) throw new NotFoundError('Statement', id);
    sendSuccess(res, await service.getStatementById(id));
  }));
  return router;
}
