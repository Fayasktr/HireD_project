import { LiveTripCategoryViewDto, LiveTripCommercialDto, LiveTripRecord } from '../types/admin-telemetry.types.js';

export const TRIP_EDIT_LOCK_MESSAGE = 'Completed or cancelled trips cannot be edited';

const EDITABLE_TRIP_STATUSES = new Set([
  'ASSIGNED',
  'DRIVER_REACHED_PICKUP',
  'ONGOING',
  'DRIVER_REACHED_DESTINATION',
  'ISSUE_IN_BETWEEN_TRIP',
]);

// build category-specific detail view for staff trip drawer
export function buildTripCategoryView(record: LiveTripRecord): LiveTripCategoryViewDto {
  const category = record.category ?? 'DELIVERY';
  const entityType = record.entityType ?? 'B2B';
  const otpRequired = record.otpRequired ?? true;

  const view: LiveTripCategoryViewDto = {
    category,
    entityType,
    b2cType: record.b2cType ?? null,
    otpRequired,
  };

  if (category === 'RETURN') {
    view.returnDetails = {
      collectionPointAddress: record.pickupAddress,
      collectionPointEtaMinutes: record.etaMinutes,
      collectionPointArrivedAt: record.startedAt ? new Date(record.startedAt).toISOString() : null,
      yardAddress: record.dropAddress,
      yardReceiverName: record.contactName || null,
      yardReceiverPhone: record.contactPhone || null,
      yardReceiverOtp: record.yardReceiverOtp ?? record.dropOtp ?? null,
    };
  }

  if (category === 'VEHICLE_CHANGE') {
    const checklist = (record.handoverChecklist as Record<string, unknown> | null) ?? null;
    view.vehicleChangeDetails = {
      primaryVehiclePhotos: record.vehiclePhotos ?? null,
      secondaryVehiclePhotos: record.secondaryVehiclePhotos ?? null,
      handoverChecklist: checklist,
      keyHandoverConfirmed: Boolean(checklist?.keyHandoverConfirmed),
    };
  }

  if (category === 'OTHER_WORKS') {
    view.otherWorksDetails = {
      customChecklistConfig: record.customChecklistConfig ?? null,
      customChecklistItems: record.customChecklistItems ?? null,
      otpRequired,
    };
  }

  if (entityType === 'B2C' || category === 'B2C') {
    view.b2cDetails = {
      b2cType: record.b2cType ?? 'ONE_WAY',
      customerName: record.b2cDetail?.customerName ?? record.contactName ?? null,
      customerPhone: record.b2cDetail?.customerPhone ?? record.contactPhone ?? null,
      customerEmail: record.b2cDetail?.customerEmail ?? null,
      extraContactPhone: record.b2cDetail?.extraContactPhone ?? null,
      trackingToken: record.b2cDetail?.trackingToken ?? null,
      b2cLinkOtp: record.b2cLinkOtp ?? record.dropOtp ?? null,
    };
  }

  return view;
}

// resolve editability state for pre-start and active trips
export function resolveTripEditLock(status: string): { isEditable: boolean; editLockReason: string | null } {
  if (EDITABLE_TRIP_STATUSES.has(status)) {
    return { isEditable: true, editLockReason: null };
  }
  return { isEditable: false, editLockReason: TRIP_EDIT_LOCK_MESSAGE };
}

// hide price details from operations executive role
export function mapCommercialForViewer(
  record: LiveTripRecord,
  viewerRole?: string,
): LiveTripCommercialDto | null {
  if (viewerRole === 'OPERATIONS_EXECUTIVE') {
    return null;
  }
  if (!record.commercial) {
    return null;
  }
  const toNum = (v: unknown): number | null => {
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };
  return {
    tripAmount: toNum(record.commercial.tripAmount),
    driverSplitPercent: toNum(record.commercial.driverSplitPercent),
    companySplitPercent: toNum(record.commercial.companySplitPercent),
    walletCreditAmount: toNum(record.commercial.walletCreditAmount),
    payoutStatus: record.commercial.payoutStatus ?? null,
    payoutHoldStatus: record.commercial.payoutHoldStatus ?? 'NONE',
    ...(record.commercial.appliedDriverType !== undefined
      ? { appliedDriverType: record.commercial.appliedDriverType }
      : {}),
  };
}
