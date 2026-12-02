import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import { IB2CTripsRepository } from '@modules/b2c-trips/repositories/b2c-trips.repository';
import { createB2CTripSchema } from '@modules/b2c-trips/validations/b2c-trips.validation';
import { B2CTripsService } from '@modules/b2c-trips/services/b2c-trips.service';

describe('B2CTripsService Unit Tests', () => {
  let repository: IB2CTripsRepository;
  let service: B2CTripsService;

  beforeEach(() => {
    repository = {
      createPackage: vi.fn(),
      updatePackage: vi.fn(),
      findPackageById: vi.fn(),
      listPackages: vi.fn(),
      createB2CTripWithDetails: vi.fn(),
      findTripById: vi.fn(),
      findTripByTrackingToken: vi.fn(),
      updateCustomerFeedback: vi.fn(),
      markTripInvoiced: vi.fn(async (_id, date) => date),
      listB2CTrips: vi.fn(),
    };
    service = new B2CTripsService(repository);
  });

  describe('Package Management', () => {
    it('creates a new B2C pricing package', async () => {
      const mockPkg: any = {
        id: 'pkg-1',
        name: 'Standard City Express',
        description: 'Up to 15km delivery',
        fixedPrice: 350.0,
        includedKm: 15.0,
        extraKmRate: 20.0,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (repository.createPackage as any).mockResolvedValue(mockPkg);

      const result = await service.createPackage({
        name: 'Standard City Express',
        description: 'Up to 15km delivery',
        fixedPrice: 350,
        includedKm: 15,
        extraKmRate: 20,
      });

      expect(result.name).toBe('Standard City Express');
      expect(result.fixedPrice).toBe(350.0);
      expect(result.includedKm).toBe(15.0);
    });

    it('updates an existing package', async () => {
      (repository.findPackageById as any).mockResolvedValue({ id: 'pkg-1' });
      (repository.updatePackage as any).mockResolvedValue({
        id: 'pkg-1',
        name: 'Updated Name',
        fixedPrice: 400.0,
        includedKm: 20.0,
        extraKmRate: 25.0,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.updatePackage('pkg-1', {
        name: 'Updated Name',
        fixedPrice: 400,
      });

      expect(result.name).toBe('Updated Name');
      expect(result.fixedPrice).toBe(400.0);
    });
  });

  describe('createB2CTrip', () => {
    it('successfully books a B2C trip with tracking token and drop OTP', async () => {
      const mockPackage: any = {
        id: 'pkg-uuid-1',
        name: 'Economy',
        fixedPrice: 300,
        includedKm: 10,
        extraKmRate: 20,
        isActive: true,
      };
      (repository.findPackageById as any).mockResolvedValue(mockPackage);

      (repository.createB2CTripWithDetails as any).mockResolvedValue({
        trip: {
          id: 'trip-1',
          code: 'B2C-123456-789',
          scheduledAt: new Date('2026-11-25T10:00:00Z'),
          status: 'ASSIGNED',
          createdAt: new Date(),
        },
        b2cDetail: {
          customerName: 'Aarav Patel',
          customerPhone: '+919876543210',
          trackingToken: 'mock-token-abc',
        },
        package: mockPackage,
        driver: {
          id: 'driver-1',
          driverCode: 'DRV-101',
          user: { fullName: 'Rajesh Kumar', phone: '+919999988888' },
        },
        route: { pickupAddress: 'MG Road, Kochi', dropAddress: 'Kakkanad, Kochi' },
        contact: { dropOtp: '4589' },
      });

      const result = await service.createB2CTrip({
        customerName: 'Aarav Patel',
        customerPhone: '+919876543210',
        packageId: 'pkg-uuid-1',
        pickupAddress: 'MG Road, Kochi',
        dropAddress: 'Kakkanad, Kochi',
        driverId: 'driver-1',
        scheduledAt: '2026-11-25T10:00:00Z',
      });

      expect(result.customerName).toBe('Aarav Patel');
      expect(result.driver.fullName).toBe('Rajesh Kumar');
      expect(result.trackingUrl).toContain('https://track.hired.com/t/');
      expect(result.dropOtp).toHaveLength(6);
    });

    it('forwards explicit map coordinates and computes transit estimate on createB2CTrip', async () => {
      (repository.createB2CTripWithDetails as any).mockResolvedValue({
        trip: {
          id: 'trip-2',
          code: 'B2C-654321-101',
          scheduledAt: new Date('2026-11-25T10:00:00Z'),
          status: 'ASSIGNED',
          createdAt: new Date(),
        },
        b2cDetail: {
          customerName: 'Aarav Patel',
          customerPhone: '+919876543210',
          trackingToken: 'mock-token-coords',
        },
        package: null,
        driver: {
          id: 'driver-1',
          driverCode: 'DRV-101',
          user: { fullName: 'Rajesh Kumar', phone: '+919999988888' },
        },
        route: { pickupAddress: 'Edappally Toll, Kochi', dropAddress: 'Cochin International Airport' },
        execution: { dropOtp: '123456' },
      });

      const parsed = createB2CTripSchema.parse({
        tripType: 'ONE_WAY',
        customerName: 'Aarav Patel',
        customerPhone: '+919876543210',
        pickupAddress: 'Edappally Toll, Kochi',
        pickupLatitude: 10.0261,
        pickupLongitude: 76.3125,
        dropAddress: 'Cochin International Airport',
        dropLatitude: 10.152,
        dropLongitude: 76.4019,
        driverId: '11111111-1111-4111-8111-111111111111',
        scheduledAt: '2026-11-25T10:00:00Z',
      });

      await service.createB2CTrip(parsed);

      expect(repository.createB2CTripWithDetails).toHaveBeenCalledWith(
        expect.objectContaining({
          pickupLatitude: 10.0261,
          pickupLongitude: 76.3125,
          destinationLatitude: 10.152,
          destinationLongitude: 76.4019,
          distanceKm: expect.any(Number),
          etaMinutes: expect.any(Number),
        }),
      );
      const callArg = (repository.createB2CTripWithDetails as any).mock.calls[0][0];
      expect(callArg.distanceKm).toBeGreaterThan(15);
      expect(callArg.etaMinutes).toBeGreaterThan(30);
    });
  });

  describe('getPublicTracking and Feedback', () => {
    it('returns sanitized public tracking view for valid tracking token', async () => {
      (repository.findTripByTrackingToken as any).mockResolvedValue({
        customerName: 'Aarav Patel',
        customerRating: null,
        customerFeedback: null,
        package: { name: 'Standard Delivery', includedKm: 15 },
        trip: {
          code: 'B2C-123456',
          status: 'ONGOING',
          scheduledAt: new Date(),
          route: { pickupAddress: 'Point A', dropAddress: 'Point B' },
          driver: {
            user: { fullName: 'Rajesh Kumar', phone: '+919999988888' },
          },
        },
      });

      const result = await service.getPublicTracking('valid-token');
      expect(result.customerName).toBe('Aarav Patel');
      expect(result.status).toBe('ONGOING');
      expect(result.driver?.phone).toBe('*********8888');
    });

    it('submits rating and review', async () => {
      (repository.findTripByTrackingToken as any).mockResolvedValue({
        id: 'detail-1',
      });

      const result = await service.submitCustomerFeedback('valid-token', {
        rating: 5,
        feedback: 'Excellent and safe driving!',
      });

      expect(repository.updateCustomerFeedback).toHaveBeenCalledWith(
        'valid-token',
        5,
        'Excellent and safe driving!'
      );
      expect(result.success).toBe(true);
    });
  });

  describe('generateB2CInvoice', () => {
    it('calculates invoice with base price, extra KM rate, and 18% GST', async () => {
      (repository.findTripById as any).mockResolvedValue({
        id: 'trip-1',
        code: 'B2C-1001',
        status: 'CLOSED',
        b2cDetail: {
          customerName: 'Aarav Patel',
          customerPhone: '+919876543210',
          package: {
            name: 'Express 10km',
            fixedPrice: 300.0,
            includedKm: 10.0,
            extraKmRate: 20.0,
          },
        },
        odometerVerification: {
          odometerDistanceKm: 15.0, // 5 extra km
        },
      });

      const invoice = await service.generateB2CInvoice('trip-1');

      expect(invoice.basePrice).toBe(300.0);
      expect(invoice.includedKm).toBe(10.0);
      expect(invoice.actualKm).toBe(15.0);
      expect(invoice.extraKm).toBe(5.0);
      expect(invoice.extraKmAmount).toBe(100.0); // 5 * 20
      expect(invoice.totalAmount).toBe(400.0); // 300 + 100
      expect(invoice.taxAmount).toBe(72.0); // 400 * 0.18
      expect(invoice.netPayable).toBe(472.0); // 400 + 72
      expect(repository.markTripInvoiced).toHaveBeenCalledWith('trip-1', invoice);
      vi.mocked(repository.findTripById).mockResolvedValue({
        status: 'CLOSED',
        b2cDetail: { invoicedAt: invoice.invoicedAt, invoiceSnapshot: invoice, package: { fixedPrice: 500 } },
      });
      await expect(service.generateB2CInvoice('trip-1')).resolves.toEqual(invoice);
      expect(repository.markTripInvoiced).toHaveBeenCalledTimes(1);
    });

    it.each([
      { status: 'ONGOING' },
      { status: 'CLOSED', isBackdated: true, backdatedApprovedById: null },
    ])('rejects ineligible trips (%j) before writing an invoice', async (trip) => {
      vi.mocked(repository.findTripById).mockResolvedValue({ ...trip, b2cDetail: {} });
      await expect(service.generateB2CInvoice('trip-1')).rejects.toThrow(BadRequestError);
      expect(repository.markTripInvoiced).not.toHaveBeenCalled();
    });

    it('rejects invoicing outside the assigned pickup region', async () => {
      vi.mocked(repository.findTripById).mockResolvedValue({
        status: 'CLOSED', pickupRegionId: 'another-region', b2cDetail: {},
      });
      await expect(service.generateB2CInvoice('trip-1', ['my-region'])).rejects.toThrow(ForbiddenError);
      expect(repository.markTripInvoiced).not.toHaveBeenCalled();
    });

    it('keeps the original issue timestamp when opening an existing invoice', async () => {
      const invoicedAt = new Date('2026-11-01T08:00:00Z');
      vi.mocked(repository.findTripById).mockResolvedValue({
        status: 'CLOSED', b2cDetail: { invoicedAt },
      });
      await expect(service.generateB2CInvoice('trip-1')).resolves.toMatchObject({ invoicedAt });
      expect(repository.markTripInvoiced).not.toHaveBeenCalled();
    });

    it('throws BadRequestError if trip is not a B2C trip', async () => {
      (repository.findTripById as any).mockResolvedValue({
        id: 'trip-1',
        code: 'B2B-1001',
        b2cDetail: null,
      });

      await expect(service.generateB2CInvoice('trip-1')).rejects.toThrow(BadRequestError);
    });
  });

  describe('B2C package maker-checker', () => {
    it('routes ACCOUNTS package creation through approvalsService and returns pendingApproval', async () => {
      const approvalsService = {
        createApprovalRequest: vi.fn().mockResolvedValue({ id: 'approval-b2c-1' }),
      } as any;
      const serviceWithApprovals = new B2CTripsService(repository, undefined, approvalsService);

      const result = await serviceWithApprovals.createPackage(
        { name: 'City 20km', fixedPrice: 600, includedKm: 20, extraKmRate: 25 },
        { sub: 'accounts-1', role: 'ACCOUNTS' }
      );

      expect(approvalsService.createApprovalRequest).toHaveBeenCalledWith('accounts-1', {
        requestType: 'GENERAL',
        targetType: 'B2C_PACKAGE',
        targetId: 'NEW',
        payloadJson: expect.objectContaining({ action: 'CREATE', name: 'City 20km', fixedPrice: 600 }),
      });
      expect(repository.createPackage).not.toHaveBeenCalled();
      expect(result).toEqual({
        pendingApproval: true,
        approvalRequestId: 'approval-b2c-1',
        message: 'B2C package creation submitted for Admin/Super Admin approval.',
      });
    });

    it('creates package directly when actor is ADMIN', async () => {
      const approvalsService = {
        createApprovalRequest: vi.fn(),
      } as any;
      (repository.createPackage as any).mockResolvedValue({
        id: 'pkg-1',
        name: 'City 20km',
        description: null,
        fixedPrice: 600,
        includedKm: 20,
        extraKmRate: 25,
        includedWaitingMinutes: null,
        excessWaitingRatePerMin: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const serviceWithApprovals = new B2CTripsService(repository, undefined, approvalsService);

      const result = await serviceWithApprovals.createPackage(
        { name: 'City 20km', fixedPrice: 600, includedKm: 20, extraKmRate: 25 },
        { sub: 'admin-1', role: 'ADMIN' }
      );

      expect(approvalsService.createApprovalRequest).not.toHaveBeenCalled();
      expect(repository.createPackage).toHaveBeenCalled();
      expect((result as any).id).toBe('pkg-1');
    });
  });

  describe('listB2CTrips region scoping', () => {
    it('forwards regionIds to repository.listB2CTrips when provided', async () => {
      (repository.listB2CTrips as any).mockResolvedValue({ items: [], total: 0 });
      const result = await service.listB2CTrips(1, 20, ['reg-blr']);

      expect(repository.listB2CTrips).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        regionIds: ['reg-blr'],
      });
      expect(result.total).toBe(0);
    });
  });
});
