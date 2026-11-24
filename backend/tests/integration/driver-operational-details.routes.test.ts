/**
 * ==============================================================================
 * Integration Tests: Driver Operational Details & Location Routes
 * File: tests/integration/driver-operational-details.routes.test.ts
 *
 * Validates:
 * 1. Onboarding endpoints:
 *    - Independent location save before vehicle details (resolving 400 Bad Request error)
 *    - Combined PUT /api/v1/driver-onboarding/profile/operational-details
 *    - Partial PATCH /api/v1/driver-onboarding/profile/operational-details
 *    - GET /api/v1/driver-onboarding/profile/operational-details
 * 2. Profile endpoints:
 *    - GET /api/v1/driver/me/operational-details
 *    - PUT /api/v1/driver/me/operational-details
 *    - PATCH /api/v1/driver/me/operational-details
 *    - PUT & PATCH /api/v1/driver/me/location
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';
import { createDriverOnboardingRouter } from '../../src/modules/driver-onboarding/routes/driver-onboarding.routes.js';
import { DriverOnboardingController } from '../../src/modules/driver-onboarding/controllers/driver-onboarding.controller.js';
import { DriverOnboardingService } from '../../src/modules/driver-onboarding/services/driver-onboarding.service.js';
import { IDriverOnboardingRepository } from '../../src/modules/driver-onboarding/repositories/driver-onboarding.repository.js';
import { onboardingTokenService } from '../../src/modules/driver-onboarding/services/onboarding-token.service.js';
import { createDriverDetailsRouter } from '../../src/modules/driver-details/routes/driver-details.routes.js';
import { DriverDetailsController } from '../../src/modules/driver-details/controllers/driver-details.controller.js';
import { DriverDetailsService } from '../../src/modules/driver-details/services/driver-details.service.js';
import { IDriverDetailsRepository } from '../../src/modules/driver-details/repositories/driver-details.repository.js';
import { driverTokenService } from '../../src/modules/driver-auth/services/driver-token.service.js';

describe('Driver Operational Details & Location Routes Integration Tests', () => {
  const driverId = '11111111-2222-3333-4444-555555555555';
  const kochiRegionId = 'aaaaaaaa-1111-4111-8111-111111111111';
  const kozhikodeRegionId = 'bbbbbbbb-2222-4222-8222-222222222222';
  let onboardingToken: string;
  let driverAccessToken: string;

  let mockOnboardingRepo: IDriverOnboardingRepository;
  let onboardingService: DriverOnboardingService;
  let onboardingController: DriverOnboardingController;

  let mockDetailsRepo: IDriverDetailsRepository;
  let detailsService: DriverDetailsService;
  let detailsController: DriverDetailsController;

  let app: express.Express;

  beforeEach(async () => {
    onboardingToken = await onboardingTokenService.issue(driverId);
    driverAccessToken = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');

    const sampleDriver = {
      id: driverId,
      fullName: 'Test Driver',
      status: 'PENDING_ONBOARDING' as const,
      zone: 'Ernakulam',
      regionId: null as string | null,
      vehicleTypes: ['CAR'] as const,
      fuelTypes: ['FUEL'] as const,
      gearTypes: ['MANUAL'] as const,
      bankAccountHolderName: 'Test Driver',
      bankAccountNumber: '123456789012',
      bankIfscCode: 'TEST0123456',
    };

    mockOnboardingRepo = {
      findDriver: vi.fn().mockResolvedValue(sampleDriver),
      getOperationalDetails: vi.fn().mockResolvedValue({
        zone: 'Ernakulam',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      }),
      updateLocation: vi.fn().mockResolvedValue(sampleDriver),
      updateVehicle: vi.fn().mockResolvedValue(sampleDriver),
      updateOperationalDetails: vi.fn().mockResolvedValue(sampleDriver),
      patchOperationalDetails: vi.fn().mockResolvedValue(sampleDriver),
      updateBankAccount: vi.fn().mockResolvedValue(sampleDriver),
      findDocuments: vi.fn().mockResolvedValue([]),
      findDocument: vi.fn().mockResolvedValue(null),
      completeDocumentUpload: vi.fn(),
      submitDocumentsForReview: vi.fn(),
      activateDriver: vi.fn().mockResolvedValue(false),
    };

    const mockStorage: any = {
      createUploadUrl: vi.fn(),
      createDownloadUrl: vi.fn(),
      getObjectMetadata: vi.fn(),
    };

    const mockRegions: any = {
      findById: vi.fn().mockImplementation(async (id: string) => {
        if (id === kochiRegionId) {
          return { id: kochiRegionId, name: 'Kochi Central', code: 'KCH', isActive: true, createdAt: new Date(), updatedAt: new Date() };
        }
        if (id === kozhikodeRegionId) {
          return { id: kozhikodeRegionId, name: 'Kozhikode', code: 'KZD', isActive: true, createdAt: new Date(), updatedAt: new Date() };
        }
        return null;
      }),
      findByName: vi.fn(),
      findByCode: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };

    onboardingService = new DriverOnboardingService(mockOnboardingRepo, mockStorage, undefined, mockRegions);
    onboardingController = new DriverOnboardingController(onboardingService);

    mockDetailsRepo = {
      findById: vi.fn().mockResolvedValue({
        ...sampleDriver,
        driverCode: 'DRV-1001',
        email: 'test@example.com',
        emailVerified: false,
        phone: '+919999999999',
        status: 'ACTIVE',
        bankVerificationStatus: 'VERIFIED',
        bankRejectedFields: [],
        bankRejectionReason: null,
        bankFieldRejectionReasons: null,
        profileImageObjectKey: null,
        profileImageUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      findDocuments: vi.fn().mockResolvedValue([]),
      findDocument: vi.fn().mockResolvedValue(null),
      updateBankDetails: vi.fn(),
      updateOperationalDetails: vi.fn().mockResolvedValue({} as any),
      completeProfileImageUpload: vi.fn(),
      completePassbookUpload: vi.fn(),
      completeDocumentUpload: vi.fn(),
    };

    detailsService = new DriverDetailsService(
      mockDetailsRepo,
      mockStorage,
      {
        createUploadUrl: vi.fn(),
        getObjectMetadata: vi.fn(),
        getPublicUrl: vi.fn(),
      } as any,
      mockRegions,
    );

    detailsController = new DriverDetailsController(detailsService, {} as any, {} as any);

    app = express();
    app.use(express.json());

    const onboardingRouter = createDriverOnboardingRouter(onboardingController, detailsController);
    app.use('/api/v1/driver-onboarding', onboardingRouter);

    const detailsRouter = createDriverDetailsRouter(detailsController);
    app.use('/api/v1/driver', detailsRouter);

    app.use(errorHandlerMiddleware);
  });

  describe('Driver Onboarding Operational Endpoints', () => {
    it('successfully saves location even when vehicle details are not yet provided', async () => {
      // Mock findDriver with empty vehicleTypes (the condition that previously threw 400 Bad Request)
      (mockOnboardingRepo.findDriver as any).mockResolvedValue({
        id: driverId,
        fullName: 'Test Driver',
        status: 'PENDING_ONBOARDING',
        zone: null,
        regionId: null,
        regionIds: [],
        vehicleTypes: [],
        fuelTypes: [],
        gearTypes: [],
      });

      const response = await request(app)
        .put('/api/v1/driver-onboarding/profile/location')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Kochi Central',
          regionIds: [kochiRegionId],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Location details saved');
      expect(mockOnboardingRepo.updateLocation).toHaveBeenCalledWith(driverId, {
        zone: 'Kochi Central',
        regionId: kochiRegionId,
        regionIds: [kochiRegionId],
      });
    });

    it('rejects location save when no operating region is selected', async () => {
      const response = await request(app)
        .put('/api/v1/driver-onboarding/profile/location')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Kochi Central',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(mockOnboardingRepo.updateLocation).not.toHaveBeenCalled();
    });

    it('accepts and ignores the legacy pincode field', async () => {
      const response = await request(app)
        .put('/api/v1/driver-onboarding/profile/location')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Kochi Central',
          regionIds: [kochiRegionId],
          pincode: '682001',
        });

      expect(response.status).toBe(200);
      expect(mockOnboardingRepo.updateLocation).toHaveBeenCalledWith(driverId, {
        zone: 'Kochi Central',
        regionId: kochiRegionId,
        regionIds: [kochiRegionId],
      });
    });

    it('saves combined operational details in a single PUT request', async () => {
      const response = await request(app)
        .put('/api/v1/driver-onboarding/profile/operational-details')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Ernakulam',
          vehicleTypes: ['CAR', 'TRAVELLER'],
          fuelTypes: ['ELECTRIC'],
          gearTypes: ['AUTOMATIC'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Operational details saved');
      expect(mockOnboardingRepo.updateOperationalDetails).toHaveBeenCalledWith(driverId, {
        zone: 'Ernakulam',
        vehicleTypes: ['CAR', 'TRAVELLER'],
        fuelTypes: ['ELECTRIC'],
        gearTypes: ['AUTOMATIC'],
      });
    });

    it('patches operational details partially via PATCH /profile/operational-details', async () => {
      const response = await request(app)
        .patch('/api/v1/driver-onboarding/profile/operational-details')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Infopark Phase 2',
          gearTypes: ['AUTOMATIC'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Operational details updated');
      expect(mockOnboardingRepo.patchOperationalDetails).toHaveBeenCalledWith(driverId, {
        zone: 'Infopark Phase 2',
        gearTypes: ['AUTOMATIC'],
      });
    });

    it('retrieves operational details via GET /profile/operational-details', async () => {
      const response = await request(app)
        .get('/api/v1/driver-onboarding/profile/operational-details')
        .set('Authorization', `Bearer ${onboardingToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        zone: 'Ernakulam',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      });
    });

    it('rejects unknown fields strictly via Zod .strict() on operational-details', async () => {
      const response = await request(app)
        .put('/api/v1/driver-onboarding/profile/operational-details')
        .set('Authorization', `Bearer ${onboardingToken}`)
        .send({
          zone: 'Ernakulam',
          vehicleTypes: ['CAR'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
          unrecognizedField: 'malicious-data',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Driver Profile Operational Endpoints (/api/v1/driver/me/*)', () => {
    it('gets operational details for signed-in driver profile', async () => {
      const response = await request(app)
        .get('/api/v1/driver/me/operational-details')
        .set('Authorization', `Bearer ${driverAccessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        zone: 'Ernakulam',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      });
    });

    it('updates operational details via PUT /api/v1/driver/me/operational-details', async () => {
      const response = await request(app)
        .put('/api/v1/driver/me/operational-details')
        .set('Authorization', `Bearer ${driverAccessToken}`)
        .send({
          zone: 'Thrissur',
          vehicleTypes: ['CAR', 'VAN'],
          fuelTypes: ['ELECTRIC', 'FUEL'],
          gearTypes: ['MANUAL', 'AUTOMATIC'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Operational details updated');
      expect(mockDetailsRepo.updateOperationalDetails).toHaveBeenCalledWith(driverId, {
        zone: 'Thrissur',
        vehicleTypes: ['CAR', 'VAN'],
        fuelTypes: ['ELECTRIC', 'FUEL'],
        gearTypes: ['MANUAL', 'AUTOMATIC'],
      });
    });

    it('partially patches operational details via PATCH /api/v1/driver/me/operational-details', async () => {
      const response = await request(app)
        .patch('/api/v1/driver/me/operational-details')
        .set('Authorization', `Bearer ${driverAccessToken}`)
        .send({
          zone: 'West Fort',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Operational details updated');
      expect(mockDetailsRepo.updateOperationalDetails).toHaveBeenCalledWith(driverId, {
        zone: 'West Fort',
      });
    });

    it('updates location via PUT /api/v1/driver/me/location', async () => {
      const response = await request(app)
        .put('/api/v1/driver/me/location')
        .set('Authorization', `Bearer ${driverAccessToken}`)
        .send({
          zone: 'Kozhikode',
          regionIds: [kozhikodeRegionId],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Driver service location updated');
      expect(mockDetailsRepo.updateOperationalDetails).toHaveBeenCalledWith(driverId, {
        zone: 'Kozhikode',
        regionId: kozhikodeRegionId,
        regionIds: [kozhikodeRegionId],
      });
    });
  });
});
