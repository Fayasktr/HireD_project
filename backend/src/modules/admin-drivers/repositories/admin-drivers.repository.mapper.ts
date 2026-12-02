import type { Prisma } from '@prisma/client';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  AdminDriverBankAccountRecord,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  ImpactedUpcomingTripDto,
  DriverPayoutBatchWithRelations,
} from '../types/admin-drivers.types';
import {
  normalizeFieldRejectionReasons,
  normalizeRejectedFields,
} from '@shared/driver-bank/index';

export const DRIVER_TIME_ZONE = 'Asia/Kolkata';
const driverDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DRIVER_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function toDriverCalendarDate(value: Date): string {
  const parts = driverDateFormatter.formatToParts(value);
  const part = (type: 'year' | 'month' | 'day'): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export const DRIVER_VEHICLE_CAPABILITIES = new Set(['CAR', 'PICKUP', 'VAN', 'TRAVELLER']);
export const SYNTHETIC_EMAIL_SUFFIX = '@noemail.hired.internal';

export function toSyntheticEmail(phone: string): string {
  return `${phone.replace(/\D/g, '')}${SYNTHETIC_EMAIL_SUFFIX}`;
}

export function resolveStoredEmail(email: string | null | undefined, phone: string): string {
  if (email && email.trim().length > 0) return email.trim().toLowerCase();
  return toSyntheticEmail(phone);
}

export function mapApiEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  return email.endsWith(SYNTHETIC_EMAIL_SUFFIX) ? null : email;
}

export function toVehicleTypes(vehicleType: string | null | undefined): string[] {
  if (!vehicleType) return [];
  const normalized = vehicleType.trim().toUpperCase();
  return DRIVER_VEHICLE_CAPABILITIES.has(normalized) ? [normalized] : [];
}

export function fromVehicleTypes(vehicleTypes: string[] | null | undefined): string | null {
  return vehicleTypes?.[0] ?? null;
}

export const driverUserInclude = {
  user: {
    select: {
      fullName: true,
      email: true,
      phone: true,
      passwordHash: true,
    },
  },
} as const;

export const driverPreferredZonesInclude = {
  region: { select: { name: true } },
  assignedRegions: {
    select: { region: { select: { name: true } } },
    orderBy: { region: { name: 'asc' } },
  },
} satisfies Prisma.DriverInclude;

export function mapDriverPreferredZones(record: {
  region?: { name: string } | null;
  assignedRegions?: { region: { name: string } }[];
}): string[] {
  if (!record.assignedRegions?.length) return [];

  const names = record.assignedRegions.map(({ region }) => region.name);
  if (record.region) names.unshift(record.region.name);
  return [...new Set(names)];
}

export const driverNameSelect = {
  id: true,
  driverCode: true,
  user: { select: { fullName: true } },
} as const;

export function mapToDriverEntity(record: any): AdminDriverEntity {
  return new AdminDriverEntity({
    id: record.id,
    driverCode: record.driverCode,
    fullName: record.user?.fullName ?? '',
    email: mapApiEmail(record.user?.email),
    phone: record.user?.phone ?? '',
    passwordHash: record.user?.passwordHash ?? '',
    zone: record.zone,
    regionId: record.regionId ?? null,
    pincode: record.pincode,
    locality: record.locality,
    vehicleType: fromVehicleTypes(record.vehicleTypes),
    vehicleTypes: Array.isArray(record.vehicleTypes) ? record.vehicleTypes : [],
    vehicleNumber: null,
    vehicleModel: null,
    profileImageUrl: record.profileImageUrl ?? null,
    status: record.status as DriverStatus,
    verificationStage: record.verificationStage,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export function mapToDriverDocumentEntity(record: any): AdminDriverDocumentEntity {
  return new AdminDriverDocumentEntity({
    id: record.id,
    driverId: record.driverId,
    documentType: record.documentType as DriverDocumentType,
    side: record.side as DriverDocumentSide,
    objectKey: record.objectKey,
    originalFileName: record.originalFileName,
    contentType: record.contentType,
    sizeBytes: record.sizeBytes,
    status: record.status as DriverDocumentStatus,
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt,
    rejectionReason: record.rejectionReason,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export function mapUpcomingTripRecord(r: any): ImpactedUpcomingTripDto {
  return {
    tripId: r.id,
    tripCode: r.code,
    scheduledAt: r.scheduledAt,
    pickupAddress: r.route?.pickupAddress ?? '',
    dropAddress: r.route?.dropAddress ?? '',
    company: r.company,
    etaMinutes: r.route?.etaMinutes ?? 0,
    distanceKm: Number(r.route?.distanceKm ?? 0),
    vehicleNeeded: r.route?.vehicleNeeded ?? null,
  };
}

export function mapDriverNameRecord(
  driver: any
): { id: string; fullName: string; driverCode: string } | undefined {
  if (!driver) return undefined;
  return {
    id: driver.id,
    fullName: driver.user?.fullName ?? '',
    driverCode: driver.driverCode,
  };
}

export function mapPayoutBatchRecord(record: any): DriverPayoutBatchWithRelations {
  return {
    id: record.id,
    batchNumber: record.batchNumber,
    settledByAdminId: record.settledByAdminId,
    totalAmount: record.totalAmount,
    tripsCount: record.tripsCount,
    driversCount: record.driversCount,
    idempotencyKey: record.idempotencyKey,
    notes: record.notes,
    settledAt: record.settledAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    items: (record.items || []).map((item: any) => ({
      id: item.id,
      payoutBatchId: item.payoutBatchId,
      driverId: item.driverId,
      amount: item.amount,
      tripsCount: item.tripsCount,
      createdAt: item.createdAt,
      driver: mapDriverNameRecord(item.driver),
    })),
    trips: (record.tripCommercials || []).map((commercial: any) => ({
      id: commercial.trip?.id ?? commercial.tripId,
      code: commercial.trip?.code,
      walletCreditAmount: commercial.walletCreditAmount,
      driverId: commercial.trip?.driverId,
    })),
  };
}

export function mapBankAccountRecord(record: any): AdminDriverBankAccountRecord {
  return {
    driverId: record.driverId,
    accountHolderName: record.accountHolderName ?? null,
    accountNumber: record.accountNumber ?? null,
    ifscCode: record.ifscCode ?? null,
    verificationStatus: record.verificationStatus,
    rejectedFields: normalizeRejectedFields(
      record.rejectedFields
    ) as AdminDriverBankAccountRecord['rejectedFields'],
    rejectionReason: record.rejectionReason ?? null,
    fieldRejectionReasons: normalizeFieldRejectionReasons(
      record.fieldRejectionReasons
    ) as AdminDriverBankAccountRecord['fieldRejectionReasons'],
    reviewedAt: record.reviewedAt ?? null,
    updatedAt: record.updatedAt,
  };
}
