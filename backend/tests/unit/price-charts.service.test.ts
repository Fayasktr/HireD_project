import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_CREDIT_AMOUNT } from '@/shared/credit/revolving-credit.helper.js';
import { BadRequestError, NotFoundError } from '@/shared/errors/app.error.js';
import type { IRouteDistanceProvider } from '@/shared/routing/route-distance.provider.js';
import { estimateTransit } from '@/shared/utils/distance.util.js';
import { PriceChartsService } from '@/modules/admin-price-charts/services/price-charts.service.js';
import { DriverType } from '@/modules/admin-price-charts/types/price-charts.types.js';
import {
  estimateClientFareQuerySchema,
  updateCreditLimitSchema,
} from '@/modules/admin-price-charts/validations/price-charts.validation.js';

class MockPriceChartsRepository {
  public defaultChart = {
    id: randomUUID(),
    name: 'Standard Commission Chart',
    isActive: true,
    bands: [
      { id: randomUUID(), minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
      { id: randomUUID(), minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
      { id: randomUUID(), minDistanceKm: 15, maxDistanceKm: null, standardRate: 300, afterEightRate: 400 },
    ],
  };

  public drivers = new Map<string, any>();
  public snapshots = new Map<string, any>();
  public creditLimits = new Map<string, any>();
  public clientChartOverride: any | undefined = undefined;
  public disableClientChart = false;

  async findActiveDriverPayoutChart(): Promise<typeof this.defaultChart | null> {
    return this.defaultChart;
  }

  async findDriverDetails(driverId: string) {
    return this.drivers.get(driverId) ?? null;
  }

  async saveTripPayoutSnapshot(data: any) {
    this.snapshots.set(data.tripId, data);
    return data;
  }

  async findCompanyCreditLimit(companyId: string) {
    return this.creditLimits.get(companyId) ?? null;
  }

  async upsertCompanyCreditLimit(companyId: string, creditLimit: number, adminId?: string) {
    const record = {
      companyId,
      creditLimit,
      usedCredit: 0,
      reservedCredit: 0,
      updatedById: adminId,
    };
    this.creditLimits.set(companyId, record);
    return record;
  }

  async findClientPriceChart(_companyId?: string) {
    if (this.disableClientChart) return null;
    if (this.clientChartOverride !== undefined) return this.clientChartOverride;
    return {
      id: randomUUID(),
      name: 'Default Client Chart',
      companyId: null,
      isDefault: true,
      bands: [{ id: randomUUID(), minDistanceKm: 0, maxDistanceKm: null, ratePerKm: 25, baseFare: 100 }],
    };
  }

  async upsertClientPriceChart(companyId: string | null, dto: any) {
    return { id: randomUUID(), name: dto.name, companyId, bands: dto.bands };
  }
}

class MockApprovalsService {
  public requests: any[] = [];
  async createApprovalRequest(requestedById: string, dto: any) {
    const record = { id: randomUUID(), requestedById, ...dto };
    this.requests.push(record);
    return record;
  }
}

describe('PriceChartsService Unit Tests', () => {
  let repo: MockPriceChartsRepository;
  let approvals: MockApprovalsService;
  let service: PriceChartsService;

  beforeEach(() => {
    repo = new MockPriceChartsRepository();
    approvals = new MockApprovalsService();
    service = new PriceChartsService(repo as any, approvals as any);
  });

  it('returns null for chart setup when no driver payout chart is active', async () => {
    vi.spyOn(repo, 'findActiveDriverPayoutChart').mockImplementation(async () => null);

    await expect(service.getDriverPayoutChart()).resolves.toBeNull();
  });

  it('calculates standard daytime payout for COMMISSION driver', async () => {
    const driverId = randomUUID();
    repo.drivers.set(driverId, {
      id: driverId,
      driverCode: 'DRV-101',
      driverType: DriverType.COMMISSION,
      salaryPayoutPercent: null,
    });

    const tripId = randomUUID();
    // 14:00 IST (UTC 08:30)
    const tripStartedAt = new Date('2026-11-21T08:30:00.000Z');

    const result = await service.calculateDriverPayout(tripId, driverId, 8.5, tripStartedAt);

    expect(result.tripId).toBe(tripId);
    expect(result.driverType).toBe(DriverType.COMMISSION);
    expect(result.isAfterEightPm).toBe(false);
    expect(result.baseRate).toBe(200);
    expect(result.applicablePercent).toBe(100);
    expect(result.calculatedAmount).toBe(200);
    expect(result.isHeldForReview).toBe(false);
  });

  it('applies after 8 PM night rate for COMMISSION driver', async () => {
    const driverId = randomUUID();
    repo.drivers.set(driverId, {
      id: driverId,
      driverCode: 'DRV-102',
      driverType: DriverType.COMMISSION,
      salaryPayoutPercent: null,
    });

    const tripId = randomUUID();
    // 20:30 IST (UTC 15:00)
    const tripStartedAt = new Date('2026-11-21T15:00:00.000Z');

    const result = await service.calculateDriverPayout(tripId, driverId, 8.5, tripStartedAt);

    expect(result.isAfterEightPm).toBe(true);
    expect(result.baseRate).toBe(300);
    expect(result.calculatedAmount).toBe(300);
  });

  it('calculates 25% chart payout for SALARIED driver', async () => {
    const driverId = randomUUID();
    repo.drivers.set(driverId, {
      id: driverId,
      driverCode: 'DRV-103',
      driverType: DriverType.SALARIED,
      salaryPayoutPercent: 25.0,
    });

    const tripId = randomUUID();
    const tripStartedAt = new Date('2026-11-21T08:30:00.000Z');

    const result = await service.calculateDriverPayout(tripId, driverId, 8.5, tripStartedAt);

    expect(result.driverType).toBe(DriverType.SALARIED);
    expect(result.baseRate).toBe(200);
    expect(result.applicablePercent).toBe(25);
    expect(result.calculatedAmount).toBe(50.0);
  });

  it('auto-clears OUTSOURCED payout under ₹1,000 threshold', async () => {
    const driverId = randomUUID();
    repo.drivers.set(driverId, {
      id: driverId,
      driverCode: 'DRV-104',
      driverType: DriverType.OUTSOURCED,
    });

    const tripId = randomUUID();
    const tripStartedAt = new Date('2026-11-21T08:30:00.000Z');

    const result = await service.calculateDriverPayout(tripId, driverId, 12, tripStartedAt, 850);

    expect(result.driverType).toBe(DriverType.OUTSOURCED);
    expect(result.calculatedAmount).toBe(850);
    expect(result.isHeldForReview).toBe(false);
  });

  it('holds OUTSOURCED payout above ₹1,000 threshold for Lead/Head approval', async () => {
    const driverId = randomUUID();
    repo.drivers.set(driverId, {
      id: driverId,
      driverCode: 'DRV-105',
      driverType: DriverType.OUTSOURCED,
    });

    const tripId = randomUUID();
    const tripStartedAt = new Date('2026-11-21T08:30:00.000Z');

    const result = await service.calculateDriverPayout(tripId, driverId, 25, tripStartedAt, 1600);

    expect(result.isHeldForReview).toBe(true);
    expect(result.holdReason).toContain('exceeds ₹1,000 threshold');
  });

  it('creates ApprovalRequest when non-admin staff updates price chart', async () => {
    const hrUser = { sub: randomUUID(), role: 'HR' };
    const res = await service.upsertClientPriceChart(
      null,
      {
        name: 'Updated Default Chart',
        bands: [{ minDistanceKm: 0, ratePerKm: 28, baseFare: 150 }],
      },
      hrUser
    );

    expect(res.isPendingApproval).toBe(true);
    expect(res.approvalRequestId).toBeDefined();
    expect(approvals.requests.length).toBe(1);
    expect(approvals.requests[0].requestType).toBe('CLIENT_PRICE_CHART');
  });

  it('computes revolving credit status accurately', async () => {
    const companyId = randomUUID();
    repo.creditLimits.set(companyId, {
      companyId,
      creditLimit: 100000,
      usedCredit: 45000,
      reservedCredit: 15000,
    });

    const status = await service.getCompanyCreditStatus(companyId);

    expect(status.creditLimit).toBe(100000);
    expect(status.usedCredit).toBe(45000);
    expect(status.reservedCredit).toBe(15000);
    expect(status.availableCredit).toBe(40000);
    expect(status.isCreditExceeded).toBe(false);
  });

  it('returns company-specific rate card metadata vs global default and throws NotFoundError when missing', async () => {
    const globalChart = await service.getClientPriceChart(randomUUID());
    expect(globalChart.source).toBe('GLOBAL_DEFAULT');
    expect(globalChart.isDefault).toBe(true);
    expect(globalChart.currency).toBe('INR');

    const companyId = randomUUID();
    repo.clientChartOverride = {
      id: randomUUID(),
      name: 'Acme Enterprise Rate Card',
      companyId,
      isDefault: false,
      effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
      bands: [
        { id: randomUUID(), minDistanceKm: 0, maxDistanceKm: 15, ratePerKm: 18, baseFare: 120 },
      ],
    };

    const customChart = await service.getClientPriceChart(companyId);
    expect(customChart.source).toBe('COMPANY_CUSTOM');
    expect(customChart.isDefault).toBe(false);
    expect(customChart.companyId).toBe(companyId);
    expect(customChart.currency).toBe('INR');
    expect(customChart.bands).toHaveLength(1);

    repo.disableClientChart = true;
    await expect(service.getClientPriceChart(companyId)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('estimates fare across half-open distance bands with Decimal precision', async () => {
    const companyId = randomUUID();
    const band1Id = randomUUID();
    const band2Id = randomUUID();
    const band3Id = randomUUID();

    repo.clientChartOverride = {
      id: randomUUID(),
      name: 'Tiered B2B Rate Card',
      companyId,
      isDefault: false,
      bands: [
        { id: band1Id, minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 20, baseFare: 100 },
        { id: band2Id, minDistanceKm: 10, maxDistanceKm: 25, ratePerKm: 15.55, baseFare: 125.5 },
        { id: band3Id, minDistanceKm: 25, maxDistanceKm: null, ratePerKm: 12, baseFare: 200 },
      ],
    };

    // lower band (EXCESS_KM default)
    const lower = await service.estimateCompanyTripFare(companyId, 5);
    expect(lower.pricingMode).toBe('EXCESS_KM');
    expect(lower.matchedBand.id).toBe(band1Id);
    expect(lower.breakdown).toEqual({
      baseFare: 100,
      ratePerKm: 20,
      distanceKm: 5,
      billableKm: 5,
      distanceFare: 100,
      estimatedTotal: 200,
    });
    expect(lower.estimatedFare).toBe(200);

    // exact boundary 10 belongs to [10, 25); excess km = 12.34 - 10 = 2.34
    const boundary = await service.estimateCompanyTripFare(companyId, 12.34);
    expect(boundary.matchedBand.id).toBe(band2Id);
    // 2.34 * 15.55 = 36.387 -> 36.39; 125.50 + 36.39 = 161.89 -> rounded to 162
    expect(boundary.breakdown.billableKm).toBe(2.34);
    expect(boundary.breakdown.distanceFare).toBe(36.39);
    expect(boundary.breakdown.estimatedTotal).toBe(162);
    expect(boundary.estimatedFare).toBe(162);

    // open-ended upper band at exact boundary 25 -> excess km = 0
    const upper = await service.estimateCompanyTripFare(companyId, 25);
    expect(upper.matchedBand.id).toBe(band3Id);
    expect(upper.breakdown.billableKm).toBe(0);
    expect(upper.breakdown.estimatedTotal).toBe(200);

    // TOTAL_KM legacy mode on same bands
    repo.clientChartOverride.pricingMode = 'TOTAL_KM';
    const legacy = await service.estimateCompanyTripFare(companyId, 12.34);
    // 12.34 * 15.55 = 191.887 -> 191.89; 125.50 + 191.89 = 317.39
    expect(legacy.pricingMode).toBe('TOTAL_KM');
    expect(legacy.breakdown.distanceFare).toBe(191.89);
    expect(legacy.breakdown.estimatedTotal).toBe(317);

    // PROGRESSIVE cumulative tiers
    repo.clientChartOverride = {
      id: randomUUID(),
      name: 'Progressive B2B Rate Card',
      companyId,
      isDefault: false,
      pricingMode: 'PROGRESSIVE',
      bands: [
        { id: band1Id, minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 0, baseFare: 300 },
        { id: band2Id, minDistanceKm: 10, maxDistanceKm: 20, ratePerKm: 20, baseFare: 0 },
        { id: band3Id, minDistanceKm: 20, maxDistanceKm: null, ratePerKm: 15, baseFare: 0 },
      ],
    };
    const progressive = await service.estimateCompanyTripFare(companyId, 25);
    expect(progressive.pricingMode).toBe('PROGRESSIVE');
    expect(progressive.estimatedFare).toBe(575);
    expect(progressive.breakdown.tiers).toHaveLength(3);
  });

  it('evaluates revolving credit impact in fare estimate', async () => {
    const companyId = randomUUID();
    repo.creditLimits.set(companyId, {
      companyId,
      creditLimit: 1000,
      usedCredit: 400,
      reservedCredit: 200,
    });

    // 20 km * 25 + 100 = 600; 400 + 200 + 600 = 1200 > 1000
    const overLimit = await service.estimateCompanyTripFare(companyId, 20);
    expect(overLimit.creditCheck).toEqual({
      creditLimit: 1000,
      usedCredit: 400,
      reservedCredit: 200,
      availableCredit: 400,
      wouldExceedCredit: true,
    });

    // 10 km * 25 + 100 = 350; 400 + 200 + 350 = 950 <= 1000
    const withinLimit = await service.estimateCompanyTripFare(companyId, 10);
    expect(withinLimit.creditCheck.wouldExceedCredit).toBe(false);

    // creditLimit 0 means no credit limit configured -> wouldExceedCredit false
    repo.creditLimits.set(companyId, {
      companyId,
      creditLimit: 0,
      usedCredit: 500,
      reservedCredit: 0,
    });
    const noLimit = await service.estimateCompanyTripFare(companyId, 20);
    expect(noLimit.creditCheck.wouldExceedCredit).toBe(false);
  });

  it('throws NotFoundError when no chart exists and BadRequestError when no band matches distance', async () => {
    const companyId = randomUUID();
    repo.disableClientChart = true;
    await expect(service.estimateCompanyTripFare(companyId, 10)).rejects.toBeInstanceOf(NotFoundError);

    repo.disableClientChart = false;
    repo.clientChartOverride = {
      id: randomUUID(),
      name: 'Bounded Chart',
      companyId,
      isDefault: false,
      bands: [{ id: randomUUID(), minDistanceKm: 5, maxDistanceKm: 20, ratePerKm: 20, baseFare: 50 }],
    };

    await expect(service.estimateCompanyTripFare(companyId, 2)).rejects.toBeInstanceOf(BadRequestError);
    await expect(service.estimateCompanyTripFare(companyId, 20)).rejects.toBeInstanceOf(BadRequestError);
  });

  it('rejects credit limits exceeding DECIMAL(12,2) safe cap at validation and service layers', async () => {
    const companyId = randomUUID();
    const admin = { sub: randomUUID(), role: 'SUPER_ADMIN' };

    expect(updateCreditLimitSchema.safeParse({ creditLimit: 0 }).success).toBe(true);
    expect(updateCreditLimitSchema.safeParse({ creditLimit: MAX_CREDIT_AMOUNT }).success).toBe(true);
    expect(updateCreditLimitSchema.safeParse({ creditLimit: MAX_CREDIT_AMOUNT + 0.01 }).success).toBe(false);
    expect(updateCreditLimitSchema.safeParse({ creditLimit: 10_000_000_000 }).success).toBe(false);
    expect(updateCreditLimitSchema.safeParse({ creditLimit: -1 }).success).toBe(false);
    expect(updateCreditLimitSchema.safeParse({ creditLimit: Infinity }).success).toBe(false);

    await expect(
      service.updateCompanyCreditLimit(companyId, 10_000_000_000, admin)
    ).rejects.toBeInstanceOf(BadRequestError);
    await expect(
      service.updateCompanyCreditLimit(companyId, -100, admin)
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(repo.creditLimits.size).toBe(0);

    const saved = await service.updateCompanyCreditLimit(companyId, MAX_CREDIT_AMOUNT, admin);
    expect(saved.isPendingApproval).toBe(false);
    expect(repo.creditLimits.get(companyId)?.creditLimit).toBe(MAX_CREDIT_AMOUNT);
  });

  it('estimates fare and etaMinutes from coordinates using primary route and falls back to Haversine on error', async () => {
    const companyId = randomUUID();
    const routeProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 18.4, durationMinutes: 37, description: 'Primary' },
        { distanceKm: 24.0, durationMinutes: 42, description: 'Highway' },
      ]),
    };

    const routedService = new PriceChartsService(
      repo as any,
      undefined,
      undefined,
      routeProvider
    );

    const res = await routedService.estimateCompanyTripFare(companyId, {
      distanceKm: 5,
      pickupLat: 9.9312,
      pickupLng: 76.2673,
      dropLat: 10.1518,
      dropLng: 76.393,
    });

    expect(routeProvider.getAlternativeRoutes).toHaveBeenCalledWith(
      { latitude: 9.9312, longitude: 76.2673 },
      { latitude: 10.1518, longitude: 76.393 }
    );
    expect(res.distanceKm).toBe(18.4);
    expect(res.etaMinutes).toBe(37);
    // default mock band: baseFare 100 + 18.4 * 25 = 560
    expect(res.estimatedFare).toBe(560);

    // Distance-only legacy mode omits etaMinutes
    const legacyRes = await routedService.estimateCompanyTripFare(companyId, { distanceKm: 10 });
    expect(legacyRes.distanceKm).toBe(10);
    expect(legacyRes.etaMinutes).toBeUndefined();

    // Failing provider falls back to Haversine estimateTransit
    const failingProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockRejectedValue(new Error('timeout')),
    };
    const fallbackService = new PriceChartsService(
      repo as any,
      undefined,
      undefined,
      failingProvider
    );
    const expectedHaversine = estimateTransit(
      { latitude: 9.9312, longitude: 76.2673 },
      { latitude: 10.1518, longitude: 76.393 }
    );
    const fallbackRes = await fallbackService.estimateCompanyTripFare(companyId, {
      pickupLat: 9.9312,
      pickupLng: 76.2673,
      dropLat: 10.1518,
      dropLng: 76.393,
    });
    expect(fallbackRes.distanceKm).toBe(expectedHaversine.distanceKm);
    expect(fallbackRes.etaMinutes).toBe(expectedHaversine.etaMinutes);
  });

  it('validates coordinate and distanceKm combinations in estimateClientFareQuerySchema', () => {
    expect(
      estimateClientFareQuerySchema.safeParse({
        pickupLat: '9.9312',
        pickupLng: '76.2673',
        dropLat: '10.1518',
        dropLng: '76.393',
      }).success
    ).toBe(true);

    expect(
      estimateClientFareQuerySchema.safeParse({
        pickupLat: '9.9312',
        pickupLng: '76.2673',
      }).success
    ).toBe(false);

    expect(
      estimateClientFareQuerySchema.safeParse({
        pickupLat: '',
        pickupLng: '76.2673',
        dropLat: '10.1518',
        dropLng: '76.393',
      }).success
    ).toBe(false);

    expect(
      estimateClientFareQuerySchema.safeParse({
        pickupLat: '95',
        pickupLng: '76.2673',
        dropLat: '10.1518',
        dropLng: '76.393',
      }).success
    ).toBe(false);

    expect(estimateClientFareQuerySchema.safeParse({}).success).toBe(false);
  });
});
