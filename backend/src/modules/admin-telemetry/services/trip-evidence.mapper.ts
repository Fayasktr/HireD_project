import type { PrivateObjectStorage } from '@/shared/storage/private-object-storage.js';
import { logger } from '@/shared/utils/logger.util.js';
import type {
  DecimalLike,
  LiveTripClosureDto,
  LiveTripEvidenceDto,
  LiveTripExpenseDto,
  LiveTripPayoutSnapshotDto,
  LiveTripRecord,
  LiveTripReviewDto,
  TripChecklistEvidenceItemDto,
  TripProofPhotoDto,
  TripVehicleAnglesProofDto,
} from '../types/admin-telemetry.types.js';

function toNum(val: DecimalLike | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isNaN(val) ? null : val;
  if (typeof val === 'string') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof val.toNumber === 'function') return val.toNumber();
  if (typeof val.toString === 'function') {
    const parsed = Number(val.toString());
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export async function resolvePhotoViewUrl(
  key: string | null | undefined,
  storage?: PrivateObjectStorage,
): Promise<string | null> {
  if (!key || !key.trim()) return null;
  if (/^https?:\/\//i.test(key)) return key;
  if (!storage) return null;
  try {
    const res = await storage.createDownloadUrl(key);
    return res?.viewUrl ?? null;
  } catch (err) {
    logger.warn(
      { key, err: err instanceof Error ? err.message : String(err) },
      'Failed to resolve presigned viewUrl for trip evidence key',
    );
    return null;
  }
}

async function resolvePhoto(
  key: string | null | undefined,
  storage?: PrivateObjectStorage,
): Promise<TripProofPhotoDto | null> {
  if (!key || !key.trim()) return null;
  const viewUrl = await resolvePhotoViewUrl(key, storage);
  return { key, viewUrl };
}

async function resolveVehiclePhotos(
  raw: unknown,
  storage?: PrivateObjectStorage,
): Promise<TripVehicleAnglesProofDto | TripProofPhotoDto[] | null> {
  if (!raw) return null;

  if (Array.isArray(raw)) {
    const resolved = await Promise.all(
      raw
        .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
        .map((k) => resolvePhoto(k, storage)),
    );
    return resolved.filter((p): p is TripProofPhotoDto => p !== null);
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const angles = ['front', 'back', 'left', 'right'] as const;
    const result: TripVehicleAnglesProofDto = {};
    let hasAny = false;
    await Promise.all(
      angles.map(async (angle) => {
        const val = obj[angle];
        if (typeof val === 'string' && val.trim()) {
          result[angle] = await resolvePhoto(val, storage);
          hasAny = true;
        }
      }),
    );
    return hasAny ? result : null;
  }

  return null;
}

async function resolveChecklistItems(
  record: LiveTripRecord,
  canViewChecklistPhotos: boolean,
  storage?: PrivateObjectStorage,
): Promise<TripChecklistEvidenceItemDto[] | null> {
  if (!Array.isArray(record.customChecklistItems)) return null;

  const evidencePrefix = `trip-evidence/${record.driverId}/${record.id}/`;
  const canResolvePhotos = canViewChecklistPhotos && record.category === 'OTHER_WORKS' && record.entityType !== 'B2C';
  const items = record.customChecklistItems as Array<Partial<TripChecklistEvidenceItemDto> & { photoPath?: unknown }>;
  return Promise.all(items.filter((item): item is TripChecklistEvidenceItemDto & { photoPath?: unknown } => (
    typeof item?.id === 'string' && typeof item.label === 'string' && typeof item.completed === 'boolean'
  )).map(async (item) => {
    const key = typeof item.photoPath === 'string' ? item.photoPath.trim() : '';
    const photo = canResolvePhotos && key.startsWith(evidencePrefix) ? await resolvePhoto(key, storage) : null;
    return { ...item, photo: photo ?? undefined };
  }));
}

export async function buildTripEvidenceDto(
  record: LiveTripRecord,
  canViewChecklistPhotos: boolean,
  storage?: PrivateObjectStorage,
): Promise<LiveTripEvidenceDto> {
  const startOdoKey = record.startOdometerPhotoPath ?? record.odometerVerification?.startOdometerPhotoKey ?? null;
  const endOdoKey = record.endOdometerPhotoPath ?? record.odometerVerification?.endOdometerPhotoKey ?? null;
  const rawBackdated = Array.isArray(record.backdatedEvidencePhotos)
    ? record.backdatedEvidencePhotos.filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
    : [];

  const [
    startSelfie,
    closeSelfie,
    startOdometerPhoto,
    endOdometerPhoto,
    startVehiclePhotos,
    closeVehiclePhotos,
    secondaryVehiclePhotos,
    backdatedEvidencePhotos,
    customChecklistItems,
  ] = await Promise.all([
    resolvePhoto(record.startSelfiePath, storage),
    resolvePhoto(record.closeSelfiePath, storage),
    resolvePhoto(startOdoKey, storage),
    resolvePhoto(endOdoKey, storage),
    resolveVehiclePhotos(record.vehiclePhotos, storage),
    resolveVehiclePhotos(record.closeVehiclePhotos, storage),
    resolveVehiclePhotos(record.secondaryVehiclePhotos, storage),
    Promise.all(rawBackdated.map((k) => resolvePhoto(k, storage))),
    resolveChecklistItems(record, canViewChecklistPhotos, storage),
  ]);

  const startLat = toNum(record.startLatitude);
  const startLng = toNum(record.startLongitude);
  const endLat = toNum(record.endLatitude);
  const endLng = toNum(record.endLongitude);

  return {
    startSelfie,
    closeSelfie,
    startOdometerReading:
      toNum(record.odometerVerification?.startOdometerReading) ?? toNum(record.startOdometerReading),
    startOdometerPhoto,
    endOdometerReading:
      toNum(record.odometerVerification?.endOdometerReading) ?? toNum(record.endOdometerReading),
    endOdometerPhoto,
    odometerDistanceKm:
      toNum(record.odometerVerification?.odometerDistanceKm) ?? toNum(record.odometerDistanceKm),
    gpsDistanceKm:
      toNum(record.odometerVerification?.gpsDistanceKm) ?? toNum(record.gpsDistanceKm),
    discrepancyPercent:
      toNum(record.odometerVerification?.discrepancyPercent) ?? toNum(record.discrepancyPercent),
    gpsSignalPoor: Boolean(record.gpsSignalPoor),
    driverExplanation:
      record.odometerVerification?.driverExplanation ?? record.driverExplanation ?? null,
    startVehiclePhotos,
    closeVehiclePhotos,
    secondaryVehiclePhotos,
    backdatedEvidencePhotos: backdatedEvidencePhotos.filter((p): p is TripProofPhotoDto => p !== null),
    handoverChecklist: (record.handoverChecklist as Record<string, unknown> | null) ?? null,
    customChecklistItems,
    startCoordinates: startLat !== null && startLng !== null ? { latitude: startLat, longitude: startLng } : null,
    endCoordinates: endLat !== null && endLng !== null ? { latitude: endLat, longitude: endLng } : null,
    startedAt: record.startedAt ? new Date(record.startedAt).toISOString() : null,
    completedAt: record.completedAt ? new Date(record.completedAt).toISOString() : null,
    endedAt: record.endedAt ? new Date(record.endedAt).toISOString() : null,
  };
}

export async function buildTripExpensesDto(
  record: LiveTripRecord,
  showPrices: boolean,
  storage?: PrivateObjectStorage,
): Promise<LiveTripExpenseDto[]> {
  if (!showPrices || !Array.isArray(record.expenses)) {
    return [];
  }
  return Promise.all(
    record.expenses.map(async (exp) => ({
      id: exp.id,
      type: exp.type,
      amount: toNum(exp.amount) ?? 0,
      description: exp.description ?? null,
      status: exp.status,
      approvedAmount: toNum(exp.approvedAmount),
      rejectionReason: exp.rejectionReason ?? null,
      receiptPath: exp.receiptPath ?? null,
      receiptViewUrl: await resolvePhotoViewUrl(exp.receiptPath, storage),
      createdAt: new Date(exp.createdAt).toISOString(),
      reviewedAt: exp.reviewedAt ? new Date(exp.reviewedAt).toISOString() : null,
    })),
  );
}

export function buildTripClosureDto(record: LiveTripRecord): LiveTripClosureDto | null {
  if (!record.closure) return null;
  return {
    outcome: record.closure.outcome ?? null,
    closedBy: record.closure.closedBy ?? null,
    closureNote: record.closure.closureNote ?? null,
    closureNotedAt: record.closure.closureNotedAt
      ? new Date(record.closure.closureNotedAt).toISOString()
      : null,
  };
}

export function buildTripPayoutSnapshotDto(
  record: LiveTripRecord,
  showPrices: boolean,
): LiveTripPayoutSnapshotDto | null {
  if (!showPrices || !record.payoutSnapshot) {
    return null;
  }
  const snap = record.payoutSnapshot;
  return {
    driverType: snap.driverType,
    distanceKm: toNum(snap.distanceKm) ?? 0,
    baseRate: toNum(snap.baseRate) ?? 0,
    applicablePercent: toNum(snap.applicablePercent) ?? 100,
    isAfterEightPm: snap.isAfterEightPm,
    calculatedAmount: toNum(snap.calculatedAmount) ?? 0,
    outsourcedAmount: toNum(snap.outsourcedAmount),
    isHeldForReview: snap.isHeldForReview,
    holdReason: snap.holdReason ?? null,
    releasedAt: snap.releasedAt ? new Date(snap.releasedAt).toISOString() : null,
  };
}

export function buildTripReviewDto(record: LiveTripRecord): LiveTripReviewDto | null {
  if (record.review) {
    return {
      rating: record.review.rating,
      comment: record.review.comment ?? null,
      createdAt: new Date(record.review.createdAt).toISOString(),
    };
  }
  if (record.b2cDetail?.customerRating != null) {
    return {
      rating: record.b2cDetail.customerRating,
      comment: record.b2cDetail.customerFeedback ?? null,
      createdAt: new Date(record.updatedAt).toISOString(),
    };
  }
  return null;
}
