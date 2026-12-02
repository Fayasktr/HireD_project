import { resolveScheduleWindow } from '@shared/utils/schedule-date.util';
import type {
  AdminOrderProps,
  OrderCategoryDetailsDto,
  OrderCustomChecklistItemDto,
  OrderDraftVehicleDataDto,
  OrderSource,
  OrderVehicleSummaryDto,
} from '../types/admin-orders.analytics.types';
import { AdminOrderDetailTripDto } from '../types/admin-orders.triage.types';
import {
  flattenOrderChildren,
  flattenTripChildren,
  NestedOrderChildren,
} from './order-nested.helpers';

type FlatOrder = ReturnType<typeof flattenOrderChildren>;
type FlatTrip = ReturnType<typeof flattenTripChildren>;

export type OrderCategoryRecordFields = NestedOrderChildren & {
  id: string;
  code: string;
  companyId: string | null;
  entityType?: 'B2B' | 'B2C' | string | null;
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C' | string | null;
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  workType?: string | null;
  customChecklistConfig?: unknown;
  source: string;
  pickupRegionId?: string | null;
  notes?: string | null;
  deliveryOtp?: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  isCreditHeld?: boolean | null;
  creditHeldReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toOrderVehicleSummary(
  v?: {
    id?: string | null;
    vehicleType?: string | null;
    fuelType?: string | null;
    transmission?: string | null;
    registrationNumber?: string | null;
    makeAndModel?: string | null;
  } | null,
): OrderVehicleSummaryDto | null {
  if (!v) return null;
  return {
    ...(v.id ? { id: v.id } : {}),
    vehicleType: v.vehicleType ?? '',
    fuelType: v.fuelType ?? '',
    ...(v.transmission ? { transmission: v.transmission } : {}),
    vehicleNumber: v.registrationNumber ?? '',
    makeAndModel: v.makeAndModel ?? '',
  };
}

function normalizeChecklistConfig(raw: unknown): OrderCustomChecklistItemDto[] | null {
  if (!Array.isArray(raw)) return null;
  const items: OrderCustomChecklistItemDto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.label !== 'string') continue;
    items.push({
      ...(typeof rec.id === 'string' && rec.id ? { id: rec.id } : {}),
      label: rec.label,
      ...(typeof rec.type === 'string' ? { type: rec.type } : {}),
      required: Boolean(rec.required),
    });
  }
  return items;
}

function toIsoOrNull(val: Date | null | undefined): string | null {
  return val ? val.toISOString() : null;
}

export function buildOrderCategoryDetails(input: {
  record: OrderCategoryRecordFields;
  flat: FlatOrder;
  primaryVehicle: OrderVehicleSummaryDto | null;
  secondaryVehicle: OrderVehicleSummaryDto | null;
  reportingAt: Date | null;
  tripFlat?: FlatTrip | null;
}): OrderCategoryDetailsDto {
  const { record, flat, primaryVehicle, secondaryVehicle, reportingAt, tripFlat } = input;
  const entityType = (record.entityType === 'B2C' ? 'B2C' : 'B2B') as 'B2B' | 'B2C';
  const category = (record.category ?? 'DELIVERY') as OrderCategoryDetailsDto['category'];
  const b2cType = (record.b2cType ?? null) as 'ONE_WAY' | 'ROUND_TRIP' | null;
  const otpRequired = record.otpRequired ?? true;
  const yardRuleRequired = record.yardRuleRequired ?? (category !== 'OTHER_WORKS' && entityType !== 'B2C');
  const reportingIso = toIsoOrNull(reportingAt);
  const receiverName = flat.contactName || '';
  const receiverPhone = flat.contactPhone || '';
  const receiverEmail = flat.contactEmail ?? null;
  const additionalPhones = flat.additionalPhones ?? [];

  const details: OrderCategoryDetailsDto = {
    category,
    entityType,
    b2cType,
    otpRequired,
    yardRuleRequired,
  };

  if (entityType === 'B2C' || category === 'B2C') {
    const b2c = tripFlat?.b2cDetail;
    details.b2cDetails = {
      b2cType: b2cType ?? 'ONE_WAY',
      customerName: b2c?.customerName || receiverName,
      customerPhone: b2c?.customerPhone || receiverPhone,
      customerEmail: b2c?.customerEmail ?? receiverEmail,
      extraContactPhone: b2c?.extraContactPhone ?? additionalPhones[0] ?? null,
      additionalPhones,
      b2cLinkOtp: tripFlat?.b2cLinkOtp ?? record.b2cLinkOtp ?? record.deliveryOtp ?? null,
      ...(b2c ? {
        trackingToken: b2c.trackingToken,
        packageId: b2c.packageId,
        packageName: b2c.packageName,
        customerRating: b2c.customerRating,
        customerFeedback: b2c.customerFeedback,
      } : {}),
    };
    return details;
  }

  switch (category) {
    case 'RETURN':
      details.returnDetails = {
        collectionPointAddress: flat.pickupAddress || '',
        collectionPointShortName: flat.pickupShortName ?? null,
        yardAddress: flat.dropAddress || '',
        yardShortName: flat.dropShortName ?? null,
        yardRuleRequired,
        reportingAt: reportingIso,
        yardReceiverName: receiverName,
        yardReceiverPhone: receiverPhone,
        yardReceiverEmail: receiverEmail,
        additionalPhones,
        yardReceiverOtp: tripFlat?.yardReceiverOtp ?? record.yardReceiverOtp ?? record.deliveryOtp ?? null,
      };
      break;

    case 'VEHICLE_CHANGE': {
      const checklist = tripFlat?.handoverChecklist ?? null;
      details.vehicleChangeDetails = {
        primaryVehicle,
        secondaryVehicle,
        yardRuleRequired,
        reportingAt: reportingIso,
        receiverName,
        receiverPhone,
        receiverEmail,
        additionalPhones,
        ...(tripFlat ? {
          handoverChecklist: checklist,
          keyHandoverConfirmed: Boolean(checklist?.keyHandoverConfirmed),
          primaryVehiclePhotos: tripFlat.vehiclePhotos,
          secondaryVehiclePhotos: tripFlat.secondaryVehiclePhotos,
        } : {}),
      };
      break;
    }

    case 'OTHER_WORKS':
      details.otherWorksDetails = {
        workType: record.workType ?? null,
        otpRequired,
        yardRuleRequired,
        reportingAt: reportingIso,
        customChecklistConfig: normalizeChecklistConfig(record.customChecklistConfig),
        ...(tripFlat ? { customChecklistItems: tripFlat.customChecklistItems } : {}),
        receiverName,
        receiverPhone,
        receiverEmail,
        additionalPhones,
      };
      break;

    case 'DELIVERY':
    default:
      details.deliveryDetails = {
        yardRuleRequired,
        reportingAt: reportingIso,
        receiverName,
        receiverPhone,
        receiverEmail,
        additionalPhones,
        deliveryOtp: tripFlat?.dropOtp ?? record.deliveryOtp ?? null,
      };
      break;
  }

  return details;
}

export function buildBaseOrderPropsFromRecord(
  record: OrderCategoryRecordFields,
  flat: FlatOrder,
  status: AdminOrderProps['status'],
  tripFlat?: FlatTrip | null,
): AdminOrderProps {
  const entityType = (record.entityType === 'B2C' ? 'B2C' : 'B2B') as 'B2B' | 'B2C';
  const category = (record.category ?? 'DELIVERY') as NonNullable<AdminOrderProps['category']>;
  const yardRuleRequired = record.yardRuleRequired ?? (category !== 'OTHER_WORKS' && entityType !== 'B2C');
  const schedule = resolveScheduleWindow({
    scheduledStartAt: flat.scheduledStartAt,
    scheduledEndAt: flat.scheduledEndAt,
    scheduledAt: flat.scheduledAt,
    reportingAt: flat.reportingAt,
    etaMinutes: flat.etaMinutes,
  });
  const reportingAt = flat.reportingAt
    ? new Date(flat.reportingAt)
    : yardRuleRequired
      ? schedule.reportingAt
      : null;

  const primaryVehicle = toOrderVehicleSummary(flat.vehicle);
  const secondaryVehicle = toOrderVehicleSummary(flat.secondaryVehicle);
  const customChecklistConfig = normalizeChecklistConfig(record.customChecklistConfig);

  return {
    id: record.id,
    code: record.code,
    status,
    source: record.source as OrderSource,
    companyId: record.companyId || '',
    entityType,
    category,
    b2cType: (record.b2cType ?? null) as AdminOrderProps['b2cType'],
    otpRequired: record.otpRequired ?? true,
    yardRuleRequired,
    workType: record.workType ?? null,
    customChecklistConfig,
    pickupRegionId: record.pickupRegionId ?? null,
    pickupAddress: flat.pickupAddress || '',
    pickupShortName: flat.pickupShortName ?? null,
    pickupLatitude: flat.pickupLatitude ?? 0,
    pickupLongitude: flat.pickupLongitude ?? 0,
    dropAddress: flat.dropAddress || '',
    dropShortName: flat.dropShortName ?? null,
    dropLatitude: flat.dropLatitude ?? 0,
    dropLongitude: flat.dropLongitude ?? 0,
    scheduledAt: flat.scheduledAt ?? new Date(),
    scheduledStartAt: schedule.scheduledStartAt,
    scheduledEndAt: schedule.scheduledEndAt,
    reportingAt,
    vehicleId: flat.vehicleId,
    vehicle: primaryVehicle,
    secondaryVehicleId: flat.secondaryVehicleId,
    secondaryVehicle,
    draftVehicleData: (flat.draftVehicleData as OrderDraftVehicleDataDto | null) ?? null,
    vehicleNeeded: flat.vehicleNeeded || '',
    automatic: flat.automatic,
    isElectric: flat.isElectric,
    contactName: flat.contactName || '',
    contactPhone: flat.contactPhone || '',
    additionalPhones: flat.additionalPhones,
    contactEmail: flat.contactEmail,
    notes: record.notes ?? null,
    distanceKm: flat.distanceKm,
    etaMinutes: flat.etaMinutes,
    amount: flat.amount,
    estimatedAmount: flat.estimatedAmount,
    fareConfirmedAt: flat.fareConfirmedAt,
    fareConfirmedBy: flat.fareConfirmedBy,
    fareAdjustmentNote: flat.fareAdjustmentNote,
    deliveryOtp: record.deliveryOtp ?? null,
    yardReceiverOtp: record.yardReceiverOtp ?? null,
    b2cLinkOtp: record.b2cLinkOtp ?? null,
    rejectionReason: flat.rejectionReason,
    rejectionNotedAt: flat.rejectionNotedAt,
    isCreditHeld: record.isCreditHeld ?? false,
    creditHeldReason: record.creditHeldReason ?? null,
    categoryDetails: buildOrderCategoryDetails({
      record,
      flat,
      primaryVehicle,
      secondaryVehicle,
      reportingAt,
      tripFlat,
    }),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function buildDetailTripDto(input: {
  trip: {
    id: string;
    code: string;
    status: string;
    driverId: string;
    scheduledAt: Date;
    notes?: string | null;
    route?: { vehicleNeeded?: string | null } | null;
  };
  tripFlat: FlatTrip | null;
  driverFlat: { fullName: string; phone: string } | null;
  primaryVehicleNumber: string | null;
  secondaryVehicleNumber: string | null;
}): AdminOrderDetailTripDto {
  const { trip, tripFlat, driverFlat, primaryVehicleNumber, secondaryVehicleNumber } = input;
  return {
    id: trip.id,
    code: trip.code,
    status: trip.status,
    driverId: trip.driverId,
    driverName: driverFlat?.fullName ?? '',
    driverPhone: driverFlat?.phone ?? '',
    vehicleNumber: primaryVehicleNumber,
    secondaryVehicleNumber,
    vehicleNeeded: trip.route?.vehicleNeeded ?? null,
    scheduledAt: trip.scheduledAt.toISOString(),
    startedAt: tripFlat?.startedAt ? tripFlat.startedAt.toISOString() : null,
    completedAt: tripFlat?.completedAt ? tripFlat.completedAt.toISOString() : null,
    notes: trip.notes ?? null,
    dropOtp: tripFlat?.dropOtp ?? null,
    yardReceiverOtp: tripFlat?.yardReceiverOtp ?? null,
    b2cLinkOtp: tripFlat?.b2cLinkOtp ?? null,
    vehiclePhotos: tripFlat?.vehiclePhotos ?? null,
    secondaryVehiclePhotos: tripFlat?.secondaryVehiclePhotos ?? null,
    handoverChecklist: tripFlat?.handoverChecklist ?? null,
    customChecklistItems: tripFlat?.customChecklistItems ?? null,
    startOdometerReading: tripFlat?.startOdometerReading ?? null,
    endOdometerReading: tripFlat?.endOdometerReading ?? null,
    odometerDistanceKm: tripFlat?.odometerDistanceKm ?? null,
    gpsDistanceKm: tripFlat?.gpsDistanceKm ?? null,
    discrepancyPercent: tripFlat?.discrepancyPercent ?? null,
    outcome: tripFlat?.outcome ?? null,
    b2cDetail: tripFlat?.b2cDetail ?? null,
  };
}
