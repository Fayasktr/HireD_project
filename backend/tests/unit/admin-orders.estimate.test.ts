import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '@/modules/admin-orders/services/admin-orders.service.js';
import { AdminOrderEntity, OrderSource, OrderStatus } from '@/modules/admin-orders/types/admin-orders.types.js';
import { BadRequestError, ForbiddenError } from '@/shared/errors/app.error.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';

describe('OrderFareEstimateService & RBAC Accept Flow', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const dayOrderId = 'd1111111-1111-4111-8111-111111111111';
  const nightOrderId = 'd2222222-2222-4222-8222-222222222222';
  const commissionDriverId = 'e1111111-1111-4111-8111-111111111111';
  const salariedDriverId = 'e2222222-2222-4222-8222-222222222222';
  const outsourcedDriverId = 'e3333333-3333-4333-8333-333333333333';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repo);

    repo.seedCompany({
      id: companyId,
      companyName: 'Google India',
      contactPerson: 'Priya',
      contactEmail: 'ops@google.example',
      contactPhone: '+919876543210',
      isActive: true,
    });

    // 14:15 UTC = 19:45 IST (before 8 PM)
    repo.seedOrder(
      new AdminOrderEntity({
        id: dayOrderId,
        code: 'ORD-DAY-001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop B',
        dropLatitude: 12.84,
        dropLongitude: 77.66,
        scheduledAt: new Date('2026-11-27T14:15:00.000Z'),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Priya',
        contactPhone: '+919876543210',
        notes: null,
        distanceKm: 12,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    // 14:35 UTC = 20:05 IST (after 8 PM)
    repo.seedOrder(
      new AdminOrderEntity({
        id: nightOrderId,
        code: 'ORD-NIGHT-001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop B',
        dropLatitude: 12.84,
        dropLongitude: 77.66,
        scheduledAt: new Date('2026-11-27T14:35:00.000Z'),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Priya',
        contactPhone: '+919876543210',
        notes: null,
        distanceKm: 12,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    repo.seedClientPriceChart({
      id: 'chart-google',
      name: 'Google Rate Card',
      companyId,
      pricingMode: 'EXCESS_KM',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 250, ratePerKm: 25 },
        { minDistanceKm: 10, maxDistanceKm: null, baseFare: 250, ratePerKm: 20 },
      ],
    });

    repo.seedDriverPayoutChart({
      id: 'drv-chart-1',
      name: 'Phase 2 Driver Chart',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
        { minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
      ],
    });

    repo.seedDriver({
      id: commissionDriverId,
      driverCode: 'DRV-01',
      fullName: 'Ramu',
      phone: '+919900112233',
      status: 'ACTIVE',
      driverType: 'COMMISSION',
    });

    repo.seedDriver({
      id: salariedDriverId,
      driverCode: 'DRV-02',
      fullName: 'Suresh',
      phone: '+919900112234',
      status: 'ACTIVE',
      driverType: 'SALARIED',
      salaryPayoutPercent: 25,
    });

    repo.seedDriver({
      id: outsourcedDriverId,
      driverCode: 'DRV-03',
      fullName: 'External Partner',
      phone: '+919900112235',
      status: 'ACTIVE',
      driverType: 'OUTSOURCED',
    });
  });

  it('calculates client fare and driver payout using IST start time (FR-509, FR-1004)', async () => {
    const admin = { id: 'adm-1', role: 'ADMIN', canViewPrices: true };
    const dayRes = await service.getOrderEstimate(dayOrderId, admin, commissionDriverId);
    expect(dayRes.priceMasked).toBe(false);
    expect(dayRes.clientEstimate?.estimatedFare).toBe(290); // 250 + (12-10)*20
    expect(dayRes.driverPayoutEstimate?.timeBandLabel).toBe('STANDARD');
    expect(dayRes.driverPayoutEstimate?.estimatedPayout).toBe(250);

    const nightRes = await service.getOrderEstimate(nightOrderId, admin, commissionDriverId);
    expect(nightRes.clientEstimate?.estimatedFare).toBe(290); // no night surcharge on client billing
    expect(nightRes.driverPayoutEstimate?.timeBandLabel).toBe('AFTER_8_PM');
    expect(nightRes.driverPayoutEstimate?.estimatedPayout).toBe(350);

    const salariedNight = await service.getOrderEstimate(nightOrderId, admin, salariedDriverId);
    expect(salariedNight.driverPayoutEstimate?.estimatedPayout).toBe(87.5);

    const outsourced = await service.getOrderEstimate(dayOrderId, admin, outsourcedDriverId);
    expect(outsourced.driverPayoutEstimate?.requiresManualShare).toBe(true);
    expect(outsourced.driverPayoutEstimate?.estimatedPayout).toBeNull();
  });

  it('masks numeric amounts for Operations Executive without canViewPrices', async () => {
    const opsNoPrice = { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', canViewPrices: false };
    const res = await service.getOrderEstimate(dayOrderId, opsNoPrice, commissionDriverId);
    expect(res.hasEstimate).toBe(true);
    expect(res.priceMasked).toBe(true);
    expect(res.clientEstimate).toBeNull();
    expect(res.driverPayoutEstimate).toBeNull();
  });

  it('lets Operations Executive without price access accept order with auto-applied chart fare', async () => {
    const opsNoPrice = { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', canViewPrices: false };
    const accepted = await service.acceptOrder(dayOrderId, {}, opsNoPrice);
    expect(accepted.status).toBe(OrderStatus.ACCEPTED);
    expect(accepted.amount).toBe(290);
  });

  it('blocks Operations Executive without price access from manually setting or overriding amount', async () => {
    const opsNoPrice = { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', canViewPrices: false };
    await expect(
      service.acceptOrder(dayOrderId, { amount: 500, note: 'Manual try' }, opsNoPrice),
    ).rejects.toThrow(ForbiddenError);
  });

  it('blocks Operations Executive without price access when no client price chart matches', async () => {
    repo.clear();
    repo.seedOrder(
      new AdminOrderEntity({
        id: dayOrderId,
        code: 'ORD-NOCHART',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop B',
        dropLatitude: 12.84,
        dropLongitude: 77.66,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Priya',
        contactPhone: '+919876543210',
        notes: null,
        distanceKm: 12,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const opsNoPrice = { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', canViewPrices: false };
    await expect(service.acceptOrder(dayOrderId, {}, opsNoPrice)).rejects.toThrow(BadRequestError);
  });

  it('requires an override reason when permitted staff changes the chart-estimated fare', async () => {
    const opsWithPrice = { id: 'ops-2', role: 'OPERATIONS_EXECUTIVE', canViewPrices: true };
    await expect(service.acceptOrder(dayOrderId, { amount: 400 }, opsWithPrice)).rejects.toThrow(ForbiddenError);
    const finance = { id: 'admin-2', role: 'ADMIN', canViewPrices: true };
    await expect(
      service.acceptOrder(dayOrderId, { amount: 400 }, finance),
    ).rejects.toThrow(BadRequestError);

    const accepted = await service.acceptOrder(
      dayOrderId,
      { amount: 400, note: 'Extra toll and waiting agreed' },
      finance,
    );
    expect(accepted.amount).toBe(400);
    expect(accepted.fareAdjustmentNote).toContain('Chart estimate ₹290 overridden to ₹400');
  });

  it('rounds fractional client estimate to whole rupees so acceptOrder matches getOrderEstimate without override reason', async () => {
    const fractionalOrderId = 'd3333333-3333-4333-8333-333333333333';
    repo.seedOrder(
      new AdminOrderEntity({
        id: fractionalOrderId,
        code: 'ORD-FRAC-001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop B',
        dropLatitude: 12.84,
        dropLongitude: 77.66,
        scheduledAt: new Date('2026-11-27T14:15:00.000Z'),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Priya',
        contactPhone: '+919876543210',
        notes: null,
        distanceKm: 12.14,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const admin = { id: 'adm-1', role: 'ADMIN', canViewPrices: true };
    const estimateRes = await service.getOrderEstimate(fractionalOrderId, admin);
    // 250 + (12.14 - 10) * 20 = 292.8 -> 293
    expect(estimateRes.clientEstimate?.estimatedFare).toBe(293);

    const accepted = await service.acceptOrder(
      fractionalOrderId,
      { amount: estimateRes.clientEstimate!.estimatedFare },
      admin,
    );
    expect(accepted.status).toBe(OrderStatus.ACCEPTED);
    expect(accepted.amount).toBe(293);
  });
});
