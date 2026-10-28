import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { PrismaClient } from '@prisma/client';

vi.mock('../../src/shared/middleware/authenticate-admin.middleware.js', () => ({
  authenticateAdmin: () => (_req: unknown, res: any, next: () => void) => { res.locals.user = { id: 'admin-1' }; next(); },
}));
import { createAdminProfileRouter } from '../../src/modules/admin-profile/index.js';

const admin = { contactEmail: null, contactPhone: null, zoneAddress: null, zonePhone: null, zoneStatus: null, user: { fullName: 'Admin', email: 'admin@example.com' } };
const findUnique = vi.fn();
const update = vi.fn();
const app = express();
app.use(express.json());
app.use('/profile', createAdminProfileRouter({ admin: { findUnique, update } } as unknown as PrismaClient));

describe('admin profile focused updates', () => {
  beforeEach(() => { vi.resetAllMocks(); findUnique.mockResolvedValue({ userId: 'admin-1' }); update.mockResolvedValue(admin); });
  it('returns all profile details and does not expose the general update endpoint', async () => {
    findUnique.mockResolvedValue(admin);
    const response = await request(app).get('/profile');
    expect(response.status).toBe(200);
    expect(response.body.data.profile).toEqual({ name: 'Admin', email: 'admin@example.com', contact: { email: null, phone: null }, zone: { address: null, phone: null, status: null } });
    expect((await request(app).patch('/profile').send({ name: 'Changed' })).status).toBe(404);
  });
  it('saves a zone for the authenticated admin', async () => {
    const response = await request(app).put('/profile/zone').send({ address: ' Central ', phone: '123', status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { zoneAddress: 'Central', zonePhone: '123', zoneStatus: 'ACTIVE' } }));
  });
  it('rejects incomplete and invalid zones', async () => {
    expect((await request(app).put('/profile/zone').send({ address: 'Central' })).status).toBe(400);
    expect((await request(app).put('/profile/zone').send({ address: 'Central', phone: '123', status: 'UNKNOWN' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
  it('updates only the authenticated admin zone status', async () => {
    const response = await request(app).patch('/profile/zone/status').send({ status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { zoneStatus: 'ACTIVE' } }));
  });
  it('rejects invalid status and unknown fields', async () => {
    expect((await request(app).patch('/profile/zone/status').send({ status: 'UNKNOWN' })).status).toBe(400);
    expect((await request(app).patch('/profile/zone/status').send({ status: 'ACTIVE', phone: '123' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
  it('updates a partial contact and permits clearing a value', async () => {
    const response = await request(app).patch('/profile/contact').send({ email: null });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { contactEmail: null, contactPhone: undefined } }));
  });
  it('rejects empty or invalid contact updates', async () => {
    expect((await request(app).patch('/profile/contact').send({})).status).toBe(400);
    expect((await request(app).patch('/profile/contact').send({ email: 'bad' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});
