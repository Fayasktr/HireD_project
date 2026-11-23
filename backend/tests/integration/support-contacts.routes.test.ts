import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.config.js';
import { SupportContactController } from '../../src/modules/support-contacts/controllers/support-contact.controller.js';
import { SupportContactService } from '../../src/modules/support-contacts/services/support-contact.service.js';
import { createAdminSupportContactRouter, createPublicSupportContactRouter } from '../../src/modules/support-contacts/routes/support-contact.routes.js';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';

describe('Support contacts after backend normalization', () => {
  const contact = { phone: '+919876543210', whatsapp: '+919876543210', email: 'support@example.com' };
  let stored = { ...contact };
  let app: express.Express;

  beforeEach(() => {
    stored = { ...contact };
    const controller = new SupportContactController(new SupportContactService({
      get: async () => stored,
      save: async (value) => { stored = value; },
    }));
    app = express();
    app.use(express.json());
    app.use('/api/v1', createPublicSupportContactRouter(controller));
    app.use('/api/v1/staff/support-contact', createAdminSupportContactRouter(controller));
    app.use(errorHandlerMiddleware);
  });

  it('keeps the public support response accessible without authentication', async () => {
    const response = await request(app).get('/api/v1/support').expect(200);
    expect(response.body.data).toEqual(contact);
  });

  it('does not expose an admin read endpoint and requires authentication for updates', async () => {
    await request(app).get('/api/v1/staff/support-contact').expect(404);
    await request(app).put('/api/v1/staff/support-contact').send(contact).expect(401);
    expect(stored).toEqual(contact);
  });

  it.each(['ADMIN', 'SUPER_ADMIN'])('allows %s to update contacts', async (role) => {
    const token = jwt.sign({ role }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
    const updated = { ...contact, email: 'updated@example.com' };
    await request(app).put('/api/v1/staff/support-contact')
      .set('Authorization', `Bearer ${token}`).send(updated).expect(200);
    expect(stored).toEqual(updated);
  });

  it('rejects a driver token without modifying contacts', async () => {
    const token = jwt.sign({ role: 'DRIVER' }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
    await request(app).put('/api/v1/staff/support-contact')
      .set('Authorization', `Bearer ${token}`).send(contact).expect(403);
    expect(stored).toEqual(contact);
  });
});
