import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { FinancialLedgerService } from '../../src/modules/financial-ledger/services/financial-ledger.service.js';
import { FinancialLedgerController } from '../../src/modules/financial-ledger/controllers/financial-ledger.controller.js';
import { createFinancialLedgerRouters } from '../../src/modules/financial-ledger/routes/financial-ledger.routes.js';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';
import { driverTokenService } from '../../src/modules/driver-auth/services/driver-token.service.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import { env } from '../../src/config/env.config.js';

const identity = '11111111-1111-4111-8111-111111111111';
function setup() {
  const list = vi.fn().mockResolvedValue({ transactions: [], total: 0, nextCursor: null,
    balance: '0.00', summary: { credits: '0.00', debits: '0.00', netMovement: '0.00', currency: 'INR' } });
  const controller = new FinancialLedgerController(new FinancialLedgerService({ list }));
  const routers = createFinancialLedgerRouters(controller);
  const app = express();
  app.use('/api/v1/admin/transactions', routers.adminRouter);
  app.use('/api/v1/company/transactions', routers.companyRouter);
  app.use('/api/v1/driver/transactions', routers.driverRouter);
  app.use(errorHandlerMiddleware);
  return { app, list };
}
const adminToken = (role = 'FINANCE_ADMIN') => jwt.sign({ sub: identity, role }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

describe('Financial ledger HTTP access controls', () => {
  it.each(['admin', 'company', 'driver'])('requires authentication on %s routes', async surface => {
    const { app, list } = setup();
    expect((await request(app).get(`/api/v1/${surface}/transactions`)).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });
  it('allows admin reconciliation filters and rejects non-admin roles', async () => {
    const { app, list } = setup();
    const response = await request(app).get('/api/v1/admin/transactions').query({ partyType: 'DRIVER', partyId: identity, category: 'DRIVER_PAYOUT' }).auth(adminToken(), { type: 'bearer' });
    expect(response.status).toBe(200);
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ category: 'DRIVER_PAYOUT' }), { partyType: 'DRIVER', partyId: identity }, true);
    expect((await request(app).get('/api/v1/admin/transactions').auth(adminToken('DRIVER'), { type: 'bearer' })).status).toBe(403);
  });
  it.each(['driver', 'company'] as const)('binds %s scope to its token and rejects tenant overrides', async surface => {
    const { app, list } = setup();
    const token = surface === 'driver' ? await driverTokenService.issueAccessToken(identity, 'ACTIVE') : await companyTokenService.issueAccessToken(identity, 'Test');
    const response = await request(app).get(`/api/v1/${surface}/transactions`).auth(token, { type: 'bearer' });
    expect(response.status).toBe(200);
    expect(response.body.data.balance).toBe('0.00');
    expect(list).toHaveBeenCalledWith(expect.anything(), { partyType: surface.toUpperCase(), partyId: identity }, false);
    list.mockClear();
    expect((await request(app).get(`/api/v1/${surface}/transactions`).query({ partyId: identity }).auth(token, { type: 'bearer' })).status).toBe(400);
    expect(list).not.toHaveBeenCalled();
  });
  it('rejects a driver access token on the company route', async () => {
    const { app, list } = setup();
    const token = await driverTokenService.issueAccessToken(identity, 'ACTIVE');
    expect((await request(app).get('/api/v1/company/transactions').auth(token, { type: 'bearer' })).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });
  it.each([{ limit: 101 }, { fromDate: 'yesterday' }, { currency: 'USD' }, { cursor: 'invalid' }, { extra: 'field' }])('rejects malformed admin filters %j', async query => {
    const { app, list } = setup();
    expect((await request(app).get('/api/v1/admin/transactions').query(query).auth(adminToken(), { type: 'bearer' })).status).toBe(400);
    expect(list).not.toHaveBeenCalled();
  });
});
