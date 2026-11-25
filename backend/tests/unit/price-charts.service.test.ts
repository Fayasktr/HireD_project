import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PriceChartsService } from '../../src/modules/admin-price-charts/services/price-charts.service.js';
import { DriverType } from '../../src/modules/admin-price-charts/types/price-charts.types.js';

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

  async findActiveDriverPayoutChart() {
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
});
