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
  let getOverviewRecords: ReturnType<typeof vi.fn>;
  let getOverview: ReturnType<typeof vi.fn>;
  let getAnalyticsAggregates: ReturnType<typeof vi.fn>;
  let getAnalytics: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeEach(async () => {
    getBadgeCounts = vi.fn().mockResolvedValue(counts);
    getOverviewRecords = vi.fn().mockResolvedValue({ departures: [], activeTrips: [], recentOrders: [] });
    getOverview = vi.fn().mockResolvedValue({
      scheduledDepartures: { date: '2026-10-27', count: 0, limit: 4, items: [] },
      activeJourneys: { count: 0, limit: 2, items: [] },
      recentTransportRequests: { count: 0, limit: 4, items: [] },
    });
    getAnalyticsAggregates = vi.fn().mockResolvedValue([]);
    getAnalytics = vi.fn().mockImplementation((_companyId, period, date) =>
      Promise.resolve({ period, date: date ?? '2026-10-27', buckets: [] })
    );
    const repository: ICompanyDashboardRepository = { getBadgeCounts, getOverviewRecords, getAnalyticsAggregates };
    const module = createCompanyDashboardModule(repository);
    module.service.getOverview = getOverview;
    module.service.getAnalytics = getAnalytics;
    app = createApp({
      customCompanyDashboardModule: module,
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

  it('returns the overview with default limits and empty sections', async () => {
    const response = await request(app)
      .get('/api/v1/company/dashboard/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      statusCode: 200,
      message: 'Dashboard overview retrieved successfully.',
      data: {
        scheduledDepartures: { count: 0, limit: 4, items: [] },
        activeJourneys: { count: 0, limit: 2, items: [] },
        recentTransportRequests: { count: 0, limit: 4, items: [] },
      },
    });
    expect(response.body.timestamp).toBeDefined();
    expect(getOverview).toHaveBeenCalledWith(companyId, {
      scheduledLimit: 4,
      activeLimit: 2,
      recentRequestLimit: 4,
    });
  });

  it.each([
    ['scheduledLimit', '0'], ['scheduledLimit', '-1'], ['scheduledLimit', '1.5'],
    ['scheduledLimit', 'abc'], ['scheduledLimit', '5'],
    ['activeLimit', '3'], ['recentRequestLimit', '5'],
  ])('rejects invalid %s=%s', async (parameter, value) => {
    const response = await request(app)
      .get(`/api/v1/company/dashboard/overview?${parameter}=${value}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, statusCode: 400, error: { code: 'VALIDATION_ERROR' } });
    expect(getOverview).not.toHaveBeenCalled();
  });

  it('accepts custom limits within the section maxima', async () => {
    const response = await request(app)
      .get('/api/v1/company/dashboard/overview?scheduledLimit=3&activeLimit=1&recentRequestLimit=2')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(getOverview).toHaveBeenCalledWith(companyId, {
      scheduledLimit: 3,
      activeLimit: 1,
      recentRequestLimit: 2,
    });
  });

  it('ignores a companyId query parameter and uses the verified token tenant', async () => {
    const response = await request(app)
      .get('/api/v1/company/dashboard/overview?companyId=c0000000-0000-0000-0000-000000000099')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(getOverview).toHaveBeenCalledWith(companyId, {
      scheduledLimit: 4,
      activeLimit: 2,
      recentRequestLimit: 4,
    });
  });

  it('requires authentication for analytics', async () => {
    const response = await request(app).get('/api/v1/company/dashboard/analytics?period=day');

    expect(response.status).toBe(401);
    expect(getAnalytics).not.toHaveBeenCalled();
  });

  it('returns analytics for the token company and ignores a supplied companyId', async () => {
    const response = await request(app)
      .get('/api/v1/company/dashboard/analytics?period=month&date=2026-10-15&companyId=c0000000-0000-0000-0000-000000000099')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      statusCode: 200,
      message: 'Dashboard analytics retrieved successfully.',
      data: { period: 'month', date: '2026-10-15', buckets: [] },
    });
    expect(getAnalytics).toHaveBeenCalledWith(companyId, 'month', '2026-10-15');
  });

  it.each([
    '?period=decade',
    '',
    '?period=month&date=2026-02-30',
    '?period=month&date=26-02-01',
  ])('rejects invalid analytics query %s', async (query) => {
    const response = await request(app)
      .get(`/api/v1/company/dashboard/analytics${query}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, statusCode: 400, error: { code: 'VALIDATION_ERROR' } });
    expect(getAnalytics).not.toHaveBeenCalled();
  });
});
