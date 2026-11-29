import { describe, expect, it, vi } from 'vitest';
import {
  buildTripCategoryView,
  mapCommercialForViewer,
  resolveTripEditLock,
  TRIP_EDIT_LOCK_MESSAGE,
} from '@modules/admin-telemetry/services/trip-category-view.mapper.js';
import { LiveTripRecord } from '@modules/admin-telemetry/types/admin-telemetry.types.js';
import {
  PRESTART_EDIT_LOCKED_MESSAGE,
  TripPreStartEditService,
} from '@modules/admin-orders/services/trip-prestart-edit.service.js';
import { TripBackdatedService } from '@modules/admin-orders/services/trip-backdated.service.js';
import {
  createBackdatedTripSchema,
  editPreStartTripSchema,
  rejectBackdatedTripSchema,
} from '@modules/admin-orders/validations/admin-trips-day3.validation.js';
import { B2CTripsService } from '@modules/b2c-trips/services/b2c-trips.service.js';
import { createB2CTripSchema } from '@modules/b2c-trips/validations/b2c-trips.validation.js';
import { PrismaAdminStatementsRepository } from '@modules/admin-statements/repositories/admin-statements.repository.js';
import { AdminDriversPayoutRepository } from '@modules/admin-drivers/repositories/admin-drivers.payout.repository.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@shared/errors/app.error.js';

const baseLiveTripRecord = (overrides: Partial<LiveTripRecord> = {}): LiveTripRecord => ({
  id: '11111111-1111-4111-8111-111111111111',
  code: 'TRP-20261123-1001',
  orderId: null,
  driverId: '22222222-2222-4222-8222-222222222222',
  status: 'ASSIGNED',
  scheduledAt: new Date('2026-11-24T10:00:00.000Z'),
  pickupLatitude: 9.9816,
  pickupLongitude: 76.2999,
  destinationLatitude: 10.0159,
  destinationLongitude: 76.3419,
  pickupAddress: 'MG Road Collection Point, Kochi',
  dropAddress: 'Partner Yard, Kalamassery',
  routeShortLabel: 'MG Road -> Yard',
  company: 'Acme Motors',
  vehicleNeeded: 'Sedan',
  distanceKm: 14.5,
  etaMinutes: 35,
  contactName: 'Yard Supervisor',
  contactPhone: '+919876543210',
  contactCompanyLabel: 'Acme Motors',
  notes: null,
  concernPending: false,
  concernReason: null,
  concernDescription: null,
  concernRaisedAt: null,
  startSelfiePath: null,
  dropOtp: '123456',
  startLatitude: null,
  startLongitude: null,
  startedAt: null,
  completedAt: null,
  createdAt: new Date('2026-11-23T08:00:00.000Z'),
  updatedAt: new Date('2026-11-23T08:00:00.000Z'),
  driver: {
    id: '22222222-2222-4222-8222-222222222222',
    driverCode: 'DRV-001',
    fullName: 'Ravi Kumar',
    phone: '+919000000001',
    vehicleTypes: ['Sedan'],
    fuelTypes: ['PETROL'],
    gearTypes: ['AUTOMATIC'],
    status: 'ACTIVE',
  },
  order: null,
  commercial: {
    tripAmount: 1500,
    driverSplitPercent: 70,
    companySplitPercent: 30,
    walletCreditAmount: 1050,
    payoutStatus: 'CREDITED',
    payoutHoldStatus: 'NONE',
  },
  ...overrides,
});

describe('Task 3.1: Category Trip View & Role Price Visibility', () => {
  it('builds RETURN view with collection point ETA and yard receiver OTP', () => {
    const view = buildTripCategoryView(
      baseLiveTripRecord({
        category: 'RETURN',
        yardReceiverOtp: '654321',
        startedAt: new Date('2026-11-24T10:05:00.000Z'),
      }),
    );

    expect(view.category).toBe('RETURN');
    expect(view.returnDetails).toEqual({
      collectionPointAddress: 'MG Road Collection Point, Kochi',
      collectionPointEtaMinutes: 35,
      collectionPointArrivedAt: '2026-11-24T10:05:00.000Z',
      yardAddress: 'Partner Yard, Kalamassery',
      yardReceiverName: 'Yard Supervisor',
      yardReceiverPhone: '+919876543210',
      yardReceiverOtp: '654321',
    });
  });

  it('builds VEHICLE_CHANGE view with dual vehicle photos and key handover', () => {
    const primary = { front: 'p1.jpg', back: 'p2.jpg', left: 'p3.jpg', right: 'p4.jpg' };
    const secondary = { front: 's1.jpg', back: 's2.jpg', left: 's3.jpg', right: 's4.jpg' };
    const view = buildTripCategoryView(
      baseLiveTripRecord({
        category: 'VEHICLE_CHANGE',
        vehiclePhotos: primary,
        secondaryVehiclePhotos: secondary,
        handoverChecklist: { keyHandoverConfirmed: true, notes: 'Keys handed over' },
      }),
    );

    expect(view.vehicleChangeDetails).toEqual({
      primaryVehiclePhotos: primary,
      secondaryVehiclePhotos: secondary,
      handoverChecklist: { keyHandoverConfirmed: true, notes: 'Keys handed over' },
      keyHandoverConfirmed: true,
    });
  });

  it('builds OTHER_WORKS view with custom checklist and optional OTP', () => {
    const config = [{ id: 'wash', label: 'Vehicle wash', required: true }];
    const items = [{ id: 'wash', completed: true }];
    const view = buildTripCategoryView(
      baseLiveTripRecord({
        category: 'OTHER_WORKS',
        otpRequired: false,
        customChecklistConfig: config,
        customChecklistItems: items,
      }),
    );

    expect(view.otherWorksDetails).toEqual({
      customChecklistConfig: config,
      customChecklistItems: items,
      otpRequired: false,
    });
  });

  it('resolves edit lock state based on trip status', () => {
    expect(resolveTripEditLock('ASSIGNED')).toEqual({ isEditable: true, editLockReason: null });
    expect(resolveTripEditLock('ONGOING')).toEqual({ isEditable: true, editLockReason: null });
    expect(resolveTripEditLock('CLOSED')).toEqual({
      isEditable: false,
      editLockReason: TRIP_EDIT_LOCK_MESSAGE,
    });
    expect(resolveTripEditLock('CANCELLED')).toEqual({
      isEditable: false,
      editLockReason: TRIP_EDIT_LOCK_MESSAGE,
    });
  });

  it('hides commercial price details from OPERATIONS_EXECUTIVE but shows to ADMIN', () => {
    const record = baseLiveTripRecord();
    expect(mapCommercialForViewer(record, 'OPERATIONS_EXECUTIVE')).toBeNull();
    expect(mapCommercialForViewer(record, 'ADMIN')).toEqual({
      tripAmount: 1500,
      driverSplitPercent: 70,
      companySplitPercent: 30,
      walletCreditAmount: 1050,
      payoutStatus: 'CREDITED',
      payoutHoldStatus: 'NONE',
    });
  });
});

describe('Task 3.2: Pre-Start Trip Editing & Locking', () => {
  const makeNotifier = () => ({
    sendToDriver: vi.fn().mockResolvedValue(true),
    sendToDrivers: vi.fn().mockResolvedValue(1),
    sendToCompany: vi.fn().mockResolvedValue(true),
    sendToAdmin: vi.fn().mockResolvedValue(true),
  });

  it('updates pre-start ASSIGNED trip, records audit diff, and notifies driver and B2B partner', async () => {
    const existing = {
      id: 'trip-1',
      code: 'TRP-100',
      status: 'ASSIGNED',
      driverId: 'drv-1',
      scheduledAt: new Date('2026-11-25T10:00:00.000Z'),
      notes: null,
      companyId: 'comp-1',
      editAuditLog: [],
      route: {
        vehicleNeeded: 'Sedan',
        pickupAddress: 'Old Pickup Address',
        pickupLatitude: 9.9,
        pickupLongitude: 76.2,
        dropAddress: 'Old Drop Address',
        destinationLatitude: 10.0,
        destinationLongitude: 76.3,
      },
    };
    const updated = {
      ...existing,
      driverId: 'drv-2',
      route: { ...existing.route, vehicleNeeded: 'SUV', pickupAddress: 'New Pickup Address' },
    };

    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue(existing),
      applyPreStartTripEdit: vi.fn().mockResolvedValue(updated),
    } as any;
    const dispatch = {
      validateCandidateDriver: vi.fn().mockResolvedValue({ driver: { id: 'drv-2' } }),
    } as any;
    const notifier = makeNotifier();

    const service = new TripPreStartEditService(repo, dispatch, notifier as any);
    const result = await service.editPreStartTrip(
      'trip-1',
      { driverId: 'drv-2', vehicleNeeded: 'SUV', pickupAddress: 'New Pickup Address' },
      'admin-1',
    );

    expect(result.driverId).toBe('drv-2');
    expect(dispatch.validateCandidateDriver).toHaveBeenCalledWith(
      'drv-2',
      existing.scheduledAt,
      expect.objectContaining({ isReplacement: true, excludeTripId: 'trip-1' }),
    );
    expect(repo.applyPreStartTripEdit).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({ vehicleNeeded: 'SUV' }),
      expect.arrayContaining([
        expect.objectContaining({
          editedByAdminId: 'admin-1',
          changes: expect.objectContaining({
            driverId: { from: 'drv-1', to: 'drv-2' },
            vehicleNeeded: { from: 'Sedan', to: 'SUV' },
          }),
        }),
      ]),
    );
    expect(notifier.sendToDriver).toHaveBeenCalledTimes(2);
    expect(notifier.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'comp-1', type: 'TRIP_PRESTART_EDITED' }),
    );
  });

  it('allows editing an active ONGOING trip, records audit log, and notifies driver app', async () => {
    const existing = {
      id: 'trip-active-1',
      code: 'TRP-ACTIVE-1',
      status: 'ONGOING',
      driverId: 'drv-1',
      scheduledAt: new Date('2026-10-20T10:00:00Z'),
      notes: null,
      company: 'Acme Corp',
      companyId: 'comp-1',
      editAuditLog: [],
      route: {
        vehicleNeeded: 'Sedan',
        pickupAddress: 'Old Pickup',
        pickupLatitude: 10,
        pickupLongitude: 76,
        dropAddress: 'Old Drop',
        destinationLatitude: 10.1,
        destinationLongitude: 76.1,
      },
    };
    const updated = {
      ...existing,
      route: { ...existing.route, dropAddress: 'Updated Drop Point' },
    };

    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue(existing),
      applyPreStartTripEdit: vi.fn().mockResolvedValue(updated),
    } as any;
    const notifier = makeNotifier();
    const service = new TripPreStartEditService(repo, {} as any, notifier as any);

    const result = await service.editPreStartTrip(
      'trip-active-1',
      {
        dropAddress: 'Updated Drop Point',
        driverMessage: 'Client updated destination gate',
        reason: 'Active route destination updated by client',
      },
      'admin-1',
    );

    expect(result.route?.dropAddress).toBe('Updated Drop Point');
    expect(repo.applyPreStartTripEdit).toHaveBeenCalledWith(
      'trip-active-1',
      expect.objectContaining({ dropAddress: 'Updated Drop Point' }),
      expect.arrayContaining([
        expect.objectContaining({
          action: 'TRIP_ACTIVE_EDITED',
          editedByAdminId: 'admin-1',
          reason: 'Active route destination updated by client',
        }),
      ]),
    );
    expect(notifier.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: 'drv-1',
        type: 'TRIP_ACTIVE_EDITED',
        body: expect.stringContaining('Client updated destination gate'),
        data: expect.objectContaining({
          tripId: 'trip-active-1',
          driverMessage: 'Client updated destination gate',
        }),
      }),
    );
  });

  it('blocks edits with 409 ConflictError once trip is CLOSED or CANCELLED', async () => {
    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue({ id: 'trip-1', status: 'CLOSED', editAuditLog: [] }),
      applyPreStartTripEdit: vi.fn(),
    } as any;
    const service = new TripPreStartEditService(repo, {} as any, makeNotifier() as any);

    await expect(
      service.editPreStartTrip('trip-1', { vehicleNeeded: 'SUV' }, 'admin-1'),
    ).rejects.toThrow(new ConflictError(PRESTART_EDIT_LOCKED_MESSAGE));
    expect(repo.applyPreStartTripEdit).not.toHaveBeenCalled();
  });

  it('rejects unknown fields and empty payloads via strict Zod schema', () => {
    expect(editPreStartTripSchema.safeParse({}).success).toBe(false);
    expect(editPreStartTripSchema.safeParse({ vehicleNeeded: 'SUV', hackerField: true }).success).toBe(false);
    expect(editPreStartTripSchema.safeParse({ vehicleNeeded: 'SUV' }).success).toBe(true);
  });
});

describe('Task 3.3: Manual B2C Trip Creation & Live OTP Link Viewer', () => {
  it('auto-sets dropAddress to pickupAddress for ROUND_TRIP and generates 6-digit OTP', async () => {
    const repo = {
      findPackageById: vi.fn().mockResolvedValue({
        id: 'pkg-1',
        name: 'City Round Trip',
        description: null,
        fixedPrice: 900,
        includedKm: 20,
        extraKmRate: 20,
        includedWaitingMinutes: 60,
        excessWaitingRatePerMin: 5,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      createB2CTripWithDetails: vi.fn().mockImplementation(async (params) => ({
        trip: { id: 'trip-b2c-1', code: params.tripCode, scheduledAt: params.scheduledAt, status: 'ASSIGNED', createdAt: new Date() },
        b2cDetail: {
          customerName: params.customerName,
          customerPhone: params.customerPhone,
          customerEmail: params.customerEmail ?? null,
          extraContactPhone: params.extraContactPhone ?? null,
          trackingToken: params.trackingToken,
        },
        package: null,
        driver: { id: params.driverId, driverCode: 'DRV-9', user: { fullName: 'Arun', phone: '+919000000009' } },
        route: { pickupAddress: params.pickupAddress, dropAddress: params.dropAddress },
        execution: { dropOtp: params.dropOtp },
      })),
    } as any;

    const service = new B2CTripsService(repo);
    const res = await service.createB2CTrip({
      tripType: 'ROUND_TRIP',
      customerName: 'Meera Nair',
      customerPhone: '+919876543210',
      customerEmail: 'meera@example.com',
      extraContactPhone: '+919876543211',
      packageId: 'pkg-1',
      pickupAddress: '123 Marine Drive, Kochi',
      driverId: '33333333-3333-4333-8333-333333333333',
      scheduledAt: '2026-11-25T09:00:00.000Z',
    });

    expect(res.tripType).toBe('ROUND_TRIP');
    expect(res.dropAddress).toBe('123 Marine Drive, Kochi');
    expect(res.customerEmail).toBe('meera@example.com');
    expect(res.extraContactPhone).toBe('+919876543211');
    expect(res.dropOtp).toMatch(/^\d{4}$/);
    expect(repo.createB2CTripWithDetails).toHaveBeenCalledWith(
      expect.objectContaining({
        tripType: 'ROUND_TRIP',
        pickupAddress: '123 Marine Drive, Kochi',
        dropAddress: '123 Marine Drive, Kochi',
        customerEmail: 'meera@example.com',
        extraContactPhone: '+919876543211',
      }),
    );
  });

  it('requires dropAddress for ONE_WAY but allows omitting it for ROUND_TRIP', () => {
    const base = {
      customerName: 'Meera Nair',
      customerPhone: '+919876543210',
      pickupAddress: '123 Marine Drive, Kochi',
      driverId: '33333333-3333-4333-8333-333333333333',
      scheduledAt: '2026-11-25T09:00:00.000Z',
    };
    expect(createB2CTripSchema.safeParse({ ...base, tripType: 'ONE_WAY' }).success).toBe(false);
    expect(createB2CTripSchema.safeParse({ ...base, tripType: 'ROUND_TRIP' }).success).toBe(true);
  });

  it('returns live OTP and tracking link for B2C trips and rejects non-B2C trips', async () => {
    const repo = {
      findTripById: vi
        .fn()
        .mockResolvedValueOnce({
          id: 'trip-b2c-1',
          code: 'B2C-123',
          status: 'ONGOING',
          b2cType: 'ONE_WAY',
          b2cDetail: { customerName: 'Meera', customerPhone: '+919876543210', trackingToken: 'tok123' },
          execution: { b2cLinkOtp: '789012', dropOtp: '789012' },
        })
        .mockResolvedValueOnce({ id: 'trip-b2b-1', b2cDetail: null }),
    } as any;

    const service = new B2CTripsService(repo);
    const otpLink = await service.getOtpLink('trip-b2c-1');
    expect(otpLink.otp).toBe('789012');
    expect(otpLink.trackingUrl).toContain('/t/tok123');

    await expect(service.getOtpLink('trip-b2b-1')).rejects.toThrow(BadRequestError);
  });
});

describe('Task 3.4: Back-Dated Trip Maker-Checker & Billing/Payout Guards', () => {
  it('validates justification and odometer readings in Zod schema', () => {
    const pastIso = new Date(Date.now() - 86_400_000).toISOString();
    const valid = {
      scheduledAt: pastIso,
      driverId: '33333333-3333-4333-8333-333333333333',
      clientName: 'Acme Corp',
      contactPersonName: 'John',
      contactPersonPhone: '+919876543210',
      pickupAddress: 'Pickup Point A',
      dropAddress: 'Drop Point B',
      vehicleNeeded: 'Sedan',
      startOdometerReading: 12000,
      endOdometerReading: 12045,
      justification: 'Driver phone battery died during emergency dispatch.',
    };

    expect(createBackdatedTripSchema.safeParse(valid).success).toBe(true);
    expect(createBackdatedTripSchema.safeParse({ ...valid, justification: '' }).success).toBe(false);
    expect(createBackdatedTripSchema.safeParse({ ...valid, endOdometerReading: 11999 }).success).toBe(false);
    expect(rejectBackdatedTripSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(rejectBackdatedTripSchema.safeParse({ reason: 'Odometer photo mismatch' }).success).toBe(true);
  });

  it('enforces maker-checker anti-self-approval, idempotent approval, and rejection rules', async () => {
    const repo = {
      findDirectTripById: vi.fn(),
      findTripById: vi.fn().mockResolvedValue(null),
      approveBackdatedTrip: vi.fn(),
      rejectBackdatedTrip: vi.fn(),
    } as any;
    const notifier = { sendToAdmin: vi.fn().mockResolvedValue(true) } as any;
    const service = new TripBackdatedService(repo, notifier);

    // self-approval blocked
    repo.findDirectTripById.mockResolvedValueOnce({
      id: 'bk-1',
      code: 'BKD-1',
      isBackdated: true,
      creatorAdminId: 'admin-maker',
      backdatedApprovedById: null,
      backdatedRejectedById: null,
    });
    await expect(service.approveBackdatedTrip('bk-1', 'admin-maker')).rejects.toThrow(ForbiddenError);

    // second admin approves
    repo.findDirectTripById.mockResolvedValueOnce({
      id: 'bk-1',
      code: 'BKD-1',
      isBackdated: true,
      creatorAdminId: 'admin-maker',
      backdatedApprovedById: null,
      backdatedRejectedById: null,
    });
    repo.approveBackdatedTrip.mockResolvedValueOnce({
      id: 'bk-1',
      code: 'BKD-1',
      isBackdated: true,
      creatorAdminId: 'admin-maker',
      backdatedApprovedById: 'admin-checker',
    });
    const approved = await service.approveBackdatedTrip('bk-1', 'admin-checker');
    expect(approved.backdatedApprovedById).toBe('admin-checker');

    // repeat approval is idempotent without extra DB write
    repo.findDirectTripById.mockResolvedValueOnce(approved);
    const repeat = await service.approveBackdatedTrip('bk-1', 'admin-checker');
    expect(repeat.backdatedApprovedById).toBe('admin-checker');
    expect(repo.approveBackdatedTrip).toHaveBeenCalledTimes(1);

    // missing trip throws NotFoundError
    repo.findDirectTripById.mockResolvedValueOnce(null);
    await expect(service.rejectBackdatedTrip('missing', 'admin-checker', 'Invalid')).rejects.toThrow(NotFoundError);
  });

  it('excludes unapproved back-dated trips in billing statements and payout queries', async () => {
    const prismaStatementsMock = { trip: { findMany: vi.fn().mockResolvedValue([]) } } as any;
    const statementsRepo = new PrismaAdminStatementsRepository(prismaStatementsMock);
    await statementsRepo.findEligibleTripsForBilling(
      'comp-1',
      'Acme',
      new Date('2026-11-01T00:00:00Z'),
      new Date('2026-11-30T23:59:59Z'),
    );
    expect(prismaStatementsMock.trip.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              OR: [
                { isBackdated: false },
                { isBackdated: true, backdatedApprovedById: { not: null } },
              ],
            },
          ]),
        }),
      }),
    );

    const prismaPayoutMock = {
      driverMonthlyPayout: { findMany: vi.fn().mockResolvedValue([]) },
      trip: { findMany: vi.fn().mockResolvedValue([]) },
    } as any;
    const payoutRepo = new AdminDriversPayoutRepository(prismaPayoutMock);
    await payoutRepo.findPendingCreditedTrips();
    expect(prismaPayoutMock.trip.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { isBackdated: false },
            { isBackdated: true, backdatedApprovedById: { not: null } },
          ],
        }),
      }),
    );
  });
});
