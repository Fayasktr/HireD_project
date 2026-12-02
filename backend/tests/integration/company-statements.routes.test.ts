import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createCompanyStatementsRouter } from '../../src/modules/company-statements/index.js';
import { AdminStatementsService } from '../../src/modules/admin-statements/services/admin-statements.service.js';

const companyId = '11111111-1111-4111-8111-111111111111';
vi.mock('../../src/modules/company-auth/middlewares/company-auth.middleware.js', () => ({
  createCompanyAuthMiddleware: () => (_req: unknown, res: express.Response, next: express.NextFunction) => {
    res.locals.companyId = '11111111-1111-4111-8111-111111111111'; next();
  },
}));

describe('Company statement visibility', () => {
  beforeEach(() => vi.restoreAllMocks());
  function setup() {
    const db = {
      statement: { findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
      $transaction: vi.fn((queries: unknown[]) => Promise.all(queries)),
    };
    const app = express();
    app.use('/statements', createCompanyStatementsRouter(db as unknown as PrismaClient));
    app.use((error: { statusCode?: number; message: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(error.statusCode ?? 500).json({ message: error.message }));
    return { app, db };
  }
  it('restricts listings to the authenticated company and published/paid states', async () => {
    const { app, db } = setup();
    const res = await request(app).get('/statements?month=2026-09&page=2&limit=5');
    expect(res.status).toBe(200);
    expect(db.statement.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { companyId, month: '2026-09', status: { in: ['PUBLISHED', 'PAID'] } }, skip: 5, take: 5 }));
  });
  it('returns 404 for another company or an unpublished statement without fetching details', async () => {
    const { app, db } = setup();
    db.statement.findFirst.mockResolvedValue(null);
    const detail = vi.spyOn(AdminStatementsService.prototype, 'getStatementById');
    const res = await request(app).get('/statements/22222222-2222-4222-8222-222222222222');
    expect(res.status).toBe(404);
    expect(db.statement.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: '22222222-2222-4222-8222-222222222222', companyId, status: { in: ['PUBLISHED', 'PAID'] } } }));
    expect(detail).not.toHaveBeenCalled();
  });
  it('returns a visible statement after checking its tenant and status', async () => {
    const { app, db } = setup();
    db.statement.findFirst.mockResolvedValue({ id: '22222222-2222-4222-8222-222222222222' });
    vi.spyOn(AdminStatementsService.prototype, 'getStatementById').mockResolvedValue({ status: 'PUBLISHED' } as never);
    const res = await request(app).get('/statements/22222222-2222-4222-8222-222222222222');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PUBLISHED');
  });
});
