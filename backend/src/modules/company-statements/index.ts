import { Router } from 'express';
import { prisma } from '../../shared/database/prisma';
import { createCompanyAuthMiddleware } from '../company-auth/middlewares/company-auth.middleware';
import { requireCompanyTenant } from '../company-trip-requests/middlewares/company-tenant.middleware';
import { asyncHandler } from '../../shared/utils/async.handler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import { NotFoundError } from '../../shared/errors/app.error';
import { listStatementsQuerySchema, statementIdParamSchema } from '../admin-statements/validations/admin-statements.validation';
import { AdminStatementsService } from '../admin-statements/services/admin-statements.service';
import { PrismaAdminStatementsRepository } from '../admin-statements/repositories/admin-statements.repository';
import { PrismaClient, StatementStatus } from '@prisma/client';

export function createCompanyStatementsRouter(db: PrismaClient = prisma): Router {
  const router = Router();
  const service = new AdminStatementsService(new PrismaAdminStatementsRepository(db));
  router.use(createCompanyAuthMiddleware(), requireCompanyTenant());
  router.get('/', asyncHandler(async (req, res) => {
    const { month, page, limit } = listStatementsQuerySchema.parse(req.query);
    const where = { companyId: res.locals.companyId as string, month, status: { in: [StatementStatus.PUBLISHED, StatementStatus.PAID] } };
    const [records, total] = await db.$transaction([
      db.statement.findMany({ where, select: { id: true }, orderBy: { month: 'desc' }, skip: (page - 1) * limit, take: limit }),
      db.statement.count({ where }),
    ]);
    const statements = await Promise.all(records.map(record => service.getStatementById(record.id)));
    sendSuccess(res, { statements, total, page, limit, totalPages: Math.ceil(total / limit) || 1 });
  }));
  router.get('/:id', asyncHandler(async (req, res) => {
    const { id } = statementIdParamSchema.parse(req.params);
    const visible = await db.statement.findFirst({ where: { id, companyId: res.locals.companyId, status: { in: [StatementStatus.PUBLISHED, StatementStatus.PAID] } }, select: { id: true } });
    if (!visible) throw new NotFoundError('Statement', id);
    sendSuccess(res, await service.getStatementById(id));
  }));
  return router;
}
