import { BadRequestError } from '@shared/errors/app.error';
import { extractShortPlaceName } from '@shared/location/short-place-name.util';
import { TripCategory } from '@prisma/client';
import { VEHICLE_FUEL_TYPE_VALUES } from '@modules/company-vehicles/constants/company-vehicles.constants';
import {
  IRouteDistanceProvider,
  resolvePrimaryRouteMetrics,
} from '@shared/routing/route-distance.provider';
import { estimateTransit } from '@shared/utils/distance.util';
import { logger } from '@shared/utils/logger.util';
import {
  B2BTripCategory,
  CompanyTripRequestEntity,
  CreateCompanyTripRequestDto,
  CreateOrderRepoInput,
  CustomChecklistItem,
  DraftVehicleData,
  InlineVehicleInput,
  OrderSource,
  OrderStatus,
  SaveCompanyTripRequestDraftDto,
  UpdateCompanyTripRequestDto,
} from '../types/company-trip-requests.types';
import { createCompanyTripRequestSchema } from '../validations/company-trip-requests.validation';
import { ITripRequestSchedule } from './trip-request-schedule.service';

export interface ResolvedVehicleLike {
  id: string;
  vehicleType: string;
  transmission?: string | null;
  fuelType?: string | null;
}

export interface TransitMetricsInput {
  distance?: number;
  eta?: number;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropLatitude?: number;
  dropLongitude?: number;
}

// compute distance and eta estimate when coordinates are present
export function resolveTransitMetrics(dto: TransitMetricsInput): {
  distanceKm: number | null;
  etaMinutes: number | null;
} {
  let distanceKm: number | null = dto.distance ?? null;
  let etaMinutes: number | null = dto.eta ?? null;
  if (
    (distanceKm === null || etaMinutes === null) &&
    dto.pickupLatitude !== undefined &&
    dto.pickupLongitude !== undefined &&
    dto.dropLatitude !== undefined &&
    dto.dropLongitude !== undefined
  ) {
    const estimate = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );
    distanceKm ??= estimate.distanceKm;
    etaMinutes ??= estimate.etaMinutes;
  }
  return { distanceKm, etaMinutes };
}

// normalize category fields and enforce category defaults
export function normalizeCategoryFields(input: {
  category?: B2BTripCategory | string | null;
  secondaryVehicleId?: string | null;
  workType?: string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  customChecklistConfig?: CustomChecklistItem[] | null;
}) {
  const category = (input.category ?? TripCategory.DELIVERY) as B2BTripCategory;
  const secondaryVehicleId = category === TripCategory.VEHICLE_CHANGE ? (input.secondaryVehicleId ?? null) : null;
  const workType = category === TripCategory.OTHER_WORKS ? (input.workType?.trim() || null) : null;
  const otpRequired = category === TripCategory.OTHER_WORKS ? (input.otpRequired ?? true) : true;
  const yardRuleRequired = input.yardRuleRequired ?? (category !== TripCategory.OTHER_WORKS);
  const customChecklistConfig =
    category === TripCategory.OTHER_WORKS && input.customChecklistConfig?.length
      ? input.customChecklistConfig
      : null;

  return {
    category,
    secondaryVehicleId,
    workType,
    otpRequired,
    yardRuleRequired,
    customChecklistConfig,
  };
}

// build order input for new submitted trip request
export function buildCreateTripRequestInput(
  companyId: string,
  dto: CreateCompanyTripRequestDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date
): Omit<CreateOrderRepoInput, 'code'> {
  const { distanceKm, etaMinutes } = resolveTransitMetrics(dto);
  return {
    companyId,
    status: OrderStatus.RECEIVED,
    source: OrderSource.B2B_PORTAL,
    ...(dto.pickupRegionId !== undefined && { pickupRegionId: dto.pickupRegionId }),
    ...normalizeCategoryFields(dto),
    pickupAddress: dto.pickupAddress,
    pickupShortName: dto.pickupShortName?.trim() || extractShortPlaceName(dto.pickupAddress),
    pickupLatitude: dto.pickupLatitude,
    pickupLongitude: dto.pickupLongitude,
    dropAddress: dto.dropAddress,
    dropShortName: dto.dropShortName?.trim() || extractShortPlaceName(dto.dropAddress),
    dropLatitude: dto.dropLatitude,
    dropLongitude: dto.dropLongitude,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : (dto.vehicleType ?? null),
    automatic: vehicle ? vehicle.transmission === 'automatic' : (dto.automatic ?? false),
    isElectric: vehicle ? vehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC : (dto.isElectric ?? false),
    contactName: dto.contactName ?? null,
    contactPhone: dto.contactPhone ?? null,
    additionalPhones: dto.additionalPhones ?? [],
    contactEmail: dto.contactEmail ?? null,
    notes: dto.notes ?? dto.note ?? null,
    distanceKm,
    etaMinutes,
    estimatedAmount: dto.estimatedAmount ?? null,
  };
}

// check if partial inline draft vehicle has at least one populated field
function hasAnyInlineVehicleValue(v?: Partial<InlineVehicleInput> | null): boolean {
  if (!v) return false;
  return Boolean(
    v.makeAndModel ||
      v.registrationNumber ||
      v.vehicleType ||
      v.transmission ||
      v.fuelType
  );
}

// build compact draftVehicleData payload for unsubmitted drafts
export function buildDraftVehicleData(
  category: string,
  primary?: Partial<InlineVehicleInput> | null,
  secondary?: Partial<InlineVehicleInput> | null
): DraftVehicleData | null {
  const hasPrimary = hasAnyInlineVehicleValue(primary);
  const hasSecondary = category === TripCategory.VEHICLE_CHANGE && hasAnyInlineVehicleValue(secondary);
  if (!hasPrimary && !hasSecondary) return null;
  return {
    ...(hasPrimary && primary ? { primary } : {}),
    ...(hasSecondary && secondary ? { secondary } : {}),
  };
}

// build order input for new draft trip request
export function buildCreateDraftInput(
  companyId: string,
  dto: SaveCompanyTripRequestDraftDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date | null
): Omit<CreateOrderRepoInput, 'code'> {
  const category = dto.category ?? TripCategory.DELIVERY;
  const draftVehicleData = buildDraftVehicleData(category, dto.newVehicle, dto.newSecondaryVehicle);
  const previewVehicleType = vehicle
    ? vehicle.vehicleType.toLowerCase()
    : dto.newVehicle?.vehicleType ?? dto.vehicleType ?? null;
  const previewAutomatic = vehicle
    ? vehicle.transmission === 'automatic'
    : dto.newVehicle?.transmission
      ? dto.newVehicle.transmission === 'automatic'
      : dto.automatic ?? false;
  const previewElectric = vehicle
    ? vehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC
    : dto.newVehicle?.fuelType
      ? dto.newVehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC
      : dto.isElectric ?? false;

  return {
    companyId,
    status: OrderStatus.DRAFT,
    source: OrderSource.B2B_PORTAL,
    ...(dto.pickupRegionId !== undefined && { pickupRegionId: dto.pickupRegionId }),
    category,
    ...(dto.secondaryVehicleId !== undefined && { secondaryVehicleId: dto.secondaryVehicleId }),
    ...(dto.workType !== undefined && { workType: dto.workType?.trim() || null }),
    ...(dto.otpRequired !== undefined && dto.otpRequired !== null && { otpRequired: dto.otpRequired }),
    yardRuleRequired: dto.yardRuleRequired ?? (category !== TripCategory.OTHER_WORKS),
    ...(dto.customChecklistConfig !== undefined && { customChecklistConfig: dto.customChecklistConfig }),
    pickupAddress: dto.pickupAddress ?? null,
    pickupShortName: dto.pickupShortName?.trim() || extractShortPlaceName(dto.pickupAddress),
    pickupLatitude: dto.pickupLatitude ?? null,
    pickupLongitude: dto.pickupLongitude ?? null,
    dropAddress: dto.dropAddress ?? null,
    dropShortName: dto.dropShortName?.trim() || extractShortPlaceName(dto.dropAddress),
    dropLatitude: dto.dropLatitude ?? null,
    dropLongitude: dto.dropLongitude ?? null,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: previewVehicleType,
    automatic: previewAutomatic,
    isElectric: previewElectric,
    ...(draftVehicleData !== null && { draftVehicleData }),
    contactName: dto.contactName ?? null,
    contactPhone: dto.contactPhone ?? null,
    additionalPhones: dto.additionalPhones ?? [],
    contactEmail: dto.contactEmail ?? null,
    notes: dto.notes ?? dto.note ?? null,
    ...(dto.estimatedAmount !== undefined && { estimatedAmount: dto.estimatedAmount }),
  };
}

// build update input for draft submission
export function buildSubmitDraftUpdateInput(
  validData: ReturnType<typeof validateDraftSubmissionPayload>,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date
): Partial<CreateOrderRepoInput> {
  const { distanceKm, etaMinutes } = resolveTransitMetrics(validData);
  return {
    status: OrderStatus.RECEIVED,
    ...(validData.pickupRegionId !== undefined && { pickupRegionId: validData.pickupRegionId }),
    ...normalizeCategoryFields(validData),
    pickupAddress: validData.pickupAddress,
    pickupShortName: validData.pickupShortName?.trim() || extractShortPlaceName(validData.pickupAddress),
    pickupLatitude: validData.pickupLatitude,
    pickupLongitude: validData.pickupLongitude,
    dropAddress: validData.dropAddress,
    dropShortName: validData.dropShortName?.trim() || extractShortPlaceName(validData.dropAddress),
    dropLatitude: validData.dropLatitude,
    dropLongitude: validData.dropLongitude,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : (validData.vehicleType ?? null),
    automatic: vehicle ? vehicle.transmission === 'automatic' : (validData.automatic ?? false),
    isElectric: vehicle ? vehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC : (validData.isElectric ?? false),
    draftVehicleData: null,
    contactName: validData.contactName ?? null,
    contactPhone: validData.contactPhone ?? null,
    additionalPhones: validData.additionalPhones ?? [],
    contactEmail: validData.contactEmail ?? null,
    notes: validData.notes ?? validData.note ?? null,
    distanceKm,
    etaMinutes,
    estimatedAmount: validData.estimatedAmount ?? null,
  };
}

// recompute transit metrics when coordinates change on update
export function resolveUpdatedTransitMetrics(
  existing: Pick<CompanyTripRequestEntity, 'pickupLatitude' | 'pickupLongitude' | 'dropLatitude' | 'dropLongitude' | 'distanceKm' | 'etaMinutes'>,
  dto: UpdateCompanyTripRequestDto
): { distanceKm: number | null; etaMinutes: number | null } {
  const coordsChanged =
    dto.pickupLatitude !== undefined ||
    dto.pickupLongitude !== undefined ||
    dto.dropLatitude !== undefined ||
    dto.dropLongitude !== undefined;

  if (!coordsChanged) {
    return { distanceKm: existing.distanceKm, etaMinutes: existing.etaMinutes };
  }

  const pLat = dto.pickupLatitude ?? existing.pickupLatitude;
  const pLng = dto.pickupLongitude ?? existing.pickupLongitude;
  const dLat = dto.dropLatitude ?? existing.dropLatitude;
  const dLng = dto.dropLongitude ?? existing.dropLongitude;

  if (pLat === null || pLng === null || dLat === null || dLng === null) {
    return { distanceKm: existing.distanceKm, etaMinutes: existing.etaMinutes };
  }

  return estimateTransit(
    { latitude: pLat, longitude: pLng },
    { latitude: dLat, longitude: dLng }
  );
}

// resolve authoritative server route metrics and log client distance discrepancies
export async function resolveAuthoritativeTransit(
  provider: IRouteDistanceProvider,
  coords: {
    pickupLatitude: number;
    pickupLongitude: number;
    dropLatitude: number;
    dropLongitude: number;
  },
  context?: { companyId: string; clientDistanceKm?: number | null },
): Promise<{ distanceKm: number; etaMinutes: number }> {
  const route = await resolvePrimaryRouteMetrics(
    provider,
    { latitude: coords.pickupLatitude, longitude: coords.pickupLongitude },
    { latitude: coords.dropLatitude, longitude: coords.dropLongitude },
  );

  if (
    context?.clientDistanceKm !== undefined &&
    context.clientDistanceKm !== null &&
    Math.abs(route.distanceKm - context.clientDistanceKm) > 0.5
  ) {
    logger.warn(
      {
        companyId: context.companyId,
        clientDistanceKm: context.clientDistanceKm,
        serverDistanceKm: route.distanceKm,
      },
      'Client trip distance differs from server route distance',
    );
  }

  return route;
}

// resolve updated transit metrics via route provider when coordinates change
export async function resolveUpdatedAuthoritativeTransit(
  provider: IRouteDistanceProvider,
  existing: Pick<CompanyTripRequestEntity, 'pickupLatitude' | 'pickupLongitude' | 'dropLatitude' | 'dropLongitude' | 'distanceKm' | 'etaMinutes'>,
  dto: UpdateCompanyTripRequestDto,
): Promise<{ distanceKm: number | null; etaMinutes: number | null }> {
  const coordsChanged =
    dto.pickupLatitude !== undefined ||
    dto.pickupLongitude !== undefined ||
    dto.dropLatitude !== undefined ||
    dto.dropLongitude !== undefined;

  if (!coordsChanged) {
    return { distanceKm: existing.distanceKm, etaMinutes: existing.etaMinutes };
  }

  const pLat = dto.pickupLatitude ?? existing.pickupLatitude;
  const pLng = dto.pickupLongitude ?? existing.pickupLongitude;
  const dLat = dto.dropLatitude ?? existing.dropLatitude;
  const dLng = dto.dropLongitude ?? existing.dropLongitude;

  if (pLat === null || pLng === null || dLat === null || dLng === null) {
    return { distanceKm: existing.distanceKm, etaMinutes: existing.etaMinutes };
  }

  return resolvePrimaryRouteMetrics(
    provider,
    { latitude: pLat, longitude: pLng },
    { latitude: dLat, longitude: dLng },
  );
}

// build draft vehicle update patch when modifying draft vehicle/category fields
export function buildDraftVehicleUpdatePatch(
  existing: Pick<CompanyTripRequestEntity, 'category' | 'draftVehicleData' | 'vehicleNeeded' | 'automatic' | 'isElectric'>,
  dto: SaveCompanyTripRequestDraftDto
): Partial<CreateOrderRepoInput> {
  const touched =
    dto.vehicleId !== undefined ||
    dto.newVehicle !== undefined ||
    dto.secondaryVehicleId !== undefined ||
    dto.newSecondaryVehicle !== undefined ||
    dto.category !== undefined;
  if (!touched) return {};

  const effectiveCategory = dto.category ?? existing.category ?? TripCategory.DELIVERY;
  const nextPrimary = dto.vehicleId
    ? undefined
    : dto.newVehicle !== undefined
      ? (dto.newVehicle ?? undefined)
      : existing.draftVehicleData?.primary;
  const nextSecondary =
    effectiveCategory !== TripCategory.VEHICLE_CHANGE || dto.secondaryVehicleId
      ? undefined
      : dto.newSecondaryVehicle !== undefined
        ? (dto.newSecondaryVehicle ?? undefined)
        : existing.draftVehicleData?.secondary;

  return {
    draftVehicleData: buildDraftVehicleData(effectiveCategory, nextPrimary, nextSecondary),
    ...(dto.newVehicle && !dto.vehicleId
      ? {
          vehicleId: null,
          ...(dto.newVehicle.vehicleType && { vehicleNeeded: dto.newVehicle.vehicleType.toLowerCase() }),
          ...(dto.newVehicle.transmission && { automatic: dto.newVehicle.transmission === 'automatic' }),
          ...(dto.newVehicle.fuelType && { isElectric: dto.newVehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC }),
        }
      : {}),
    ...(effectiveCategory !== TripCategory.VEHICLE_CHANGE || (dto.newSecondaryVehicle && !dto.secondaryVehicleId)
      ? { secondaryVehicleId: null }
      : {}),
  };
}

// build partial update input for draft and submitted trip requests
export function buildTripRequestUpdateInput(
  dto: SaveCompanyTripRequestDraftDto | UpdateCompanyTripRequestDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date | null,
  existingScheduledAt: Date | null
): Partial<CreateOrderRepoInput> {
  const notes = dto.notes !== undefined ? dto.notes : dto.note !== undefined ? dto.note : undefined;

  return {
    ...(dto.pickupAddress !== undefined && {
      pickupAddress: dto.pickupAddress,
      pickupShortName: dto.pickupShortName?.trim() || extractShortPlaceName(dto.pickupAddress),
    }),
    ...(dto.pickupAddress === undefined && dto.pickupShortName !== undefined && {
      pickupShortName: dto.pickupShortName?.trim() || null,
    }),
    ...(dto.pickupLatitude !== undefined && { pickupLatitude: dto.pickupLatitude }),
    ...(dto.pickupLongitude !== undefined && { pickupLongitude: dto.pickupLongitude }),
    ...(dto.dropAddress !== undefined && {
      dropAddress: dto.dropAddress,
      dropShortName: dto.dropShortName?.trim() || extractShortPlaceName(dto.dropAddress),
    }),
    ...(dto.dropAddress === undefined && dto.dropShortName !== undefined && {
      dropShortName: dto.dropShortName?.trim() || null,
    }),
    ...(dto.dropLatitude !== undefined && { dropLatitude: dto.dropLatitude }),
    ...(dto.dropLongitude !== undefined && { dropLongitude: dto.dropLongitude }),
    ...(scheduledAt !== existingScheduledAt && { scheduledAt }),
    ...(vehicle ? { vehicleId: vehicle.id } : dto.vehicleId !== undefined ? { vehicleId: dto.vehicleId } : {}),
    ...(vehicle
      ? {
          vehicleNeeded: vehicle.vehicleType.toLowerCase(),
          automatic: vehicle.transmission === 'automatic',
          isElectric: vehicle.fuelType === VEHICLE_FUEL_TYPE_VALUES.ELECTRIC,
        }
      : {
          ...(dto.vehicleType !== undefined && { vehicleNeeded: dto.vehicleType }),
          ...(dto.automatic !== undefined && { automatic: dto.automatic }),
          ...(dto.isElectric !== undefined && { isElectric: dto.isElectric }),
        }),
    ...(dto.contactName !== undefined && { contactName: dto.contactName }),
    ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
    ...(dto.additionalPhones !== undefined && { additionalPhones: dto.additionalPhones }),
    ...(dto.contactEmail !== undefined && { contactEmail: dto.contactEmail }),
    ...(notes !== undefined && { notes }),
    ...(dto.category !== undefined && dto.category !== null && { category: dto.category }),
    ...(dto.secondaryVehicleId !== undefined && { secondaryVehicleId: dto.secondaryVehicleId }),
    ...(dto.workType !== undefined && { workType: dto.workType?.trim() || null }),
    ...(dto.otpRequired !== undefined && dto.otpRequired !== null && { otpRequired: dto.otpRequired }),
    ...(dto.yardRuleRequired !== undefined && dto.yardRuleRequired !== null && { yardRuleRequired: dto.yardRuleRequired }),
    ...(dto.customChecklistConfig !== undefined && { customChecklistConfig: dto.customChecklistConfig }),
    ...(dto.pickupRegionId !== undefined && { pickupRegionId: dto.pickupRegionId }),
    ...('estimatedAmount' in dto && dto.estimatedAmount !== undefined && { estimatedAmount: dto.estimatedAmount }),
  };
}

// merge draft entity with submission override payload and validate
export function validateDraftSubmissionPayload(
  existing: CompanyTripRequestEntity,
  payload?: SaveCompanyTripRequestDraftDto
) {
  let existingDate: string | undefined;
  let existingTime: string | undefined;
  if (existing.scheduledAt) {
    const year = existing.scheduledAt.getFullYear();
    const month = String(existing.scheduledAt.getMonth() + 1).padStart(2, '0');
    const day = String(existing.scheduledAt.getDate()).padStart(2, '0');
    const hours = String(existing.scheduledAt.getHours()).padStart(2, '0');
    const minutes = String(existing.scheduledAt.getMinutes()).padStart(2, '0');
    existingDate = `${year}-${month}-${day}`;
    existingTime = `${hours}:${minutes}`;
  }

  const category = (payload?.category ?? existing.category ?? TripCategory.DELIVERY) as B2BTripCategory;
  const switchedCategory =
    payload?.category !== undefined && payload?.category !== null && payload.category !== existing.category;

  const resolvedVehicleId = payload?.newVehicle
    ? undefined
    : payload?.vehicleId !== undefined
      ? (payload.vehicleId ?? undefined)
      : existing.draftVehicleData?.primary
        ? undefined
        : (existing.vehicleId ?? undefined);
  const resolvedNewVehicle = payload?.vehicleId
    ? undefined
    : payload?.newVehicle !== undefined
      ? (payload.newVehicle ?? undefined)
      : (existing.draftVehicleData?.primary ?? undefined);

  const resolvedSecondaryId =
    category === TripCategory.VEHICLE_CHANGE
      ? (payload?.newSecondaryVehicle
          ? undefined
          : payload?.secondaryVehicleId !== undefined
            ? payload.secondaryVehicleId
            : existing.draftVehicleData?.secondary
              ? undefined
              : existing.secondaryVehicleId)
      : null;
  const resolvedNewSecondaryVehicle =
    category === TripCategory.VEHICLE_CHANGE
      ? (payload?.secondaryVehicleId
          ? undefined
          : payload?.newSecondaryVehicle !== undefined
            ? (payload.newSecondaryVehicle ?? undefined)
            : (existing.draftVehicleData?.secondary ?? undefined))
      : null;

  const mergedData = {
    category,
    pickupRegionId:
      payload?.pickupRegionId !== undefined ? payload.pickupRegionId : existing.pickupRegionId,
    secondaryVehicleId: resolvedSecondaryId,
    newSecondaryVehicle: resolvedNewSecondaryVehicle,
    workType:
      category === TripCategory.OTHER_WORKS
        ? (payload?.workType !== undefined ? payload.workType : existing.workType)
        : null,
    otpRequired:
      category === TripCategory.OTHER_WORKS
        ? (payload?.otpRequired !== undefined && payload?.otpRequired !== null ? payload.otpRequired : existing.otpRequired)
        : (payload?.otpRequired ?? true),
    yardRuleRequired:
      payload?.yardRuleRequired !== undefined && payload?.yardRuleRequired !== null
        ? payload.yardRuleRequired
        : switchedCategory
          ? category !== TripCategory.OTHER_WORKS
          : existing.yardRuleRequired,
    customChecklistConfig:
      category === TripCategory.OTHER_WORKS
        ? (payload?.customChecklistConfig !== undefined ? payload.customChecklistConfig : existing.customChecklistConfig)
        : (payload?.customChecklistConfig ?? null),
    pickupAddress: payload?.pickupAddress ?? existing.pickupAddress ?? undefined,
    pickupLatitude: payload?.pickupLatitude ?? existing.pickupLatitude ?? undefined,
    pickupLongitude: payload?.pickupLongitude ?? existing.pickupLongitude ?? undefined,
    dropAddress: payload?.dropAddress ?? existing.dropAddress ?? undefined,
    dropLatitude: payload?.dropLatitude ?? existing.dropLatitude ?? undefined,
    dropLongitude: payload?.dropLongitude ?? existing.dropLongitude ?? undefined,
    date: payload?.date ?? existingDate,
    time: payload?.time ?? existingTime,
    vehicleId: resolvedVehicleId,
    newVehicle: resolvedNewVehicle,
    note: payload?.note,
    notes: payload?.notes ?? existing.notes ?? undefined,
    vehicleType:
      !resolvedVehicleId && !resolvedNewVehicle ? (payload?.vehicleType ?? existing.vehicleNeeded ?? undefined) : undefined,
    automatic: !resolvedVehicleId && !resolvedNewVehicle ? (payload?.automatic ?? existing.automatic) : undefined,
    isElectric: !resolvedVehicleId && !resolvedNewVehicle ? (payload?.isElectric ?? existing.isElectric) : undefined,
    contactName: payload?.contactName ?? existing.contactName ?? undefined,
    contactPhone: payload?.contactPhone ?? existing.contactPhone ?? undefined,
    additionalPhones: payload?.additionalPhones ?? existing.additionalPhones ?? undefined,
    contactEmail:
      payload?.contactEmail !== undefined
        ? payload.contactEmail
        : (existing.contactEmail ?? undefined),
    estimatedAmount:
      payload?.estimatedAmount !== undefined
        ? (payload.estimatedAmount ?? undefined)
        : (existing.estimatedAmount ?? undefined),
  };

  const validation = createCompanyTripRequestSchema.safeParse(mergedData);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0];
    throw new BadRequestError(firstIssue ? firstIssue.message : 'Invalid trip request payload');
  }
  return validation.data;
}

// resolve updated schedule date/time against existing timestamp
export function resolveUpdatedSchedule(
  scheduleService: ITripRequestSchedule,
  existingScheduledAt: Date | null,
  dto: UpdateCompanyTripRequestDto
): Date | null {
  let scheduledAt = existingScheduledAt;
  if (dto.date && dto.time) {
    scheduledAt = scheduleService.parse(dto.date, dto.time);
  } else if (dto.date && existingScheduledAt) {
    const hours = String(existingScheduledAt.getHours()).padStart(2, '0');
    const minutes = String(existingScheduledAt.getMinutes()).padStart(2, '0');
    scheduledAt = scheduleService.parse(dto.date, `${hours}:${minutes}`);
  } else if (dto.time && existingScheduledAt) {
    const y = existingScheduledAt.getFullYear();
    const m = String(existingScheduledAt.getMonth() + 1).padStart(2, '0');
    const d = String(existingScheduledAt.getDate()).padStart(2, '0');
    scheduledAt = scheduleService.parse(`${y}-${m}-${d}`, dto.time);
  }

  if (scheduledAt && scheduledAt.getTime() < Date.now() - 60000) {
    throw new BadRequestError('Reporting date and time must be at or after the submission time');
  }

  return scheduledAt;
}
