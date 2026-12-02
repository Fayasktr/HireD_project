/**
 * ==============================================================================
 * Admin Drivers Onboarding Desk 3-API Routes Integration Tests
 * File: tests/integration/admin-drivers.onboarding.routes.test.ts
 *
 * Exhaustive integration testing for the 3 focused onboarding desk endpoints:
 * 1. GET  /api/v1/staff/driver-onboarding          (Queue directory with pagination & KPI summary)
 * 2. GET  /api/v1/staff/driver-onboarding/:id/documents (KYC inspection with presigned URLs & slots)
 * 3. POST /api/v1/staff/driver-onboarding/:id/submit   (Checklist decision submit & auto-activation)
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, onTestFinished, vi } from 'vitest';
import type { Driver } from '@prisma/client';
import { prisma } from '@shared/database/prisma.js';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config.js';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  REQUIRED_KYC_SLOTS,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Admin Driver Onboarding Desk 3-API Routes Integration Tests', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const createDriverFixture = (props: Partial<AdminDriverEntity> = {}): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: props.id || randomUUID(),
      driverCode: props.driverCode || `DRV-20261027-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      fullName: props.fullName || 'Ramesh Nair',
      email: props.email ?? 'ramesh@example.com',
      phone: props.phone || `+9198765${Math.floor(10000 + Math.random() * 90000)}`,
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status: props.status || DriverStatus.PENDING_REVIEW,
      verificationStage: props.verificationStage,
      zone: props.zone ?? 'Ernakulam',
      regionId: props.regionId ?? null,
      pincode: props.pincode ?? '682001',
      locality: props.locality ?? 'Kakkanad',
      vehicleType: props.vehicleType ?? 'TATA_ACE',
      vehicleNumber: props.vehicleNumber ?? 'KL-07-CD-1234',
      vehicleModel: props.vehicleModel ?? 'Tata Ace Gold',
      profileImageUrl: props.profileImageUrl ?? null,
      createdAt: props.createdAt || new Date(),
      updatedAt: props.updatedAt || new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedDocumentFixture = (
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW,
    rejectionReason: string | null = null
  ): AdminDriverDocumentEntity => {
    const doc = new AdminDriverDocumentEntity({
      id: randomUUID(),
      driverId,
      documentType,
      side,
      objectKey: `kyc/${driverId}/${documentType}_${side}.jpg`,
      originalFileName: `${documentType}_${side}.jpg`,
      contentType: 'image/jpeg',
      sizeBytes: 102400,
      status,
      submittedAt: new Date('2026-10-21T08:00:00Z'),
      reviewedAt: status === DriverDocumentStatus.APPROVED ? new Date() : null,
      rejectionReason,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDocument(doc);
    return doc;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) =>
      seedDocumentFixture(driverId, slot.documentType, slot.side, status)
    );
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    const bypassAuth = (_req: any, _res: any, next: any) => next();
    const module = createAdminDriversModule(repository, bypassAuth);
    app = createApp({ customAdminDriversModule: module });
  });

  it('omits vehicle and fleetStats while returning verificationStage, regionId, and slim documents on onboarding list cards', async () => {
    const regionId = randomUUID();
    const driver = createDriverFixture({
      regionId,
      profileImageUrl: 'https://cdn.example.com/driver-profile-images/demo.jpg',
    });
    seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);
    const listing = await request(app).get('/api/v1/staff/driver-onboarding').expect(200);
    const detail = await request(app).get(`/api/v1/staff/driver-onboarding/${driver.id}/documents`).expect(200);
    expect(listing.body.data).not.toHaveProperty('items');

    const card = listing.body.data.drivers[0];
    expect(card).not.toHaveProperty('vehicleType');
    expect(card).not.toHaveProperty('vehicleNumber');
    expect(card).not.toHaveProperty('vehicleModel');
    expect(card).not.toHaveProperty('fleetStats');
    expect(card.verificationStage).toBe('SUBMITTED');
    expect(card.regionId).toBe(regionId);
    expect(Array.isArray(card.documents)).toBe(true);
    expect(card.documents.length).toBe(6);
    expect(Object.keys(card.documents[0]).sort()).toEqual([
      'documentType',
      'id',
      'rejectionReason',
      'side',
      'status',
    ]);

    expect(detail.body.data.driver).not.toHaveProperty('documents');
    for (const item of [...listing.body.data.drivers, detail.body.data.driver]) {
      expect(item.profileImageUrl).toBe('https://cdn.example.com/driver-profile-images/demo.jpg');
      expect(item.kycSummary).toMatchObject({
        totalRequired: 7,
        pendingCount: expect.any(Number),
        rejectedCount: expect.any(Number),
      });
    }
    expect(detail.body.data.documents.length).toBe(6);
    const general = await request(app).get('/api/v1/staff/drivers').expect(200);
    expect(general.body.data.drivers[0]).toHaveProperty('vehicleNumber');
    expect(general.body.data.drivers[0]).toHaveProperty('documents');
    expect(general.body.data.drivers[0]).toHaveProperty('fleetStats');
    expect(general.body.data.drivers[0]).toHaveProperty('profileImageUrl');
  });

  it.each(['SUPER_ADMIN', 'ADMIN', 'HR', 'LEAD_HEAD'])('allows %s to list onboarding applications', async (role) => {
    const secured = createApp({ customAdminDriversModule: createAdminDriversModule(repository) });
    const token = jwt.sign({ sub: randomUUID(), role }, env.JWT_ACCESS_SECRET);
    await request(secured).get('/api/v1/staff/driver-onboarding').set('Authorization', `Bearer ${token}`).expect(200);
  });

  it('allows Lead/Head to read onboarding documents within their region only', async () => {
    const regionId = randomUUID();
    const driver = createDriverFixture({ regionId });
    const document = seedDocumentFixture(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE);
    const findDriver = vi.spyOn(prisma.driver, 'findFirst')
      .mockResolvedValueOnce({ id: driver.id } as Driver)
      .mockResolvedValueOnce(null);
    onTestFinished(() => { findDriver.mockRestore(); });
    const secured = createApp({ customAdminDriversModule: createAdminDriversModule(repository) });
    const path = `/api/v1/staff/driver-onboarding/${driver.id}`;
    const tokenFor = (region: string) => jwt.sign(
      { sub: randomUUID(), role: 'LEAD_HEAD', regionIds: [region] }, env.JWT_ACCESS_SECRET
    );
    const inRegion = tokenFor(regionId);
    const otherRegionId = randomUUID();

    const detail = await request(secured).get(`${path}/documents`).auth(inRegion, { type: 'bearer' }).expect(200);
    expect(detail.body.data.driver.id).toBe(driver.id);
    expect(detail.body.data.documents).toEqual([expect.objectContaining({ id: document.id })]);

    const denied = await request(secured).get(`${path}/documents`)
      .auth(tokenFor(otherRegionId), { type: 'bearer' }).expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    const otherRegion = { in: [otherRegionId] };
    expect(findDriver).toHaveBeenLastCalledWith({
      where: { id: driver.id, OR: [{ regionId: otherRegion }, { assignedRegions: { some: { regionId: otherRegion } } }] },
      select: { id: true },
    });

    for (const action of ['submit', 'review']) {
      await request(secured).post(`${path}/${action}`).auth(inRegion, { type: 'bearer' }).send({}).expect(403);
    }
  });

  it('blocks operations executive and accounts access to every onboarding endpoint', async () => {
    const secured = createApp({ customAdminDriversModule: createAdminDriversModule(repository) });
    for (const role of ['OPERATIONS_EXECUTIVE', 'ACCOUNTS']) {
      const token = jwt.sign({ sub: randomUUID(), role }, env.JWT_ACCESS_SECRET);
      const id = randomUUID();
      await request(secured).get('/api/v1/staff/driver-onboarding').set('Authorization', `Bearer ${token}`).expect(403);
      await request(secured).get(`/api/v1/staff/driver-onboarding/${id}/documents`).set('Authorization', `Bearer ${token}`).expect(403);
      await request(secured).post(`/api/v1/staff/driver-onboarding/${id}/submit`).set('Authorization', `Bearer ${token}`).send({}).expect(403);
      await request(secured).post(`/api/v1/staff/driver-onboarding/${id}/review`).set('Authorization', `Bearer ${token}`).send({}).expect(403);
    }
  });

  // ============================================================================
  // 1. GET /api/v1/staff/driver-onboarding (Queue Directory & KPI Summary)
  // ============================================================================
  describe('GET /api/v1/staff/driver-onboarding', () => {
    it('should retrieve onboarding desk queue with pagination and KPI metrics', async () => {
      const d1 = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      createDriverFixture({ status: DriverStatus.PENDING_ONBOARDING });
      createDriverFixture({ status: DriverStatus.ACTIVE, fullName: 'Already Active' });
      seedAllSixDocuments(d1.id, DriverDocumentStatus.PENDING_REVIEW);

      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data).not.toHaveProperty('items');
      expect(Array.isArray(res.body.data.drivers)).toBe(true);
      expect(res.body.data.drivers.length).toBe(2);
      expect(res.body.data.drivers.every((d: { status: string }) => d.status !== DriverStatus.ACTIVE)).toBe(
        true
      );
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
      expect(res.body.data.summary).toEqual({
        pending_verification: 1,
        on_boardings: 1,
        're-uploads': 0,
      });
      expect(res.body.data.drivers[0].kycSummary.totalRequired).toBe(7);
    });

    it('should filter onboarding queue by status=PENDING_REVIEW', async () => {
      createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      createDriverFixture({ status: DriverStatus.PENDING_ONBOARDING });
      createDriverFixture({ status: DriverStatus.ACTIVE });

      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding?status=PENDING_REVIEW')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).not.toHaveProperty('items');
      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].status).toBe(DriverStatus.PENDING_REVIEW);
    });

    it('should filter CORRECTIONS to pending drivers with RE_UPLOADED documents', async () => {
      const reUploaded = createDriverFixture({
        fullName: 'Manoharan Corrections',
        driverCode: 'DRV-CJJBX-001',
        status: DriverStatus.PENDING_REVIEW,
      });
      seedAllSixDocuments(reUploaded.id, DriverDocumentStatus.PENDING_REVIEW);
      seedDocumentFixture(
        reUploaded.id,
        DriverDocumentType.PAN,
        DriverDocumentSide.SINGLE,
        DriverDocumentStatus.RE_UPLOADED
      );

      const activeWithReupload = createDriverFixture({
        fullName: 'Active Reupload',
        status: DriverStatus.ACTIVE,
      });
      seedAllSixDocuments(activeWithReupload.id, DriverDocumentStatus.APPROVED);
      seedDocumentFixture(
        activeWithReupload.id,
        DriverDocumentType.PAN,
        DriverDocumentSide.SINGLE,
        DriverDocumentStatus.RE_UPLOADED
      );

      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding?status=CORRECTIONS')
        .expect(200);

      expect(res.body.data.drivers).toHaveLength(1);
      expect(res.body.data.drivers[0].id).toBe(reUploaded.id);
      expect(res.body.data.summary.pending_verification).toBe(1);
    });

    it('should count re-uploads as queue drivers with REJECTED documents', async () => {
      const rejected = createDriverFixture({
        status: DriverStatus.PENDING_REVIEW,
        fullName: 'Needs Reupload',
      });
      seedAllSixDocuments(rejected.id, DriverDocumentStatus.APPROVED);
      seedDocumentFixture(
        rejected.id,
        DriverDocumentType.PAN,
        DriverDocumentSide.SINGLE,
        DriverDocumentStatus.REJECTED,
        'Blurry scan'
      );
      createDriverFixture({ status: DriverStatus.PENDING_ONBOARDING });

      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding')
        .expect(200);

      expect(res.body.data.summary).toEqual({
        pending_verification: 1,
        on_boardings: 1,
        're-uploads': 1,
      });
    });

    it('filters rejected documents separately from replacements and keeps ready drivers visible without a passbook', async () => {
      const ready = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      seedAllSixDocuments(ready.id, DriverDocumentStatus.APPROVED);
      const replaced = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      seedDocumentFixture(replaced.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.RE_UPLOADED);
      const rejected = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      seedDocumentFixture(rejected.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.REJECTED);

      const [waiting, verified] = await Promise.all([
        request(app).get('/api/v1/staff/driver-onboarding?status=REUPLOAD_PENDING&limit=1').expect(200),
        request(app).get('/api/v1/staff/driver-onboarding?status=READY_FOR_ACTIVATION&limit=1').expect(200),
      ]);

      expect(waiting.body.data.drivers.map((driver: { id: string }) => driver.id)).toEqual([rejected.id]);
      expect(waiting.body.data.pagination.total).toBe(1);
      expect(verified.body.data.drivers.map((driver: { id: string }) => driver.id)).toEqual([ready.id]);
      expect(verified.body.data.pagination.total).toBe(1);
    });

    it('should filter by search and zone', async () => {
      createDriverFixture({
        fullName: 'Manoharan Krishnan',
        driverCode: 'DRV-MANO-001',
        zone: 'Kochi',
        status: DriverStatus.PENDING_REVIEW,
      });
      createDriverFixture({
        fullName: 'Other Driver',
        driverCode: 'DRV-CJJBX-999',
        zone: 'Alappuzha',
        status: DriverStatus.PENDING_REVIEW,
      });

      const byName = await request(app)
        .get('/api/v1/staff/driver-onboarding?search=manoharan')
        .expect(200);
      expect(byName.body.data.drivers).toHaveLength(1);
      expect(byName.body.data.drivers[0].fullName).toBe('Manoharan Krishnan');

      const byZone = await request(app)
        .get('/api/v1/staff/driver-onboarding?search=cjjbx&status=PENDING_REVIEW&zone=Kochi')
        .expect(200);
      expect(byZone.body.data.drivers).toHaveLength(0);

      const byZoneMatch = await request(app)
        .get('/api/v1/staff/driver-onboarding?zone=Kochi')
        .expect(200);
      expect(byZoneMatch.body.data.drivers).toHaveLength(1);
      expect(byZoneMatch.body.data.drivers[0].zone).toBe('Kochi');
    });

    it('should reject ACTIVE status filter and unknown query params', async () => {
      await request(app)
        .get('/api/v1/staff/driver-onboarding?status=ACTIVE')
        .expect(400);
      await request(app)
        .get('/api/v1/staff/driver-onboarding?vehicleType=CAR')
        .expect(400);
      await request(app)
        .get('/api/v1/staff/driver-onboarding?sortBy=createdAt&sortOrder=asc')
        .expect(400);
    });

    it('should reject invalid pagination parameters with 400', async () => {
      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding?page=0')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // 2. GET /api/v1/staff/driver-onboarding/:id/documents (KYC Documents Desk)
  // ============================================================================
  describe('GET /api/v1/staff/driver-onboarding/:id/documents', () => {
    it('should fetch enriched KYC documents with presigned URLs and slots', async () => {
      const driver = createDriverFixture();
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .get(`/api/v1/staff/driver-onboarding/${driver.id}/documents`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.id).toBe(driver.id);
      expect(res.body.data.documents.length).toBe(6);
      expect(res.body.data.slots.length).toBe(7);
      for (const doc of res.body.data.documents) expect(doc.id).toBeTruthy();
      for (const slot of res.body.data.slots) {
        if (slot.documentType === 'PASSBOOK') {
          expect(slot.document).toBeNull();
          expect(slot.status).toBe('NOT_UPLOADED');
        } else {
          expect(slot.document.id).toBeTruthy();
        }
      }
      expect(res.body.data.driver).not.toHaveProperty('vehicleNumber');
      // 6 KYC approved; bank/passbook (7th) still missing → desk not fully compliant
      expect(res.body.data.compliance.totalRequired).toBe(7);
      expect(res.body.data.compliance.isFullyCompliant).toBe(false);
      expect(res.body.data.compliance.approvedCount).toBe(6);
      expect(res.body.data.compliance.missingCount).toBe(1);
    });

    it('should identify missing un-uploaded documents in slots', async () => {
      const driver = createDriverFixture();
      // Driver only uploaded PAN
      seedDocumentFixture(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.PENDING_REVIEW);

      const res = await request(app)
        .get(`/api/v1/staff/driver-onboarding/${driver.id}/documents`)
        .expect(200);

      expect(res.body.success).toBe(true);
      // 5 KYC slots missing + bank/passbook missing = 6; PAN pending = 1
      expect(res.body.data.compliance.totalRequired).toBe(7);
      expect(res.body.data.compliance.missingCount).toBe(6);
      expect(res.body.data.compliance.pendingCount).toBe(1);
      expect(res.body.data.compliance.approvedCount).toBe(0);
      expect(res.body.data.compliance.isFullyCompliant).toBe(false);
    });

    it('should return 400 for non-UUID parameter', async () => {
      const res = await request(app)
        .get('/api/v1/staff/driver-onboarding/invalid-uuid-format/documents')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 if driver is not found', async () => {
      const nonExistentId = randomUUID();
      const res = await request(app)
        .get(`/api/v1/staff/driver-onboarding/${nonExistentId}/documents`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // 3. POST /api/v1/staff/driver-onboarding/:id/submit (Batch Decision & Auto-Activation)
  // ============================================================================
  describe('POST /api/v1/staff/driver-onboarding/:id/submit', () => {
    it('should auto-activate driver when all 6 required KYC slots become APPROVED', async () => {
      const driver = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      const all6Reviews = [
        { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
      ];

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: all6Reviews,
          autoActivate: true,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.activated).toBe(true);
      expect(res.body.data.driver).not.toHaveProperty('vehicleType');
      expect(res.body.data.driver).not.toHaveProperty('vehicleNumber');
      expect(res.body.data.driver).not.toHaveProperty('vehicleModel');
      expect(res.body.data.approvedSlotsCount).toBe(6);
      expect(res.body.data.rejectedSlotsCount).toBe(0);
      expect(res.body.data.driver.status).toBe(DriverStatus.ACTIVE);
      // Activation gates on 6 KYC; desk compliance also needs bank (7th) approved
      expect(res.body.data.compliance.totalRequired).toBe(7);
      expect(res.body.data.compliance.isFullyCompliant).toBe(false);

      // Verify DB state
      const updatedDriver = await repository.findById(driver.id);
      expect(updatedDriver?.status).toBe(DriverStatus.ACTIVE);
    });

    it('should keep driver in PENDING_REVIEW when any slot is REJECTED with reason', async () => {
      const driver = createDriverFixture({ status: DriverStatus.PENDING_ONBOARDING });
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      const reviews = [
        { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        {
          documentType: 'DRIVING_LICENCE',
          side: 'BACK',
          status: 'REJECTED',
          rejectionReason: 'Licence back side address is blurred and unreadable',
        },
      ];

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews,
          autoActivate: true,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.activated).toBe(false);
      expect(res.body.data.approvedSlotsCount).toBe(5);
      expect(res.body.data.rejectedSlotsCount).toBe(1);
      expect(res.body.data.driver.status).toBe(DriverStatus.PENDING_REVIEW);
      expect(res.body.data.compliance.isFullyCompliant).toBe(false);

      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.PENDING_REVIEW);
    });

    it('should reject batch review if a rejected slot is missing rejectionReason', async () => {
      const driver = createDriverFixture();

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [
            { documentType: 'PCC', side: 'SINGLE', status: 'REJECTED' },
          ],
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject duplicate slot review entries in same payload', async () => {
      const driver = createDriverFixture();

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [
            { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
            { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
          ],
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid side topology (e.g. PAN with FRONT side)', async () => {
      const driver = createDriverFixture();

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [
            { documentType: 'PAN', side: 'FRONT', status: 'APPROVED' },
          ],
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject approving a document that was never uploaded by driver', async () => {
      const driver = createDriverFixture();
      // No documents seeded for driver

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [
            { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
          ],
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('because it has not been uploaded yet');
    });

    it('should never auto-activate a SUSPENDED driver via batch review', async () => {
      const suspendedDriver = createDriverFixture({ status: DriverStatus.SUSPENDED });
      seedAllSixDocuments(suspendedDriver.id, DriverDocumentStatus.PENDING_REVIEW);

      const all6Reviews = [
        { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
      ];

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${suspendedDriver.id}/submit`)
        .send({
          reviews: all6Reviews,
          autoActivate: true,
        })
        .expect(200);

      // Invariant: SUSPENDED drivers cannot be promoted to ACTIVE by document reviews
      expect(res.body.data.activated).toBe(false);
      expect(res.body.data.driver.status).toBe(DriverStatus.SUSPENDED);

      const inDb = await repository.findById(suspendedDriver.id);
      expect(inDb?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('should trigger honeypot trap with 401 on bot trap injection', async () => {
      const driver = createDriverFixture();

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          _hp_company_url: 'http://spam.bot',
          reviews: [{ documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' }],
        })
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should also work on backward-compatible alias POST /:id/review', async () => {
      const driver = createDriverFixture({ status: DriverStatus.PENDING_REVIEW });
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      const all6Reviews = [
        { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
      ];

      const res = await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/review`)
        .send({
          reviews: all6Reviews,
          autoActivate: true,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.activated).toBe(true);
      expect(res.body.data.driver.status).toBe(DriverStatus.ACTIVE);
    });

    it('advances verificationStage through UNDER_REVIEW, DOCUMENTS_VERIFIED, and ACTIVE', async () => {
      const driver = createDriverFixture({ status: DriverStatus.PENDING_ONBOARDING });
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      // Partial review moves SUBMITTED -> UNDER_REVIEW
      await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [{ documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' }],
          autoActivate: false,
        })
        .expect(200);

      expect((await repository.findById(driver.id))?.verificationStage).toBe('UNDER_REVIEW');

      // Approving all 6 required slots with autoActivate: false moves to DOCUMENTS_VERIFIED
      await request(app)
        .post(`/api/v1/staff/driver-onboarding/${driver.id}/submit`)
        .send({
          reviews: [
            { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
            { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
            { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
            { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
            { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
          ],
          autoActivate: false,
        })
        .expect(200);

      expect((await repository.findById(driver.id))?.verificationStage).toBe('DOCUMENTS_VERIFIED');

      // Filter onboarding directory by verificationStage
      const filtered = await request(app)
        .get('/api/v1/staff/driver-onboarding?verificationStage=DOCUMENTS_VERIFIED')
        .expect(200);
      expect(filtered.body.data.drivers).toHaveLength(1);
      expect(filtered.body.data.drivers[0].verificationStage).toBe('DOCUMENTS_VERIFIED');
    });

    it('enforces region scoping on GET /driver-onboarding and rejects out-of-scope regionId with 403', async () => {
      const regA = randomUUID();
      const regB = randomUUID();
      const dA = createDriverFixture({ regionId: regA, fullName: 'Driver A' });
      createDriverFixture({ regionId: regB, fullName: 'Driver B' });

      const authModule = createAdminDriversModule(repository);
      const authApp = createApp({ customAdminDriversModule: authModule });

      const hrRegionA = jwt.sign(
        { sub: randomUUID(), role: 'HR', regionIds: [regA] },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '15m' }
      );
      const hrNoRegions = jwt.sign(
        { sub: randomUUID(), role: 'HR', regionIds: [] },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '15m' }
      );

      // Scoped to regA only
      const scopedRes = await request(authApp)
        .get('/api/v1/staff/driver-onboarding')
        .set('Authorization', `Bearer ${hrRegionA}`)
        .expect(200);
      expect(scopedRes.body.data.drivers).toHaveLength(1);
      expect(scopedRes.body.data.drivers[0].id).toBe(dA.id);

      // Requesting regB -> 403
      await request(authApp)
        .get(`/api/v1/staff/driver-onboarding?regionId=${regB}`)
        .set('Authorization', `Bearer ${hrRegionA}`)
        .expect(403);

      // HR with no assigned regions -> empty list
      const emptyRes = await request(authApp)
        .get('/api/v1/staff/driver-onboarding')
        .set('Authorization', `Bearer ${hrNoRegions}`)
        .expect(200);
      expect(emptyRes.body.data.drivers).toEqual([]);
      expect(emptyRes.body.data.pagination.total).toBe(0);
    });
  });
});
