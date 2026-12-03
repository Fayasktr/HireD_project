import crypto from 'node:crypto';
import { argon2PasswordHasher, type IPasswordHasher } from '@shared/security/password-hasher';
import {
  AdminDriverDocumentEntity,
  AdminDriverEntity,
  AdminDriverKYCOverviewDto,
  AdminDriverKYCSlotDto,
  CreateAdminDriverDto,
  CreateAdminDriverResult,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  IAdminDriversRepository,
  REQUIRED_KYC_SLOTS,
  ReviewDriverDocumentDto,
  ReviewDriverDocumentResult,
} from '../types/admin-drivers.types';
import {
  BadRequestError,
  ConflictError,
  DuplicateError,
  NotFoundError,
} from '@shared/errors/app.error';
import { logger } from '@shared/utils/logger.util';
import { INotificationPublisher } from '@modules/notifications/index';

export interface RegistrationKycHost {
  readonly repository: IAdminDriversRepository;
  readonly notificationService: INotificationPublisher;
  readonly passwordHasher?: IPasswordHasher;
  generateTemporaryPassword(): string;
  generateDriverCode(): Promise<string>;
}

// generate temporary password
export function generateDriverTemporaryPassword(): string {
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `Drv@${randomHex}!`;
}

// generate unique driver code with collision retries
export async function generateUniqueDriverCode(
  repository: IAdminDriversRepository
): Promise<string> {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const datePrefix = `${yyyy}${mm}${dd}`;

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidateCode = `DRV-${datePrefix}-${randomSuffix}`;

    const existing = await repository.findByDriverCode(candidateCode);
    if (!existing) {
      return candidateCode;
    }

    logger.warn(
      { candidateCode, attempt },
      'Collision detected during driverCode generation. Retrying candidate code...'
    );
  }

  throw new ConflictError(
    'Unable to generate unique driverCode after maximum attempts. Please try again.'
  );
}

// register walk-in driver account
export async function registerWalkInDriver(
  host: RegistrationKycHost,
  dto: CreateAdminDriverDto
): Promise<CreateAdminDriverResult> {
  const normalizedPhone = dto.phone.trim();
  const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;

  const existingPhone = await host.repository.findByPhone(normalizedPhone);
  if (existingPhone) {
    throw new DuplicateError('Driver', 'phone', normalizedPhone);
  }

  if (normalizedEmail) {
    const existingEmail = await host.repository.findByEmail(normalizedEmail);
    if (existingEmail) {
      throw new DuplicateError('Driver', 'email', normalizedEmail);
    }
  }

  const driverCode = await host.generateDriverCode();
  const temporaryPassword = host.generateTemporaryPassword();
  const hasher = host.passwordHasher ?? argon2PasswordHasher;
  const passwordHash = await hasher.hash(temporaryPassword);

  const driverEntity: AdminDriverEntity = await host.repository.createDriver({
    driverCode,
    fullName: dto.fullName.trim(),
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash,
    status: DriverStatus.PENDING_ONBOARDING,
    zone: dto.zone?.trim() || null,
    pincode: dto.pincode?.trim() || null,
    locality: dto.locality?.trim() || null,
    vehicleType: dto.vehicleType?.trim() || null,
    vehicleNumber: dto.vehicleNumber?.trim() || null,
    vehicleModel: dto.vehicleModel?.trim() || null,
  });

  logger.info(
    {
      driverId: driverEntity.id,
      driverCode: driverEntity.driverCode,
      phone: driverEntity.phone,
      status: driverEntity.status,
    },
    'Walk-in driver manually registered by administrator'
  );

  return {
    driver: driverEntity.toJSON(),
    temporaryPassword,
  };
}

// fetch KYC overview across 6 mandatory slots
export async function getDriverKycDocuments(
  repository: IAdminDriversRepository,
  driverId: string
): Promise<AdminDriverKYCOverviewDto> {
  const driver = await repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  const documents = await repository.findDocumentsByDriverId(driverId);
  const docMap = new Map<string, AdminDriverDocumentEntity>();
  for (const doc of documents) {
    docMap.set(`${doc.documentType}_${doc.side}`, doc);
  }

  let approvedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let missingCount = 0;

  const slots: AdminDriverKYCSlotDto[] = REQUIRED_KYC_SLOTS.map((slot) => {
    const key = `${slot.documentType}_${slot.side}`;
    const doc = docMap.get(key);

    if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) {
      missingCount++;
      return {
        documentType: slot.documentType,
        side: slot.side,
        status: 'NOT_UPLOADED',
        isApproved: false,
        document: doc ? doc.toJSON() : null,
      };
    }

    if (doc.status === DriverDocumentStatus.APPROVED) {
      approvedCount++;
    } else if (doc.status === DriverDocumentStatus.REJECTED) {
      rejectedCount++;
    } else if (
      doc.status === DriverDocumentStatus.PENDING_REVIEW ||
      doc.status === DriverDocumentStatus.UPLOADED ||
      doc.status === DriverDocumentStatus.RE_UPLOADED
    ) {
      pendingCount++;
    }

    return {
      documentType: slot.documentType,
      side: slot.side,
      status: doc.status,
      isApproved: doc.isApproved(),
      document: doc.toJSON(),
    };
  });

  const isFullyCompliant = approvedCount === REQUIRED_KYC_SLOTS.length;

  return {
    driver: {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      phone: driver.phone,
      email: driver.email,
      status: driver.status,
    },
    slots,
    compliance: {
      totalRequired: REQUIRED_KYC_SLOTS.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      missingCount,
      isFullyCompliant,
    },
  };
}

// review single KYC document slot and promote driver when compliant
export async function reviewSingleDriverDocument(
  host: RegistrationKycHost,
  driverId: string,
  documentType: DriverDocumentType,
  dto: ReviewDriverDocumentDto
): Promise<ReviewDriverDocumentResult> {
  const driver = await host.repository.findById(driverId);
  if (!driver) {
    throw new NotFoundError('Driver', driverId);
  }

  let side = dto.side;
  if (documentType === DriverDocumentType.PCC || documentType === DriverDocumentType.PAN) {
    if (side && side !== DriverDocumentSide.SINGLE) {
      throw new BadRequestError(`Document type ${documentType} only supports side SINGLE`);
    }
    side = DriverDocumentSide.SINGLE;
  } else {
    if (!side) {
      throw new BadRequestError(`Document side (FRONT or BACK) is required for ${documentType}`);
    }
    if (side === DriverDocumentSide.SINGLE) {
      throw new BadRequestError(`Document type ${documentType} requires side FRONT or BACK`);
    }
  }

  const existingDoc = await host.repository.findDocumentBySlot(driverId, documentType, side);
  if (!existingDoc) {
    throw new NotFoundError('DriverDocument', `${driverId}/${documentType}/${side}`);
  }

  if (existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD || !existingDoc.objectKey) {
    throw new BadRequestError(`Document ${documentType} (${side}) has not been uploaded yet.`);
  }

  const reviewedAt = new Date();
  const newStatus = dto.status;
  let rejectionReason: string | null = null;

  if (newStatus === DriverDocumentStatus.REJECTED) {
    if (!dto.rejectionReason || dto.rejectionReason.trim().length < 3) {
      throw new BadRequestError(
        'Rejection reason is mandatory when rejecting a document (minimum 3 characters)'
      );
    }
    rejectionReason = dto.rejectionReason.trim();
  }

  const allDocs = await host.repository.findDocumentsByDriverId(driverId);

  let willAllSlotsBeApproved = false;
  if (newStatus === DriverDocumentStatus.APPROVED) {
    const approvedSlotKeys = new Set<string>();
    for (const d of allDocs) {
      if (d.documentType === documentType && d.side === side) {
        approvedSlotKeys.add(`${documentType}_${side}`);
      } else if (d.status === DriverDocumentStatus.APPROVED) {
        approvedSlotKeys.add(`${d.documentType}_${d.side}`);
      }
    }
    approvedSlotKeys.add(`${documentType}_${side}`);

    willAllSlotsBeApproved = REQUIRED_KYC_SLOTS.every((slot) =>
      approvedSlotKeys.has(`${slot.documentType}_${slot.side}`)
    );
  }

  const shouldPromoteDriver =
    willAllSlotsBeApproved &&
    (driver.status === DriverStatus.PENDING_ONBOARDING ||
      driver.status === DriverStatus.PENDING_REVIEW);

  const { document: updatedDoc, updatedDriverStatus } =
    await host.repository.reviewDocumentWithPromotion(
      driverId,
      documentType,
      side,
      newStatus,
      rejectionReason,
      reviewedAt,
      shouldPromoteDriver
    );

  logger.info(
    {
      driverId,
      documentType,
      side,
      status: newStatus,
      driverPromoted: shouldPromoteDriver,
      newDriverStatus: updatedDriverStatus ?? driver.status,
    },
    'Driver KYC document reviewed by admin'
  );

  if (newStatus === DriverDocumentStatus.REJECTED) {
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Document Needs Correction',
      body: `Your ${documentType} document was rejected: ${rejectionReason ?? 'Please check the app and re-upload.'}`,
      data: {
        type: 'DOCUMENT_REJECTED',
        documentType,
        side: side ?? 'SINGLE',
        reason: rejectionReason ?? '',
      },
    });
  }

  if (shouldPromoteDriver) {
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Account Approved! 🎉',
      body: 'Congratulations! All your KYC documents have been verified. Your account is now active.',
      data: {
        type: 'ACCOUNT_ACTIVATED',
        status: 'ACTIVE',
      },
    });
  }

  return {
    document: updatedDoc.toJSON(),
    driverStatus: updatedDriverStatus ?? driver.status,
    isFullyCompliant: willAllSlotsBeApproved,
    allSlotsApproved: willAllSlotsBeApproved,
  };
}
