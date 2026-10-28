import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverStatus,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Admin onboarding batch submit with bank document', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;
  let driverId: string;

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    driverId = randomUUID();
    repository.seedDriver(
      new AdminDriverEntity({
        id: driverId,
        driverCode: 'DRV-BANK',
        fullName: 'Test Driver',
        phone: '+919876543210',
        email: null,
        passwordHash: 'private',
        status: DriverStatus.PENDING_REVIEW,
        zone: null,
        pincode: null,
        locality: null,
        vehicleType: null,
        vehicleNumber: null,
        vehicleModel: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
    app = createApp({
      customAdminDriversModule: createAdminDriversModule(repository, (_req, _res, next) => next()),
    });
  });

  const seedPassbook = (status = DriverDocumentStatus.UPLOADED) =>
    repository.seedDocument(
      new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId,
        documentType: 'PASSBOOK' as DriverDocumentType,
        side: DriverDocumentSide.SINGLE,
        objectKey: `drivers/${driverId}/passbook/example.jpg`,
        originalFileName: 'passbook.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 100,
        status,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

  const seedPan = () =>
    repository.seedDocument(
      new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId,
        documentType: DriverDocumentType.PAN,
        side: DriverDocumentSide.SINGLE,
        objectKey: `drivers/${driverId}/pan.jpg`,
        originalFileName: 'pan.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 100,
        status: DriverDocumentStatus.UPLOADED,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

  const submitUrl = () => `/api/v1/admin/driver-onboarding/${driverId}/submit`;

  it('approves passbook via batch submit without activating the driver', async () => {
    seedPassbook();
    seedPan();
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });
    const res = await request(app)
      .post(submitUrl())
      .send({
        reviews: [
          {
            documentType: 'PAN',
            side: 'SINGLE',
            status: 'APPROVED',
          },
        ],
        bankDocument: { status: 'APPROVED' },
        autoActivate: true,
      })
      .expect(200);

    expect(res.body.data.bankDocument).toMatchObject({
      documentType: 'PASSBOOK',
      status: 'APPROVED',
      rejectionReason: null,
    });
    expect(res.body.data.bankDocument.reviewedAt).toBeTruthy();
    expect(res.body.data.bankDocument).not.toHaveProperty('objectKey');
    expect((await repository.findById(driverId))?.status).toBe(DriverStatus.PENDING_REVIEW);
    expect((await repository.findBankAccountByDriverId(driverId))?.verificationStatus).toBe(
      'APPROVED'
    );
  });

  it('approves passbook with empty reviews (bank-only submit)', async () => {
    seedPassbook();
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });
    const res = await request(app)
      .post(submitUrl())
      .send({
        reviews: [],
        bankDocument: { status: 'APPROVED' },
      })
      .expect(200);

    expect(res.body.data.bankDocument).toMatchObject({
      documentType: 'PASSBOOK',
      status: 'APPROVED',
      rejectionReason: null,
    });
    expect(res.body.data.reviewsAppliedCount).toBe(0);
    expect(res.body.data.message).toBe('Bank document review completed.');
    expect((await repository.findBankAccountByDriverId(driverId))?.verificationStatus).toBe(
      'APPROVED'
    );
  });

  it('exposes bankAccount.verificationStatus on documents GET (not passbook file status)', async () => {
    seedPassbook(DriverDocumentStatus.APPROVED);
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });

    const res = await request(app)
      .get(`/api/v1/admin/driver-onboarding/${driverId}/documents`)
      .expect(200);

    expect(res.body.data.bankDocument.status).toBe('APPROVED');
    expect(res.body.data.bankAccount.verificationStatus).toBe('PENDING_REVIEW');
  });

  it('rejects empty reviews when bankDocument is also omitted', async () => {
    await request(app)
      .post(submitUrl())
      .send({ reviews: [] })
      .expect(400);
  });

  it('rejects passbook via batch submit and exposes reason on inspection', async () => {
    seedPassbook();
    seedPan();
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });
    const res = await request(app)
      .post(submitUrl())
      .send({
        reviews: [
          {
            documentType: 'PAN',
            side: 'SINGLE',
            status: 'APPROVED',
          },
        ],
        bankDocument: {
          status: 'REJECTED',
          rejectionReason: '  Account number is unreadable  ',
        },
      })
      .expect(200);

    expect(res.body.data.bankDocument).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Account number is unreadable',
    });
    expect(res.body.data.bankAccount.verificationStatus).toBe('REJECTED');
    expect((await repository.findBankAccountByDriverId(driverId))?.verificationStatus).toBe(
      'REJECTED'
    );

    const inspection = await request(app)
      .get(`/api/v1/admin/driver-onboarding/${driverId}/documents`)
      .expect(200);
    expect(inspection.body.data.bankDocument).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Account number is unreadable',
    });
    expect(inspection.body.data.bankAccount.verificationStatus).toBe('REJECTED');
    expect(inspection.body.data.driver).not.toHaveProperty('documents');
    expect(inspection.body.data.driver).not.toHaveProperty('fleetStats');
    expect(inspection.body.data.driver.kycSummary).toMatchObject({
      pendingCount: expect.any(Number),
      rejectedCount: expect.any(Number),
    });
  });

  it('PATCH /admin/drivers/:id/bank APPROVED updates bank account and passbook together', async () => {
    seedPassbook();
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });

    const res = await request(app)
      .patch(`/api/v1/admin/drivers/${driverId}/bank`)
      .send({ status: 'APPROVED' })
      .expect(200);

    expect(res.body.data).toMatchObject({
      verificationStatus: 'APPROVED',
      passbookDocumentStatus: 'APPROVED',
    });
    expect((await repository.findBankAccountByDriverId(driverId))?.verificationStatus).toBe(
      'APPROVED'
    );
    const docs = await repository.findDocumentsByDriverId(driverId);
    expect(docs.find((d) => String(d.documentType) === 'PASSBOOK')?.status).toBe(
      DriverDocumentStatus.APPROVED
    );
  });

  it('PATCH /admin/drivers/:id/bank REJECTED updates bank account and passbook together', async () => {
    seedPassbook();
    repository.seedBankAccount({
      driverId,
      accountHolderName: 'Test Driver',
      accountNumber: '123456789012',
      ifscCode: 'SBIN0001234',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });

    const res = await request(app)
      .patch(`/api/v1/admin/drivers/${driverId}/bank`)
      .send({
        status: 'REJECTED',
        rejectedFields: ['PASSBOOK'],
        rejectionReason: 'Passbook image is unreadable',
      })
      .expect(200);

    expect(res.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      passbookDocumentStatus: 'REJECTED',
    });
    expect((await repository.findBankAccountByDriverId(driverId))?.verificationStatus).toBe(
      'REJECTED'
    );
    const docs = await repository.findDocumentsByDriverId(driverId);
    expect(docs.find((d) => String(d.documentType) === 'PASSBOOK')?.status).toBe(
      DriverDocumentStatus.REJECTED
    );
  });

  it.each([
    { status: 'REJECTED' },
    { status: 'REJECTED', rejectionReason: '  ' },
    { status: 'REJECTED', rejectionReason: 'x'.repeat(1001) },
    { status: 'UPLOADED' },
  ])('rejects invalid bankDocument input %j', async (bankDocument) => {
    seedPassbook();
    seedPan();
    await request(app)
      .post(submitUrl())
      .send({
        reviews: [{ documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' }],
        bankDocument,
      })
      .expect(400);
  });

  it('rejects incomplete passbook upload during batch submit', async () => {
    seedPassbook(DriverDocumentStatus.PENDING_UPLOAD);
    seedPan();
    await request(app)
      .post(submitUrl())
      .send({
        reviews: [{ documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' }],
        bankDocument: { status: 'APPROVED' },
      })
      .expect(400);
  });

  it('returns 404 when passbook is missing from bankDocument review', async () => {
    seedPan();
    await request(app)
      .post(submitUrl())
      .send({
        reviews: [{ documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' }],
        bankDocument: { status: 'APPROVED' },
      })
      .expect(404);
  });

  it('no longer exposes the dedicated bank-document route', async () => {
    seedPassbook();
    await request(app)
      .patch(`/api/v1/admin/driver-onboarding/${driverId}/bank-document`)
      .send({ status: 'APPROVED' })
      .expect(404);
  });
});
