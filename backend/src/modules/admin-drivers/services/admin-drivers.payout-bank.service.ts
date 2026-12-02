import { Prisma } from '@prisma/client';
import {
  AdminDriverBankAccountRecord,
  AdminDriverBankDetailsDto,
  AdminDriverBankFieldRejectionReasons,
  AdminDriverBankRejectedField,
  AdminDriverEntity,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverPayoutBatchResponseDto,
  DriverPayoutBatchWithRelations,
  IAdminDriversRepository,
  ReviewDriverBankDto,
  SettleDriverPayoutsDto,
} from '../types/admin-drivers.types.js';
import { BadRequestError, NotFoundError } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';
import { INotificationService } from '@/modules/notifications/index.js';
import { notifyDriverPayoutSettlement } from './driver-payout-notification.service.js';

export interface PayoutBankServiceHost {
  readonly repository: IAdminDriversRepository;
  readonly notificationService: INotificationService;
  safeGetDownloadUrl(objectKey: string | null): Promise<string | null>;
}

// settle pending driver trip earnings into a payout batch
export async function executeDriverPayoutSettlement(
  host: PayoutBankServiceHost,
  adminId: string,
  dto: SettleDriverPayoutsDto
): Promise<DriverPayoutBatchResponseDto> {
  const trimmedKey = dto.idempotencyKey.trim();

  const existingBatch = await host.repository.findPayoutBatchByIdempotencyKey(trimmedKey);
  if (existingBatch) {
    logger.info(
      {
        audit: true,
        event: 'DRIVER_PAYOUT_BATCH_IDEMPOTENT_HIT',
        batchId: existingBatch.id,
        batchNumber: existingBatch.batchNumber,
        idempotencyKey: trimmedKey,
        adminId,
      },
      'Idempotent driver payout batch settlement request served'
    );
    return mapBatchToResponseDto(existingBatch);
  }

  if (dto.driverIds && dto.driverIds.length > 0) {
    const existingDriverIds = await host.repository.verifyDriversExist(dto.driverIds);
    const existingSet = new Set(existingDriverIds);
    const missingId = dto.driverIds.find((id) => !existingSet.has(id));
    if (missingId) throw new NotFoundError('Driver', missingId);
  }

  const pendingTrips = await host.repository.findPendingCreditedTrips(
    dto.driverIds && dto.driverIds.length > 0 ? dto.driverIds : undefined
  );
  if (pendingTrips.length === 0) {
    throw new BadRequestError('No pending driver earnings available for settlement');
  }

  const driverTripMap = new Map<
    string,
    { driverId: string; tripIds: string[]; totalAmount: Prisma.Decimal }
  >();

  for (const trip of pendingTrips) {
    const tripAmount = new Prisma.Decimal(trip.walletCreditAmount.toString());
    const entry = driverTripMap.get(trip.driverId) ?? {
      driverId: trip.driverId,
      tripIds: [],
      totalAmount: new Prisma.Decimal(0),
    };
    entry.tripIds.push(trip.id);
    entry.totalAmount = entry.totalAmount.plus(tripAmount);
    driverTripMap.set(trip.driverId, entry);
  }

  let batchTotal = new Prisma.Decimal(0);
  const items: Array<{ driverId: string; amount: number; tripsCount: number }> = [];

  for (const entry of driverTripMap.values()) {
    batchTotal = batchTotal.plus(entry.totalAmount);
    items.push({
      driverId: entry.driverId,
      amount: entry.totalAmount.toNumber(),
      tripsCount: entry.tripIds.length,
    });
  }

  const sumOfDriverAmounts = items.reduce(
    (sum, item) => sum.plus(item.amount.toString()),
    new Prisma.Decimal(0)
  );
  if (!sumOfDriverAmounts.equals(batchTotal)) {
    throw new BadRequestError('Driver totals do not sum to batch total');
  }
  const totalAmount = batchTotal.toNumber();
  const allTripIds = pendingTrips.map((t) => t.id);

  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const batchNumber = `PO-${dateStr}-${randomSuffix}`;

  const { batch: createdBatch, created } = await host.repository.createPayoutBatch({
    batchNumber,
    settledByAdminId: adminId,
    idempotencyKey: trimmedKey,
    notes: dto.notes?.trim() || null,
    totalAmount,
    tripsCount: allTripIds.length,
    driversCount: items.length,
    tripIds: allTripIds,
    items,
  });

  if (!created) return mapBatchToResponseDto(createdBatch);

  logger.info(
    {
      audit: true,
      event: 'DRIVER_PAYOUT_BATCH_SETTLED',
      batchId: createdBatch.id,
      batchNumber: createdBatch.batchNumber,
      adminId,
      totalAmount,
      tripsCount: allTripIds.length,
      driversCount: items.length,
      idempotencyKey: trimmedKey,
    },
    'Driver wallet payout batch settled successfully'
  );

  await Promise.all(createdBatch.items.map(({ driverId, amount }) =>
    notifyDriverPayoutSettlement(
      host.notificationService, createdBatch.id, driverId, new Prisma.Decimal(amount).toFixed(2)
    )
  ));

  return mapBatchToResponseDto(createdBatch);
}

export function mapBatchToResponseDto(
  batch: DriverPayoutBatchWithRelations
): DriverPayoutBatchResponseDto {
  return {
    id: batch.id,
    batchNumber: batch.batchNumber,
    settledByAdminId: batch.settledByAdminId,
    totalAmount: Number(batch.totalAmount),
    tripsCount: batch.tripsCount,
    driversCount: batch.driversCount,
    idempotencyKey: batch.idempotencyKey,
    notes: batch.notes,
    settledAt: batch.settledAt,
    createdAt: batch.createdAt,
    updatedAt: batch.updatedAt,
    items: (batch.items || []).map((item) => ({
      id: item.id,
      payoutBatchId: item.payoutBatchId,
      driverId: item.driverId,
      driverCode: item.driver?.driverCode,
      driverName: item.driver?.fullName,
      amount: Number(item.amount),
      tripsCount: item.tripsCount,
      createdAt: item.createdAt,
    })),
    trips: batch.trips?.map((t) => ({
      id: t.id,
      code: t.code,
      walletCreditAmount: Number(t.walletCreditAmount ?? 0),
      driverId: t.driverId,
    })),
  };
}

// fetch driver bank verification details
export async function fetchDriverBankDetails(
  host: PayoutBankServiceHost,
  driverId: string
): Promise<AdminDriverBankDetailsDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) throw new NotFoundError('Driver', driverId);

  const bank = await host.repository.findBankAccountByDriverId(driverId);
  if (!bank?.accountHolderName || !bank.accountNumber || !bank.ifscCode) {
    throw new NotFoundError('Bank details', driverId);
  }

  return toAdminBankDetailsDto(host, driver, bank);
}

// review driver bank verification status
export async function executeDriverBankReview(
  host: PayoutBankServiceHost,
  driverId: string,
  dto: ReviewDriverBankDto
): Promise<AdminDriverBankDetailsDto> {
  const driver = await host.repository.findById(driverId);
  if (!driver) throw new NotFoundError('Driver', driverId);

  const existing = await host.repository.findBankAccountByDriverId(driverId);
  if (!existing?.accountHolderName || !existing.accountNumber || !existing.ifscCode) {
    throw new NotFoundError('Bank details', driverId);
  }

  const reviewedAt = new Date();
  let persistence: {
    verificationStatus: ReviewDriverBankDto['status'];
    rejectedFields: AdminDriverBankRejectedField[];
    rejectionReason: string | null;
    fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
    reviewedAt: Date | null;
  };

  if (dto.status === 'APPROVED' || dto.status === 'UNDER_REVIEW') {
    persistence = {
      verificationStatus: dto.status,
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt,
    };
  } else {
    const rejectedFields = [...(dto.rejectedFields ?? [])] as AdminDriverBankRejectedField[];
    const fieldRejectionReasons = buildFieldRejectionReasons(
      rejectedFields,
      dto.fieldRejectionReasons ?? null,
      dto.rejectionReason ?? null
    );
    const rejectionReason =
      dto.rejectionReason?.trim() ||
      rejectedFields.map((field) => `${field}: ${fieldRejectionReasons[field]}`).join('; ');

    persistence = {
      verificationStatus: 'REJECTED',
      rejectedFields,
      rejectionReason,
      fieldRejectionReasons,
      reviewedAt,
    };
  }

  const updated = await host.repository.updateBankVerification(driverId, persistence);

  if (dto.status === 'APPROVED' || dto.status === 'REJECTED') {
    try {
      await host.repository.reviewBankDocument(
        driverId,
        {
          status:
            dto.status === 'APPROVED'
              ? DriverDocumentStatus.APPROVED
              : DriverDocumentStatus.REJECTED,
          rejectionReason:
            dto.status === 'REJECTED'
              ? dto.rejectionReason?.trim() ||
                (dto.rejectedFields?.includes('PASSBOOK')
                  ? dto.fieldRejectionReasons?.PASSBOOK ?? 'Passbook rejected during bank review'
                  : 'Bank details rejected')
              : null,
        },
        { syncBankAccount: false }
      );
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw error;
    }
  }

  logger.info(
    {
      audit: true,
      event: 'DRIVER_BANK_VERIFICATION_REVIEWED',
      driverId,
      driverCode: driver.driverCode,
      verificationStatus: updated.verificationStatus,
      rejectedFields: updated.rejectedFields,
    },
    'Driver bank details verification reviewed by administrator'
  );

  if (updated.verificationStatus === 'REJECTED') {
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Bank Account Rejected',
      body: `Your bank account verification was rejected: ${updated.rejectionReason ?? 'Please update your bank details.'}`,
      data: {
        type: 'BANK_REJECTED',
        reason: updated.rejectionReason ?? '',
        rejectedFields: (updated.rejectedFields ?? []).join(','),
      },
    });
  }

  return toAdminBankDetailsDto(host, driver, updated);
}

function buildFieldRejectionReasons(
  rejectedFields: AdminDriverBankRejectedField[],
  fieldReasons: AdminDriverBankFieldRejectionReasons | null,
  overallReason: string | null
): AdminDriverBankFieldRejectionReasons {
  const overall = overallReason?.trim() || null;
  const result: AdminDriverBankFieldRejectionReasons = {};
  for (const field of rejectedFields) {
    const specific = fieldReasons?.[field]?.trim();
    result[field] = specific && specific.length >= 3 ? specific : (overall as string);
  }
  return result;
}

async function toAdminBankDetailsDto(
  host: PayoutBankServiceHost,
  driver: AdminDriverEntity,
  bank: AdminDriverBankAccountRecord
): Promise<AdminDriverBankDetailsDto> {
  const documents = await host.repository.findDocumentsByDriverId(driver.id);
  const passbook = documents.find(
    (document) =>
      String(document.documentType) === 'PASSBOOK' &&
      document.side === DriverDocumentSide.SINGLE &&
      document.status !== DriverDocumentStatus.PENDING_UPLOAD
  );
  const passbookImageUrl = passbook?.objectKey
    ? await host.safeGetDownloadUrl(passbook.objectKey)
    : null;
  const isRejected = bank.verificationStatus === 'REJECTED';

  return {
    driverId: driver.id,
    driverCode: driver.driverCode,
    fullName: driver.fullName,
    accountHolderName: bank.accountHolderName!,
    accountNumber: bank.accountNumber!,
    ifscCode: bank.ifscCode!,
    passbookImageUrl,
    passbookDocumentStatus: passbook?.status ?? null,
    verificationStatus: bank.verificationStatus,
    rejectedFields: isRejected ? bank.rejectedFields : [],
    rejectionReason: isRejected ? bank.rejectionReason : null,
    fieldRejectionReasons: isRejected ? bank.fieldRejectionReasons : null,
    reviewedAt: bank.reviewedAt ? bank.reviewedAt.toISOString() : null,
    updatedAt: bank.updatedAt.toISOString(),
  };
}
