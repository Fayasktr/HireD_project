/**
 * ==============================================================================
 * Unit Tests: Admin Telemetry Service (ADM-020 / US-047)
 * File: tests/unit/admin-telemetry.service.test.ts (Full Dot Notation per agent.md)
 * Validates domain logic, defensive Decimal conversion, dynamic ETAs,
 * zero credential leakage, filtering, and NotFound exceptions
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminTelemetryService } from '../../src/modules/admin-telemetry/services/admin-telemetry.service';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository';
import { LiveTripRecord } from '../../src/modules/admin-telemetry/types/admin-telemetry.types';
import { NotFoundError } from '../../src/shared/errors/app.error';
import type { PrivateObjectStorage } from '../../src/shared/storage/private-object-storage';

describe('AdminTelemetryService Unit Tests (ADM-020 / US-047)', () => {
  let repository: InMemoryAdminTelemetryRepository;
  let service: AdminTelemetryService;

  const mockPrismaDecimal = (value: number) => ({
    toNumber: () => value,
    toString: () => value.toString(),
  });

  const createMockRecord = (overrides: Partial<LiveTripRecord> = {}): LiveTripRecord => {
    const now = new Date();
    const twentyMinsAgo = new Date(now.getTime() - 20 * 60000);

    return {
      id: 'a0000000-0000-0000-0000-000000000001',
      code: 'TRP-20261025-001',
      orderId: 'b0000000-0000-0000-0000-000000000001',
      driverId: 'd0000000-0000-0000-0000-000000000001',
      status: 'ONGOING',
      scheduledAt: twentyMinsAgo,
      pickupLatitude: mockPrismaDecimal(9.9312),
      pickupLongitude: mockPrismaDecimal(76.2673),
      destinationLatitude: mockPrismaDecimal(10.0159),
      destinationLongitude: mockPrismaDecimal(76.3419),
      pickupAddress: 'Willingdon Island Wharf, Kochi, Kerala',
      dropAddress: 'Kinfra Hi-Tech Park, Kalamassery, Kochi',
      routeShortLabel: 'Kochi Port -> Kalamassery',
      company: 'Apex Logistics Kerala',
      vehicleNeeded: 'Tata Ace Gold',
      distanceKm: mockPrismaDecimal(22.5),
      etaMinutes: 45,
      contactName: 'Ramesh Menon',
      contactPhone: '+919847123456',
      contactCompanyLabel: 'Operations Desk',
      notes: 'Handle fragile electronic components with care',
      concernPending: false,
      concernReason: null,
      concernDescription: null,
      concernRaisedAt: null,
      startSelfiePath: 'selfies/start/verified-123.jpg',
      dropOtp: '4892',
      startLatitude: mockPrismaDecimal(9.9400),
      startLongitude: mockPrismaDecimal(76.2750),
      startedAt: twentyMinsAgo,
      completedAt: null,
      createdAt: new Date(now.getTime() - 3600000),
      updatedAt: now,
      driver: {
        id: 'd0000000-0000-0000-0000-000000000001',
        driverCode: 'DRV-7701',
        fullName: 'Manoj Varma',
        phone: '+919876543210',
        vehicleTypes: ['PICKUP'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
        status: 'ACTIVE',
      },
      order: {
        id: 'b0000000-0000-0000-0000-000000000001',
        code: 'ORD-20261025-7821',
        status: 'ACCEPTED',
        companyId: 'c0000000-0000-0000-0000-000000000001',
        company: {
          id: 'c0000000-0000-0000-0000-000000000001',
          companyName: 'Apex Logistics Kerala',
          contactPerson: 'Suresh Kumar',
          contactPhone: '+919447123456',
        },
        vehicle: {
          id: 'v0000000-0000-0000-0000-000000000001',
          makeAndModel: 'Tata Ace Gold',
          registrationNumber: 'KL-07-CD-4512',
          vehicleType: 'CAR',
          fuelType: 'DIESEL',
          transmission: 'MANUAL',
        },
      },
      concerns: [],
      ...overrides,
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminTelemetryRepository();
    service = new AdminTelemetryService(repository);
  });

  describe('getLiveTrips - Retrieval & Dynamic Telemetry', () => {
    it('returns live ongoing trips with dynamic ETAs, summary metrics, and pagination', async () => {
      const record = createMockRecord();
      repository.addTrip(record);

      const result = await service.getLiveTrips({});

      expect(result.summary.totalOngoing).toBe(1);
      expect(result.summary.totalAssigned).toBe(0);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(50);
      expect(result.trips).toHaveLength(1);

      const trip = result.trips[0];
      expect(trip.id).toBe(record.id);
      expect(trip.code).toBe('TRP-20261025-001');
      expect(trip.status).toBe('ONGOING');
      expect(trip.orderCode).toBe('ORD-20261025-7821');
      expect(trip.company.name).toBe('Apex Logistics Kerala');
      expect(trip.driver.fullName).toBe('Manoj Varma');
      expect(trip.driver.driverCode).toBe('DRV-7701');
      expect(trip.vehicle.registrationNumber).toBe('KL-07-CD-4512');
      expect(trip.startSelfieVerified).toBe(true);
      expect(trip.closeSelfieVerified).toBe(false);
      expect(trip.dropOtp).toBe('4892');

      // Verify dynamic timing calculations
      expect(trip.timing.elapsedMinutes).toBeGreaterThanOrEqual(19);
      expect(trip.timing.elapsedMinutes).toBeLessThanOrEqual(21);
      expect(trip.timing.etaMinutes).toBe(45);
      expect(trip.timing.isDelayed).toBe(false);

      // Verify telemetry remaining estimates
      expect(trip.telemetry.etaMinutesRemaining).toBeLessThan(45);
      expect(trip.telemetry.etaMinutesRemaining).toBeGreaterThan(0);
      expect(trip.telemetry.distanceRemainingKm).toBeLessThan(22.5);
      expect(trip.telemetry.distanceRemainingKm).toBeGreaterThan(0);
      expect(trip.telemetry.currentLatitude).toBe(9.94);
      expect(trip.telemetry.currentLongitude).toBe(76.275);
    });

    it('correctly flags delayed ongoing trips when elapsed time exceeds estimated ETA', async () => {
      const ninetyMinsAgo = new Date(Date.now() - 90 * 60000);
      const delayedRecord = createMockRecord({
        id: 'a0000000-0000-0000-0000-000000000002',
        etaMinutes: 30, // Scheduled for 30 mins, but already 90 mins elapsed
        startedAt: ninetyMinsAgo,
        scheduledAt: ninetyMinsAgo,
      });
      repository.addTrip(delayedRecord);

      const result = await service.getLiveTrips({});
      expect(result.trips).toHaveLength(1);
      const trip = result.trips[0];

      expect(trip.timing.isDelayed).toBe(true);
      expect(trip.telemetry.etaMinutesRemaining).toBe(0);
      expect(trip.telemetry.distanceRemainingKm).toBe(0);
      expect(result.summary.totalDelayed).toBe(1);
    });

    it('defensively converts Decimal types from strings, plain numbers, and toNumber() objects', async () => {
      const recordWithStringDecimals = createMockRecord({
        id: 'a0000000-0000-0000-0000-000000000003',
        pickupLatitude: '10.123456' as any,
        pickupLongitude: 76.54321,
        destinationLatitude: mockPrismaDecimal(10.987654),
        destinationLongitude: '77.112233' as any,
        distanceKm: '50.75' as any,
        startLatitude: null,
        startLongitude: null,
      });
      repository.addTrip(recordWithStringDecimals);

      const result = await service.getLiveTrips({});
      const trip = result.trips[0];

      expect(typeof trip.route.pickupCoordinates.latitude).toBe('number');
      expect(trip.route.pickupCoordinates.latitude).toBe(10.123456);
      expect(typeof trip.route.pickupCoordinates.longitude).toBe('number');
      expect(trip.route.pickupCoordinates.longitude).toBe(76.54321);
      expect(typeof trip.route.destinationCoordinates.latitude).toBe('number');
      expect(trip.route.destinationCoordinates.latitude).toBe(10.987654);
      expect(typeof trip.route.destinationCoordinates.longitude).toBe('number');
      expect(trip.route.destinationCoordinates.longitude).toBe(77.112233);
      expect(typeof trip.route.distanceKm).toBe('number');
      expect(trip.route.distanceKm).toBe(50.75);
    });

    it('enforces zero credential leakage: driver and company objects contain no secrets or password hashes', async () => {
      const record = createMockRecord();
      // Even if raw DB record had rogue credentials attached
      (record.driver as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$secret';
      (record.order?.company as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$companysecret';
      repository.addTrip(record);

      const result = await service.getLiveTrips({});
      const trip = result.trips[0];

      expect((trip.driver as any).passwordHash).toBeUndefined();
      expect((trip.company as any).passwordHash).toBeUndefined();
      expect((trip as any).passwordHash).toBeUndefined();
    });
  });

  describe('getLiveTrips - Filtering & Status Toggles', () => {
    beforeEach(() => {
      const ongoingTrip = createMockRecord({
        id: '11111111-1111-1111-1111-111111111111',
        code: 'TRP-ONGOING-01',
        status: 'ONGOING',
      });
      const assignedTrip = createMockRecord({
        id: '22222222-2222-2222-2222-222222222222',
        code: 'TRP-ASSIGNED-02',
        status: 'ASSIGNED',
        startedAt: null,
      });
      const concernTrip = createMockRecord({
        id: '33333333-3333-3333-3333-333333333333',
        code: 'TRP-CONCERN-03',
        status: 'ONGOING',
        concernPending: true,
        concernReason: 'FLAT_TIRE',
        concernDescription: 'Punctured rear tire on bypass road',
      });

      repository.seedTrips([ongoingTrip, assignedTrip, concernTrip]);
    });

    it('filters strictly by ONGOING trips by default', async () => {
      const result = await service.getLiveTrips({ status: 'ONGOING' });
      expect(result.trips).toHaveLength(2);
      expect(result.trips.every((t) => t.status === 'ONGOING')).toBe(true);
      expect(result.summary.totalOngoing).toBe(2);
      expect(result.summary.totalAssigned).toBe(1);
    });

    it('filters strictly by ASSIGNED trips when status=ASSIGNED is provided', async () => {
      const result = await service.getLiveTrips({ status: 'ASSIGNED' });
      expect(result.trips).toHaveLength(1);
      expect(result.trips[0].code).toBe('TRP-ASSIGNED-02');
      expect(result.trips[0].status).toBe('ASSIGNED');
    });

    it('returns both ONGOING and ASSIGNED trips when status=ALL_ACTIVE is requested', async () => {
      const result = await service.getLiveTrips({ status: 'ALL_ACTIVE' });
      expect(result.trips).toHaveLength(3);
      expect(result.summary.totalOngoing).toBe(2);
      expect(result.summary.totalAssigned).toBe(1);
    });

    it('preserves historical concern details for trip inspection', async () => {
      const result = await service.getLiveTrips({ search: 'TRP-CONCERN-03' });
      expect(result.trips).toHaveLength(1);
      expect(result.trips[0].code).toBe('TRP-CONCERN-03');
      expect(result.trips[0].concern.isPending).toBe(true);
      expect(result.trips[0].concern.reason).toBe('FLAT_TIRE');
    });

    it('filters by search term matching code, addresses, driver name, and vehicle number', async () => {
      const searchByCode = await service.getLiveTrips({ search: 'TRP-ASSIGNED-02', status: 'ALL_ACTIVE' });
      expect(searchByCode.trips).toHaveLength(1);
      expect(searchByCode.trips[0].id).toBe('22222222-2222-2222-2222-222222222222');

      const searchByDriver = await service.getLiveTrips({ search: 'Manoj Varma' });
      expect(searchByDriver.trips.length).toBeGreaterThan(0);
    });

    it('filters by companyId scoping correctly', async () => {
      const result = await service.getLiveTrips({
        companyId: 'c0000000-0000-0000-0000-000000000001',
      });
      expect(result.trips.length).toBeGreaterThan(0);

      const emptyResult = await service.getLiveTrips({
        companyId: 'c9999999-9999-9999-9999-999999999999',
      });
      expect(emptyResult.trips).toHaveLength(0);
    });
  });

  describe('getLiveTripById - Single Trip Inspection', () => {
    it('successfully retrieves single active trip by ID', async () => {
      const record = createMockRecord({ id: 'a0000000-0000-0000-0000-000000000099' });
      repository.addTrip(record);

      const trip = await service.getLiveTripById('a0000000-0000-0000-0000-000000000099');
      expect(trip.id).toBe('a0000000-0000-0000-0000-000000000099');
      expect(trip.code).toBe(record.code);
    });

    it('throws NotFoundError when querying non-existent trip ID', async () => {
      await expect(
        service.getLiveTripById('a0000000-0000-0000-0000-000000000404')
      ).rejects.toThrow(NotFoundError);
    });

    it('resolves presigned proof URLs for authorized trip viewers and includes closure, payoutSnapshot, and review', async () => {
      const storage: PrivateObjectStorage = {
        createUploadUrl: vi.fn(),
        getObjectMetadata: vi.fn(),
        createDownloadUrl: vi.fn(async (key: string) => ({
          viewUrl: `https://signed.example.com/${key}`,
          expiresAt: '2026-11-29T02:00:00.000Z',
        })),
      };
      const serviceWithStorage = new AdminTelemetryService(repository, storage);
      const tripId = 'a0000000-0000-0000-0000-000000000199';
      const checklistPhotoPath = `trip-evidence/d0000000-0000-0000-0000-000000000001/${tripId}/6c2ef788-483f-41be-be0c-17f511735acf`;
      const foreignPhotoPath = 'trip-evidence/another-driver/another-trip/photo';
      const record = createMockRecord({
        id: tripId,
        pickupRegionId: 'reg-kochi',
        category: 'OTHER_WORKS',
        customChecklistItems: [
          { id: 'job-card', label: 'Job card', completed: true, photoPath: checklistPhotoPath },
          { id: 'keys', label: 'Keys checked', completed: true },
          { id: 'foreign', label: 'Foreign photo', completed: true, photoPath: foreignPhotoPath },
        ],
        startSelfiePath: 'trip-start-selfies/drv/1/start.jpg',
        closeSelfiePath: 'trip-end-selfies/drv/1/close.jpg',
        startOdometerReading: mockPrismaDecimal(12400),
        startOdometerPhotoPath: 'trip-evidence/drv/1/odo-start.jpg',
        endOdometerReading: mockPrismaDecimal(12455),
        endOdometerPhotoPath: 'trip-evidence/drv/1/odo-end.jpg',
        vehiclePhotos: {
          front: 'trip-evidence/drv/1/front.jpg',
          back: 'trip-evidence/drv/1/back.jpg',
          left: 'trip-evidence/drv/1/left.jpg',
          right: 'trip-evidence/drv/1/right.jpg',
        },
        closeVehiclePhotos: {
          front: 'trip-evidence/drv/1/close-front.jpg',
          back: 'trip-evidence/drv/1/close-back.jpg',
          left: 'trip-evidence/drv/1/close-left.jpg',
          right: 'trip-evidence/drv/1/close-right.jpg',
        },
        backdatedEvidencePhotos: ['https://cdn.example.com/manual-sheet.jpg'],
        handoverChecklist: { keyHandoverConfirmed: true, notes: 'Keys verified' },
        closure: {
          outcome: 'COMPLETED',
          closedBy: 'DRIVER',
          closureNote: 'Delivered at gate 2',
          closureNotedAt: new Date('2026-11-29T01:00:00.000Z'),
        },
        payoutSnapshot: {
          driverType: 'SALARIED',
          distanceKm: mockPrismaDecimal(55),
          baseRate: mockPrismaDecimal(450),
          applicablePercent: mockPrismaDecimal(25),
          isAfterEightPm: false,
          calculatedAmount: mockPrismaDecimal(112.5),
          outsourcedAmount: null,
          isHeldForReview: false,
          holdReason: null,
          releasedAt: null,
        },
        review: {
          rating: 5,
          comment: 'Punctual delivery',
          createdAt: new Date('2026-11-29T01:05:00.000Z'),
        },
        expenses: [
          {
            id: 'exp-1',
            type: 'TOLL',
            amount: mockPrismaDecimal(120),
            description: 'NH66 Toll',
            status: 'APPROVED',
            approvedAmount: mockPrismaDecimal(120),
            rejectionReason: null,
            receiptPath: 'trip-expenses/drv/1/toll.jpg',
            createdAt: new Date('2026-11-29T00:30:00.000Z'),
            reviewedAt: new Date('2026-11-29T01:00:00.000Z'),
          },
        ],
      });
      repository.addTrip(record);

      await expect(serviceWithStorage.getLiveTripById(tripId, 'OPERATIONS_EXECUTIVE', ['reg-blr']))
        .rejects.toThrow('You do not have access to this trip\'s region.');
      expect(storage.createDownloadUrl).not.toHaveBeenCalled();

      const unscopedTrip = await serviceWithStorage.getLiveTripById(tripId, 'ADMIN');
      expect(unscopedTrip.evidence?.customChecklistItems?.[0]?.photo).toBeUndefined();
      expect(storage.createDownloadUrl).not.toHaveBeenCalledWith(checklistPhotoPath);

      const trip = await serviceWithStorage.getLiveTripById(tripId, 'ADMIN', ['reg-kochi']);

      expect(trip.evidence?.startSelfie?.viewUrl).toBe('https://signed.example.com/trip-start-selfies/drv/1/start.jpg');
      expect(trip.evidence?.closeSelfie?.viewUrl).toBe('https://signed.example.com/trip-end-selfies/drv/1/close.jpg');
      expect(trip.evidence?.startOdometerPhoto?.viewUrl).toBe('https://signed.example.com/trip-evidence/drv/1/odo-start.jpg');
      expect(trip.evidence?.endOdometerPhoto?.viewUrl).toBe('https://signed.example.com/trip-evidence/drv/1/odo-end.jpg');
      expect((trip.evidence?.startVehiclePhotos as any)?.front?.viewUrl).toBe('https://signed.example.com/trip-evidence/drv/1/front.jpg');
      expect((trip.evidence?.closeVehiclePhotos as any)?.right?.viewUrl).toBe('https://signed.example.com/trip-evidence/drv/1/close-right.jpg');
      expect(trip.evidence?.backdatedEvidencePhotos[0]?.viewUrl).toBe('https://cdn.example.com/manual-sheet.jpg');
      expect(trip.evidence?.customChecklistItems).toMatchObject([
        { id: 'job-card', photo: { key: checklistPhotoPath, viewUrl: `https://signed.example.com/${checklistPhotoPath}` } },
        { id: 'keys', completed: true, photo: undefined },
        { id: 'foreign', photo: undefined },
      ]);
      expect(storage.createDownloadUrl).not.toHaveBeenCalledWith(foreignPhotoPath);
      expect(trip.closure?.outcome).toBe('COMPLETED');
      expect(trip.payoutSnapshot?.calculatedAmount).toBe(112.5);
      expect(trip.review?.rating).toBe(5);
      expect(trip.expenses?.[0]?.receiptViewUrl).toBe('https://signed.example.com/trip-expenses/drv/1/toll.jpg');

      // OPERATIONS_EXECUTIVE sees evidence & closure but financial payoutSnapshot/expenses are masked
      const opsTrip = await serviceWithStorage.getLiveTripById(tripId, 'OPERATIONS_EXECUTIVE', ['reg-kochi']);
      expect(opsTrip.evidence?.startSelfie?.viewUrl).toBe('https://signed.example.com/trip-start-selfies/drv/1/start.jpg');
      expect(opsTrip.evidence?.customChecklistItems?.[0]?.photo?.viewUrl).toBe(`https://signed.example.com/${checklistPhotoPath}`);
      expect(opsTrip.commercial).toBeNull();
      expect(opsTrip.payoutSnapshot).toBeNull();
      expect(opsTrip.expenses).toEqual([]);
    });

    it('enforces regionIds on getLiveTripById when provided', async () => {
      const record = createMockRecord({
        id: 'a0000000-0000-0000-0000-000000000210',
        pickupRegionId: 'reg-blr',
      });
      repository.addTrip(record);

      await expect(
        service.getLiveTripById('a0000000-0000-0000-0000-000000000210', 'ACCOUNTS', ['reg-ncr'])
      ).rejects.toThrow();

      const allowed = await service.getLiveTripById('a0000000-0000-0000-0000-000000000210', 'ACCOUNTS', ['reg-blr']);
      expect(allowed.id).toBe('a0000000-0000-0000-0000-000000000210');
    });

    it('projects top-level B2C and category OTP fields for ADMIN/SUPER_ADMIN/OPERATIONS_EXECUTIVE and masks OTPs for ACCOUNTS', async () => {
      const b2cTripId = 'a0000000-0000-0000-0000-000000000220';
      const returnTripId = 'a0000000-0000-0000-0000-000000000221';

      repository.addTrip(
        createMockRecord({
          id: b2cTripId,
          entityType: 'B2C',
          b2cType: 'ROUND_TRIP',
          dropOtp: '654321',
          b2cLinkOtp: '654321',
          b2cDetail: {
            customerName: 'Anjali Menon',
            customerPhone: '+919847001122',
            customerEmail: 'anjali@example.com',
            extraContactPhone: null,
            trackingToken: 'tok-b2c-99',
          },
        }),
      );

      repository.addTrip(
        createMockRecord({
          id: returnTripId,
          entityType: 'B2B',
          category: 'RETURN',
          dropOtp: '112233',
          yardReceiverOtp: '998877',
          contactName: 'Yard Supervisor',
          contactPhone: '+919847000333',
          contactEmail: 'yard@acmefleet.com',
          additionalPhones: ['+919847000334'],
        }),
      );

      const adminB2c = await service.getLiveTripById(b2cTripId, 'ADMIN');
      expect(adminB2c.entityType).toBe('B2C');
      expect(adminB2c.b2cType).toBe('ROUND_TRIP');
      expect(adminB2c.b2cDetail?.customerName).toBe('Anjali Menon');
      expect(adminB2c.b2cLinkOtp).toBe('654321');
      expect(adminB2c.categoryView?.b2cDetails?.b2cLinkOtp).toBe('654321');

      const opsReturn = await service.getLiveTripById(returnTripId, 'OPERATIONS_EXECUTIVE');
      expect(opsReturn.category).toBe('RETURN');
      expect(opsReturn.yardReceiverOtp).toBe('998877');
      expect(opsReturn.categoryView?.returnDetails?.yardReceiverOtp).toBe('998877');
      expect(opsReturn.contact).toEqual({
        name: 'Yard Supervisor',
        phone: '+919847000333',
        email: 'yard@acmefleet.com',
        additionalPhones: ['+919847000334'],
      });

      const accountsB2c = await service.getLiveTripById(b2cTripId, 'ACCOUNTS');
      expect(accountsB2c.dropOtp).toBeNull();
      expect(accountsB2c.b2cLinkOtp).toBeNull();
      expect(accountsB2c.categoryView?.b2cDetails?.b2cLinkOtp).toBeNull();

      const accountsReturn = await service.getLiveTripById(returnTripId, 'ACCOUNTS');
      expect(accountsReturn.dropOtp).toBeNull();
      expect(accountsReturn.yardReceiverOtp).toBeNull();
      expect(accountsReturn.categoryView?.returnDetails?.yardReceiverOtp).toBeNull();
    });
  });
});
