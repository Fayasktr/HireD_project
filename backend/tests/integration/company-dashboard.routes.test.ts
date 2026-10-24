import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import {
  CompanyBadgeCounts,
  createCompanyDashboardModule,
  ICompanyDashboardRepository,
} from '../../src/modules/company-dashboard/index.js';

describe('Company dashboard badge counts API routes', () => {
  const companyId = 'c0000000-0000-0000-0000-000000000001';
  const counts: CompanyBadgeCounts = {
    fleetCount: 5,
    pendingRequestsCount: 14,
    activeTripsCount: 2,
    totalRequestsCount: 28,
  };
  let getBadgeCounts: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeEach(async () => {
    getBadgeCounts = vi.fn().mockResolvedValue(counts);
    const repository: ICompanyDashboardRepository = { getBadgeCounts };
    app = createApp({
      customCompanyDashboardModule: createCompanyDashboardModule(repository),
    });
    token = await companyTokenService.issueAccessToken(companyId, 'Apex Logistics');
  });

  it('returns authenticated company badge counts', async () => {
    const response = await request(app)
      .get('/api/v1/company/badge-counts')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, statusCode: 200, data: counts });
    expect(getBadgeCounts).toHaveBeenCalledWith(companyId);
  });

  it('rejects unauthenticated requests', async () => {
    const response = await request(app).get('/api/v1/company/badge-counts');

    expect(response.status).toBe(401);
    expect(getBadgeCounts).not.toHaveBeenCalled();
  });
});
