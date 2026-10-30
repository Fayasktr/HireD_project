import { describe, it, expect, beforeEach, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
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
import { INotificationService } from '../../src/modules/notifications/types/notification.types.js';

describe('AdminDriversService Push Notification Integration Tests', () => {
  let repository: InMemoryAdminDriversRepository;
  let mockNotificationService: INotificationService;
  let service: AdminDriversService;

  const createDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261029-A1B2',
      fullName: 'Vikram Singh',
      email: 'vikram.singh@example.com',
      phone: '+919876543210',
      status,
      passwordHash: 'hash',
      zone: 'North',
      pincode: '110001',
      locality: 'Connaught Place',
      vehicleType: 'SEDAN',
      vehicleNumber: 'DL01AB1234',
      vehicleModel: 'Swift Dzire',
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedAllApprovedKycDocs = (driverId: string) => {
    for (const slot of REQUIRED_KYC_SLOTS) {
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId,
          documentType: slot.documentType,
          side: slot.side,
          status: DriverDocumentStatus.APPROVED,
          objectKey: `drivers/${driverId}/${slot.documentType}_${slot.side}.png`,
          originalFileName: `${slot.documentType}.png`,
          contentType: 'image/png',
          sizeBytes: 1024,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
    }
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    mockNotificationService = {
      sendToDriver: vi.fn().mockResolvedValue(true),
      sendToDrivers: vi.fn().mockResolvedValue(1),
    };
    service = new AdminDriversService(repository, undefined, mockNotificationService);
  });

  it('sends ACCOUNT_SUSPENDED push notification when driver status is transitioned to SUSPENDED', async () => {
    const driver = createDriver(DriverStatus.ACTIVE);

    await service.updateDriverStatus(driver.id, {
      status: DriverStatus.SUSPENDED,
      reason: 'Violated safety and speed limit regulations repeatedly.',
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Account Suspended',
        body: expect.stringContaining('Violated safety'),
        data: expect.objectContaining({
          type: 'ACCOUNT_SUSPENDED',
          status: 'SUSPENDED',
        }),
      }),
    );
  });

  it('sends ACCOUNT_ACTIVATED push notification when driver status is transitioned to ACTIVE', async () => {
    const driver = createDriver(DriverStatus.PENDING_REVIEW);
    seedAllApprovedKycDocs(driver.id);

    await service.updateDriverStatus(driver.id, {
      status: DriverStatus.ACTIVE,
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Account Activated! 🎉',
        data: expect.objectContaining({
          type: 'ACCOUNT_ACTIVATED',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('sends ACCOUNT_SUSPENDED push notification when suspendDriver is called', async () => {
    const driver = createDriver(DriverStatus.ACTIVE);

    await service.suspendDriver(driver.id, {
      reason: 'Documentation audit failed during internal verification',
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Account Suspended',
        body: expect.stringContaining('Documentation audit failed'),
        data: expect.objectContaining({
          type: 'ACCOUNT_SUSPENDED',
          status: 'SUSPENDED',
          reason: 'Documentation audit failed during internal verification',
        }),
      }),
    );
  });

  it('sends ACCOUNT_ACTIVATED push notification when activateDriver is called', async () => {
    const driver = createDriver(DriverStatus.PENDING_REVIEW);
    seedAllApprovedKycDocs(driver.id);

    await service.activateDriver(driver.id);

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Account Activated! 🎉',
        data: expect.objectContaining({
          type: 'ACCOUNT_ACTIVATED',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('sends DOCUMENT_REJECTED push notification when reviewDriverDocument rejects a slot', async () => {
    const driver = createDriver(DriverStatus.PENDING_REVIEW);
    repository.seedDocument(
      new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.DRIVING_LICENCE,
        side: DriverDocumentSide.FRONT,
        status: DriverDocumentStatus.PENDING_REVIEW,
        objectKey: 'dl_front.png',
        originalFileName: 'dl.png',
        contentType: 'image/png',
        sizeBytes: 1024,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    await service.reviewDriverDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, {
      side: DriverDocumentSide.FRONT,
      status: DriverDocumentStatus.REJECTED,
      rejectionReason: 'Driving license image is blurry and date of birth is unreadable',
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Document Needs Correction',
        body: expect.stringContaining('Driving license image is blurry'),
        data: expect.objectContaining({
          type: 'DOCUMENT_REJECTED',
          documentType: 'DRIVING_LICENCE',
          side: 'FRONT',
          reason: 'Driving license image is blurry and date of birth is unreadable',
        }),
      }),
    );
  });

  it('sends DOCUMENTS_REJECTED push notification during batch review if slots are rejected', async () => {
    const driver = createDriver(DriverStatus.PENDING_REVIEW);
    for (const slot of REQUIRED_KYC_SLOTS) {
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: slot.documentType,
          side: slot.side,
          status: DriverDocumentStatus.PENDING_REVIEW,
          objectKey: `${slot.documentType}.png`,
          originalFileName: `${slot.documentType}.png`,
          contentType: 'image/png',
          sizeBytes: 1024,
          submittedAt: new Date(),
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
    }

    await service.batchReviewOnboardingDocuments(driver.id, {
      reviews: [
        {
          documentType: DriverDocumentType.PAN,
          side: DriverDocumentSide.SINGLE,
          status: DriverDocumentStatus.REJECTED,
          rejectionReason: 'Invalid PAN card document',
        },
      ],
      autoActivate: true,
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Documents Need Correction',
        data: expect.objectContaining({
          type: 'DOCUMENTS_REJECTED',
          rejectedSlotsCount: '1',
        }),
      }),
    );
  });

  it('sends BANK_DOCUMENT_REJECTED push notification when bank passbook document is rejected', async () => {
    const driver = createDriver(DriverStatus.ACTIVE);
    repository.seedDocument(
      new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: 'PASSBOOK' as any,
        side: DriverDocumentSide.SINGLE,
        status: DriverDocumentStatus.UPLOADED,
        objectKey: 'bank_doc.pdf',
        originalFileName: 'bank.pdf',
        contentType: 'application/pdf',
        sizeBytes: 2048,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    await service.reviewBankDocument(driver.id, {
      status: 'REJECTED',
      rejectionReason: 'Account number on passbook does not match submitted details',
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Bank Document Rejected',
        body: expect.stringContaining('Account number on passbook does not match'),
        data: expect.objectContaining({
          type: 'BANK_DOCUMENT_REJECTED',
          reason: 'Account number on passbook does not match submitted details',
        }),
      }),
    );
  });

  it('sends BANK_REJECTED push notification when bank account verification is rejected', async () => {
    const driver = createDriver(DriverStatus.ACTIVE);
    repository.seedBankAccount({
      id: randomUUID(),
      driverId: driver.id,
      accountHolderName: 'Vikram Singh',
      accountNumber: '123456789012',
      ifscCode: 'HDFC0001234',
      verificationStatus: 'PENDING',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.reviewDriverBank(driver.id, {
      verificationStatus: 'REJECTED',
      rejectionReason: 'IFSC code is invalid for this branch',
      rejectedFields: ['IFSC_CODE'],
    });

    expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: driver.id,
        title: 'Bank Account Rejected',
        body: expect.stringContaining('IFSC code is invalid'),
        data: expect.objectContaining({
          type: 'BANK_REJECTED',
          reason: 'IFSC code is invalid for this branch',
          rejectedFields: 'IFSC_CODE',
        }),
      }),
    );
  });
});
