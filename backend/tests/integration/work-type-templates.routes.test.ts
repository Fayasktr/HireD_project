import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '@/config/env.config.js';
import { companyTokenService } from '@/modules/company-auth/services/company-token.service.js';
import { WorkTypeTemplatesController } from '@/modules/work-type-templates/controllers/work-type-templates.controller.js';
import type { IWorkTypeTemplatesRepository } from '@/modules/work-type-templates/repositories/work-type-templates.repository.js';
import {
  createCompanyWorkTypeTemplatesRouter,
  createStaffWorkTypeTemplatesRouter,
} from '@/modules/work-type-templates/routes/work-type-templates.routes.js';
import { WorkTypeTemplatesService } from '@/modules/work-type-templates/services/work-type-templates.service.js';
import type { WorkTypeTemplateRecord } from '@/modules/work-type-templates/types/work-type-templates.types.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';

describe('Work type templates routes (FR-804)', () => {
  let templates: WorkTypeTemplateRecord[];
  let app: express.Express;

  function makeStaffToken(role = 'ADMIN') {
    return jwt.sign({ sub: '11111111-1111-4111-8111-111111111111', role }, env.JWT_ACCESS_SECRET, {
      expiresIn: '5m',
    });
  }

  function makeCompanyToken() {
    return companyTokenService.issueAccessToken('33333333-3333-4333-8333-333333333333', 'Acme Corp');
  }

  beforeEach(() => {
    templates = [];
    const repo: IWorkTypeTemplatesRepository = {
      listAll: async () => [...templates],
      listActive: async () => templates.filter((t) => t.isActive),
      findById: async (id) => templates.find((t) => t.id === id) ?? null,
      findByName: async (name) =>
        templates.find((t) => t.name.toLowerCase() === name.trim().toLowerCase()) ?? null,
      findActiveByName: async (name) =>
        templates.find((t) => t.isActive && t.name.toLowerCase() === name.trim().toLowerCase()) ?? null,
      create: async (dto) => {
        const created: WorkTypeTemplateRecord = {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          name: dto.name.trim(),
          description: dto.description ?? null,
          checklistItems: dto.checklistItems,
          otpRequired: dto.otpRequired,
          yardRuleRequired: dto.yardRuleRequired,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        templates.push(created);
        return created;
      },
      update: async (id, dto) => {
        const idx = templates.findIndex((t) => t.id === id);
        templates[idx] = { ...templates[idx], ...dto, updatedAt: new Date() };
        return templates[idx];
      },
      setStatus: async (id, isActive) => {
        const idx = templates.findIndex((t) => t.id === id);
        templates[idx] = { ...templates[idx], isActive, updatedAt: new Date() };
        return templates[idx];
      },
    };

    const controller = new WorkTypeTemplatesController(new WorkTypeTemplatesService(repo));
    app = express();
    app.use(express.json());
    app.use('/api/v1/staff/work-type-templates', createStaffWorkTypeTemplatesRouter(controller));
    app.use('/api/v1/company/work-type-templates', createCompanyWorkTypeTemplatesRouter(controller));
    app.use(errorHandlerMiddleware);
  });

  it('allows admin to create, update, and toggle work type templates and exposes active ones to companies', async () => {
    const adminToken = makeStaffToken('ADMIN');
    const createRes = await request(app)
      .post('/api/v1/staff/work-type-templates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Workshop Service',
        checklistItems: [{ id: 'chk-1', label: 'Collect job card photo', required: true }],
        otpRequired: false,
        yardRuleRequired: true,
      })
      .expect(201);

    const id = createRes.body.data.template.id;
    expect(createRes.body.data.template.name).toBe('Workshop Service');

    const companyToken = await makeCompanyToken();
    const companyRes = await request(app)
      .get('/api/v1/company/work-type-templates')
      .set('Authorization', `Bearer ${companyToken}`)
      .expect(200);

    expect(companyRes.body.data.templates).toHaveLength(1);

    await request(app)
      .patch(`/api/v1/staff/work-type-templates/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    const companyAfterDisable = await request(app)
      .get('/api/v1/company/work-type-templates')
      .set('Authorization', `Bearer ${companyToken}`)
      .expect(200);

    expect(companyAfterDisable.body.data.templates).toHaveLength(0);
  });

  it('rejects non-admin staff from creating work type templates', async () => {
    await request(app)
      .post('/api/v1/staff/work-type-templates')
      .set('Authorization', `Bearer ${makeStaffToken('OPERATIONS_EXECUTIVE')}`)
      .send({ name: 'RTO Inspection', checklistItems: [] })
      .expect(403);
  });
});
