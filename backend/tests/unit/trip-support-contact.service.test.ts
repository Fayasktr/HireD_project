import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { createBackdatedTripRecord } from '@modules/admin-orders/repositories/admin-orders-backdated.repository';
import { atomicDispatchOrder, createDirectTrip } from '@modules/admin-orders/repositories/admin-orders-dispatch.repository';
import { createDirectTripSchema } from '@modules/admin-orders/validations/admin-orders-operations.validation';
import { createBackdatedTripSchema } from '@modules/admin-orders/validations/admin-trips-day3.validation';
import type { RegionAdminContactRow, RegionSupportContactRepository } from '@modules/support-contacts/repositories/prisma-region-support-contact.repository';
import { SupportContactService } from '@modules/support-contacts/services/support-contact.service';
import type { RegionAdminContact } from '@modules/support-contacts/types/support-contact.types';

const kochiRegion = { id: '11111111-1111-4111-8111-111111111111', name: 'Kochi', code: 'KOCHI' };
const thrissurRegion = { id: '22222222-2222-4222-8222-222222222222', name: 'Thrissur', code: 'TCR' };
const emptyRegionId = '33333333-3333-4333-8333-333333333333';

function makeContact(overrides: Partial<RegionAdminContact>): RegionAdminContact {
  return {
    adminId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Admin User',
    role: 'ADMIN',
    phone: '+919800000001',
    whatsapp: '+919800000001',
    email: 'admin@hired.local',
    emergencyNumber: '+919800000002',
    ...overrides,
  };
}

function makeSupportService(
  rows: RegionAdminContactRow[],
  fallback: RegionAdminContact | null,
) {
  const regionRepo: RegionSupportContactRepository = {
    findDriverRegionIds: vi.fn().mockResolvedValue([]),
    findAdminsByRegionIds: vi.fn().mockResolvedValue(rows),
    findTripSupportAdminsByRegionIds: vi.fn().mockImplementation(async (ids: string[]) =>
      rows.filter((row) => ids.includes(row.region.id)),
    ),
    findDefaultAdminContact: vi.fn().mockResolvedValue(fallback),
  };

  const service = new SupportContactService(
    { get: vi.fn(), save: vi.fn() },
    regionRepo,
  );
  return { service, regionRepo };
}

describe('Trip support contact resolution', () => {
  it('prefers ADMIN over LEAD_HEAD and OPERATIONS_EXECUTIVE in the trip region', async () => {
    const leadHead = makeContact({ adminId: 'lead-1', name: 'Lead', role: 'LEAD_HEAD', phone: '+919800000010' });
    const ops = makeContact({ adminId: 'ops-1', name: 'Ops', role: 'OPERATIONS_EXECUTIVE', phone: '+919800000011' });
    const admin = makeContact({ adminId: 'admin-1', name: 'Kochi Admin', role: 'ADMIN', phone: '+919800000012' });
    const hr = makeContact({ adminId: 'hr-1', name: 'HR User', role: 'HR', phone: '+919800000013' });
    const fallback = makeContact({ adminId: 'super-1', name: 'Super Admin', role: 'SUPER_ADMIN', phone: '+919800000099' });

    const { service, regionRepo } = makeSupportService(
      [
        { region: kochiRegion, contact: hr },
        { region: kochiRegion, contact: leadHead },
        { region: kochiRegion, contact: ops },
        { region: kochiRegion, contact: admin },
      ],
      fallback,
    );

    const resolved = await service.resolveForRegion(kochiRegion.id);

    expect(resolved).toEqual({
      ...admin,
      region: kochiRegion,
      source: 'TRIP_REGION',
    });
    expect(regionRepo.findDefaultAdminContact).not.toHaveBeenCalled();
  });

  it('falls back from LEAD_HEAD to OPERATIONS_EXECUTIVE within the trip region before global fallback', async () => {
    const ops = makeContact({ adminId: 'ops-1', name: 'Thrissur Ops', role: 'OPERATIONS_EXECUTIVE' });
    const leadHead = makeContact({ adminId: 'lead-1', name: 'Thrissur Lead', role: 'LEAD_HEAD' });
    const fallback = makeContact({ adminId: 'super-1', name: 'Super Admin', role: 'SUPER_ADMIN' });

    const withLead = makeSupportService(
      [
        { region: thrissurRegion, contact: ops },
        { region: thrissurRegion, contact: leadHead },
      ],
      fallback,
    );
    expect(await withLead.service.resolveForRegion(thrissurRegion.id)).toEqual({
      ...leadHead,
      region: thrissurRegion,
      source: 'TRIP_REGION',
    });

    const opsOnly = makeSupportService(
      [{ region: thrissurRegion, contact: ops }],
      fallback,
    );
    expect(await opsOnly.service.resolveForRegion(thrissurRegion.id)).toEqual({
      ...ops,
      region: thrissurRegion,
      source: 'TRIP_REGION',
    });
  });

  it('returns fallback when regionId is null or no regional admin exists, and null when no fallback exists', async () => {
    const hrOnly = makeContact({ adminId: 'hr-1', role: 'HR' });
    const fallback = makeContact({ adminId: 'super-1', name: 'Super Admin', role: 'SUPER_ADMIN' });

    const { service, regionRepo } = makeSupportService(
      [{ region: kochiRegion, contact: hrOnly }],
      fallback,
    );

    expect(await service.resolveForRegion(null)).toEqual({
      ...fallback,
      region: null,
      source: 'FALLBACK',
    });
    expect(await service.resolveForRegion(kochiRegion.id)).toEqual({
      ...fallback,
      region: null,
      source: 'FALLBACK',
    });
    expect(regionRepo.findDefaultAdminContact).toHaveBeenCalledTimes(2);

    const noFallback = makeSupportService([], null);
    expect(await noFallback.service.resolveForRegion(emptyRegionId)).toBeNull();
  });

  it('batches region queries and default fallback lookup in resolveForRegions', async () => {
    const kochiAdmin = makeContact({ adminId: 'admin-kochi', name: 'Kochi Admin', role: 'ADMIN' });
    const fallback = makeContact({ adminId: 'super-1', name: 'Super Admin', role: 'SUPER_ADMIN' });

    const { service, regionRepo } = makeSupportService(
      [{ region: kochiRegion, contact: kochiAdmin }],
      fallback,
    );

    const result = await service.resolveForRegions([kochiRegion.id, kochiRegion.id, emptyRegionId, null]);

    expect(regionRepo.findTripSupportAdminsByRegionIds).toHaveBeenCalledTimes(1);
    expect(regionRepo.findTripSupportAdminsByRegionIds).toHaveBeenCalledWith([kochiRegion.id, emptyRegionId]);
    expect(regionRepo.findDefaultAdminContact).toHaveBeenCalledTimes(1);
    expect(result.get(kochiRegion.id)).toEqual({
      ...kochiAdmin,
      region: kochiRegion,
      source: 'TRIP_REGION',
    });
    expect(result.get('__fallback__')).toEqual({
      ...fallback,
      region: null,
      source: 'FALLBACK',
    });
  });
});

describe('Trip pickupRegionId persistence on dispatch and direct/backdated creation', () => {
  it('copies order.pickupRegionId onto trip during atomicDispatchOrder', async () => {
    const tripCreate = vi.fn().mockResolvedValue({
      id: 'trip-1',
      code: 'TRP-20261128-1001',
      status: 'ASSIGNED',
      driverId: 'driver-1',
      scheduledAt: new Date('2026-11-29T08:00:00.000Z'),
    });
    const tx = {
      $queryRaw: vi.fn(),
      order: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'order-1',
          pickupRegionId: kochiRegion.id,
          entityType: 'B2B',
          category: 'DELIVERY',
          b2cType: null,
          otpRequired: true,
          customChecklistConfig: null,
          notes: null,
          company: { companyName: 'Acme Corp' },
          route: {
            pickupAddress: 'Pickup',
            pickupLatitude: 9.97,
            pickupLongitude: 76.27,
            dropAddress: 'Drop',
            dropLatitude: 10.0,
            dropLongitude: 76.3,
            distanceKm: 12,
            etaMinutes: 30,
          },
          vehicleRequirement: { vehicleNeeded: 'Car' },
          contact: { contactName: 'Ravi', contactPhone: '+919876543210' },
          fare: { amount: 1500 },
        }),
        update: vi.fn().mockResolvedValue({
          id: 'order-1',
          code: 'ORD-1',
          status: 'DRIVER_ASSIGNED',
          source: 'B2B_PORTAL',
          companyId: null,
          entityType: 'B2B',
          category: 'DELIVERY',
          b2cType: null,
          otpRequired: true,
          yardRuleRequired: true,
          workType: null,
          customChecklistConfig: null,
          notes: null,
          deliveryOtp: '123456',
          yardReceiverOtp: null,
          b2cLinkOtp: null,
          pickupRegionId: kochiRegion.id,
          isCreditHeld: false,
          creditHeldReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          route: null,
          vehicleRequirement: null,
          contact: null,
          fare: null,
          cancellation: null,
          rejection: null,
        }),
      },
      trip: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: tripCreate,
      },
      driver: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      driverPayoutChart: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const prisma = {
      $transaction: vi.fn().mockImplementation((cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
    } as unknown as PrismaClient;

    await atomicDispatchOrder(prisma, 'order-1', {
      driverId: 'driver-1',
      driverName: 'Driver One',
      driverPhone: '+919876543211',
      vehicleNumber: 'KL-07-AB-1234',
      scheduledAt: new Date('2026-11-29T08:00:00.000Z'),
      deliveryOtp: '123456',
    });

    expect(tripCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          pickupRegionId: kochiRegion.id,
        }),
      }),
    );
  });

  it('persists pickupRegionId in createDirectTrip and createBackdatedTripRecord and validates UUIDs', async () => {
    const tripCreate = vi.fn().mockResolvedValue({
      id: 'trip-2',
      code: 'TRP-20261128-2002',
      status: 'ASSIGNED',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const directTx = {
      $queryRaw: vi.fn(),
      trip: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: tripCreate,
      },
    };
    const directPrisma = {
      trip: directTx.trip,
      $transaction: vi.fn((cb: (client: typeof directTx) => Promise<unknown>) => cb(directTx)),
    } as unknown as PrismaClient;

    await createDirectTrip(
      directPrisma,
      {
        clientName: 'Client Co',
        contactPersonName: 'Contact Name',
        contactPersonPhone: '+919876543210',
        pickupAddress: 'Pickup Street',
        pickupLatitude: 9.97,
        pickupLongitude: 76.27,
        dropAddress: 'Drop Street',
        dropLatitude: 10.0,
        dropLongitude: 76.3,
        scheduledDatetime: new Date('2026-11-29T08:00:00.000Z'),
        tripAmount: 1000,
        driverSplitPercent: 70,
        driverId: '11111111-1111-4111-8111-111111111112',
        pickupRegionId: thrissurRegion.id,
      },
      { id: '11111111-1111-4111-8111-111111111112', fullName: 'Driver', phone: '+919876543211' },
      '123456',
      10,
      25,
    );

    expect(tripCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          pickupRegionId: thrissurRegion.id,
        }),
      }),
    );

    const backdatedCreate = vi.fn().mockResolvedValue({
      id: 'trip-3',
      code: 'OFF-20261128-3003',
      status: 'CLOSED',
      isBackdated: true,
      manualEvidence: true,
      creatorAdminId: 'admin-1',
      backdatedApprovedById: null,
      backdatedRejectedById: null,
      backdatedJustification: 'Offline trip justification',
      backdatedRejectionReason: null,
      backdatedEvidencePhotos: null,
      scheduledAt: new Date('2026-11-27T08:00:00.000Z'),
      createdAt: new Date(),
      driver: { id: 'driver-1', driverCode: 'DRV-1', user: { fullName: 'Driver' } },
      route: { vehicleNeeded: 'Car' },
      execution: { startOdometerReading: 100, endOdometerReading: 120, odometerDistanceKm: 20 },
    });
    const backdatedPrisma = {
      $transaction: vi.fn().mockImplementation((cb: (tx: { trip: { create: typeof backdatedCreate } }) => Promise<unknown>) =>
        cb({ trip: { create: backdatedCreate } }),
      ),
    } as unknown as PrismaClient;

    await createBackdatedTripRecord(
      backdatedPrisma,
      {
        scheduledAt: new Date('2026-11-27T08:00:00.000Z'),
        driverId: '11111111-1111-4111-8111-111111111112',
        clientName: 'Client Co',
        pickupRegionId: kochiRegion.id,
        contactPersonName: 'Contact Name',
        contactPersonPhone: '+919876543210',
        pickupAddress: 'Pickup Street',
        dropAddress: 'Drop Street',
        vehicleNeeded: 'Car',
        startOdometerReading: 100,
        endOdometerReading: 120,
        justification: 'Offline trip justification',
      },
      'admin-1',
    );

    expect(backdatedCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          pickupRegionId: kochiRegion.id,
        }),
      }),
    );

    expect(
      createDirectTripSchema.safeParse({
        clientName: 'Client Co',
        contactPersonName: 'Contact Name',
        contactPersonPhone: '+919876543210',
        pickupAddress: 'Pickup Street',
        pickupLatitude: 9.97,
        pickupLongitude: 76.27,
        dropAddress: 'Drop Street',
        dropLatitude: 10.0,
        dropLongitude: 76.3,
        scheduledDatetime: '2026-11-29T08:00:00.000Z',
        driverId: '11111111-1111-4111-8111-111111111112',
        pickupRegionId: 'not-a-uuid',
      }).success,
    ).toBe(false);

    expect(
      createBackdatedTripSchema.safeParse({
        scheduledAt: '2026-11-27T08:00:00.000Z',
        driverId: '11111111-1111-4111-8111-111111111112',
        clientName: 'Client Co',
        pickupRegionId: 'not-a-uuid',
        contactPersonName: 'Contact Name',
        contactPersonPhone: '+919876543210',
        pickupAddress: 'Pickup Street',
        dropAddress: 'Drop Street',
        vehicleNeeded: 'Car',
        startOdometerReading: 100,
        endOdometerReading: 120,
        justification: 'Offline trip justification',
      }).success,
    ).toBe(false);
  });
});
