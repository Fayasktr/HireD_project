import { randomUUID } from 'node:crypto';
import express, { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PriceChartsController } from '@/modules/admin-price-charts/controllers/price-charts.controller.js';
import { createCompanyPriceChartsRouter } from '@/modules/admin-price-charts/routes/price-charts.routes.js';
import { PriceChartsService } from '@/modules/admin-price-charts/services/price-charts.service.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';
import type { IRouteDistanceProvider } from '@/shared/routing/route-distance.provider.js';

describe('Company Rate Card & Fare Estimation Routes', () => {
  const companyId = randomUUID();
  const otherCompanyId = randomUUID();

  let repo: {
    findClientPriceChart: ReturnType<typeof vi.fn>;
    findCompanyCreditLimit: ReturnType<typeof vi.fn>;
  };

  function buildApp(injectedCompanyId?: string | null, routeDistanceProvider?: IRouteDistanceProvider) {
    const service = new PriceChartsService(repo as any, undefined, undefined, routeDistanceProvider);
    const controller = new PriceChartsController(service);

    const mockAuth = (req: Request, _res: Response, next: NextFunction) => {
      if (injectedCompanyId !== null) {
        (req as any).company = { companyId: injectedCompanyId ?? companyId };
      }
      next();
    };

    const app = express();
    app.use(express.json());
    const companyRouter = createCompanyPriceChartsRouter(controller, mockAuth);
    app.use('/api/v1/company/rate-card', companyRouter);
    app.use('/api/v1/company/price-chart', companyRouter);
    app.use(errorHandlerMiddleware);
    return app;
  }

  beforeEach(() => {
    repo = {
      findClientPriceChart: vi.fn().mockResolvedValue({
        id: 'chart-1',
        name: 'Corporate Standard Rate Card',
        companyId,
        isDefault: false,
        effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
        bands: [
          { id: 'band-1', minDistanceKm: 0, maxDistanceKm: 15, baseFare: 150, ratePerKm: 18 },
          { id: 'band-2', minDistanceKm: 15, maxDistanceKm: null, baseFare: 250, ratePerKm: 14 },
        ],
      }),
      findCompanyCreditLimit: vi.fn().mockResolvedValue({
        companyId,
        creditLimit: 50000,
        usedCredit: 10000,
        reservedCredit: 5000,
      }),
    };
  });

  it('GET /api/v1/company/rate-card returns active rate card and ignores spoofed companyId query', async () => {
    const app = buildApp();
    const res = await request(app).get(`/api/v1/company/rate-card?companyId=${otherCompanyId}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(repo.findClientPriceChart).toHaveBeenCalledWith(companyId);
    expect(res.body.data.source).toBe('COMPANY_CUSTOM');
    expect(res.body.data.pricingMode).toBe('EXCESS_KM');
    expect(res.body.data.currency).toBe('INR');
    expect(res.body.data.bands).toHaveLength(2);
  });

  it('GET /api/v1/company/rate-card/estimate returns exact fare breakdown and credit check', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=25.5');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(repo.findClientPriceChart).toHaveBeenCalledWith(companyId);
    expect(res.body.data.pricingMode).toBe('EXCESS_KM');
    expect(res.body.data.matchedBand.id).toBe('band-2');
    // 250 + (25.5 - 15) * 14 = 397
    expect(res.body.data.breakdown).toEqual({
      baseFare: 250,
      ratePerKm: 14,
      distanceKm: 25.5,
      billableKm: 10.5,
      distanceFare: 147,
      estimatedTotal: 397,
    });
    expect(res.body.data.estimatedFare).toBe(397);
    expect(res.body.data.creditCheck.wouldExceedCredit).toBe(false);
    expect(res.body.data.creditCheck.availableCredit).toBe(35000);
  });

  it('GET /api/v1/company/rate-card/estimate supports PROGRESSIVE and TOTAL_KM modes', async () => {
    const app = buildApp();

    repo.findClientPriceChart.mockResolvedValueOnce({
      id: 'chart-prog',
      name: 'Progressive Rate Card',
      companyId,
      isDefault: false,
      pricingMode: 'PROGRESSIVE',
      bands: [
        { id: 'b1', minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
        { id: 'b2', minDistanceKm: 10, maxDistanceKm: 20, baseFare: 0, ratePerKm: 20 },
        { id: 'b3', minDistanceKm: 20, maxDistanceKm: null, baseFare: 0, ratePerKm: 15 },
      ],
    });
    const progRes = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=25');
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.pricingMode).toBe('PROGRESSIVE');
    expect(progRes.body.data.estimatedFare).toBe(575);
    expect(progRes.body.data.breakdown.tiers).toHaveLength(3);

    repo.findClientPriceChart.mockResolvedValueOnce({
      id: 'chart-total',
      name: 'Legacy Total Km Rate Card',
      companyId,
      isDefault: false,
      pricingMode: 'TOTAL_KM',
      bands: [
        { id: 'b1', minDistanceKm: 0, maxDistanceKm: 15, baseFare: 150, ratePerKm: 18 },
        { id: 'b2', minDistanceKm: 15, maxDistanceKm: null, baseFare: 250, ratePerKm: 14 },
      ],
    });
    const totalRes = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=25.5');
    expect(totalRes.status).toBe(200);
    expect(totalRes.body.data.pricingMode).toBe('TOTAL_KM');
    expect(totalRes.body.data.estimatedFare).toBe(607);
  });

  it('GET /api/v1/company/price-chart/estimate works identically as alias', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/v1/company/price-chart/estimate?distanceKm=10');

    expect(res.status).toBe(200);
    // 150 + 10 * 18 = 330
    expect(res.body.data.estimatedFare).toBe(330);
  });

  it('GET /api/v1/company/rate-card/estimate rejects invalid or unknown query params with 400', async () => {
    const app = buildApp();

    const missing = await request(app).get('/api/v1/company/rate-card/estimate');
    expect(missing.status).toBe(400);

    const zero = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=0');
    expect(zero.status).toBe(400);

    const negative = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=-5');
    expect(negative.status).toBe(400);

    const nonNumeric = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=abc');
    expect(nonNumeric.status).toBe(400);

    const spoofedParam = await request(app).get(
      `/api/v1/company/rate-card/estimate?distanceKm=10&companyId=${otherCompanyId}`
    );
    expect(spoofedParam.status).toBe(400);
  });

  it('returns 401 when tenant identity is missing or malformed', async () => {
    const missingTenantApp = buildApp(null);
    const missingRes = await request(missingTenantApp).get('/api/v1/company/rate-card/estimate?distanceKm=10');
    expect(missingRes.status).toBe(401);

    const badUuidApp = buildApp('not-a-uuid');
    const badRes = await request(badUuidApp).get('/api/v1/company/rate-card/estimate?distanceKm=10');
    expect(badRes.status).toBe(401);
  });

  it('returns 404 when no active chart exists and 400 when distance matches no band', async () => {
    const app = buildApp();

    repo.findClientPriceChart.mockResolvedValueOnce(null);
    const notFoundRes = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=10');
    expect(notFoundRes.status).toBe(404);

    repo.findClientPriceChart.mockResolvedValueOnce({
      id: 'chart-2',
      name: 'Bounded Chart',
      companyId,
      isDefault: false,
      bands: [{ id: 'band-1', minDistanceKm: 5, maxDistanceKm: 10, baseFare: 100, ratePerKm: 20 }],
    });
    const noBandRes = await request(app).get('/api/v1/company/rate-card/estimate?distanceKm=25');
    expect(noBandRes.status).toBe(400);
  });

  it('GET /api/v1/company/rate-card/estimate computes distanceKm and etaMinutes from coordinates', async () => {
    const routeProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 25.5, durationMinutes: 46, description: 'Primary NH 66' },
        { distanceKm: 31.0, durationMinutes: 55, description: 'Bypass' },
      ]),
    };
    const app = buildApp(companyId, routeProvider);

    const res = await request(app).get(
      '/api/v1/company/rate-card/estimate?pickupLat=9.9312&pickupLng=76.2673&dropLat=10.1518&dropLng=76.3930'
    );

    expect(res.status).toBe(200);
    expect(routeProvider.getAlternativeRoutes).toHaveBeenCalledWith(
      { latitude: 9.9312, longitude: 76.2673 },
      { latitude: 10.1518, longitude: 76.393 }
    );
    expect(res.body.data.distanceKm).toBe(25.5);
    expect(res.body.data.etaMinutes).toBe(46);
    expect(res.body.data.estimatedFare).toBe(397);
    expect(res.body.data.creditCheck.wouldExceedCredit).toBe(false);

    const partial = await request(app).get(
      '/api/v1/company/rate-card/estimate?pickupLat=9.9312&pickupLng=76.2673'
    );
    expect(partial.status).toBe(400);

    const emptyCoord = await request(app).get(
      '/api/v1/company/rate-card/estimate?pickupLat=&pickupLng=76.2673&dropLat=10.1518&dropLng=76.3930'
    );
    expect(emptyCoord.status).toBe(400);
  });
});
