import { BadRequestError } from '@shared/errors/app.error.js';
import { estimateTransit } from '@shared/utils/distance.util.js';
import {
  CompanyTripRequestEntity,
  CreateCompanyTripRequestDto,
  CreateOrderRepoInput,
  OrderSource,
  OrderStatus,
  SaveCompanyTripRequestDraftDto,
  UpdateCompanyTripRequestDto,
} from '../types/company-trip-requests.types.js';
import { createCompanyTripRequestSchema } from '../validations/company-trip-requests.validation.js';
import { ITripRequestSchedule } from './trip-request-schedule.service.js';

export interface ResolvedVehicleLike {
  id: string;
  vehicleType: string;
  transmission?: string | null;
  fuelType?: string | null;
}

// normalize trip type label
export function normalizeTripType(tripType: string | undefined, fallback?: string): string | undefined {
  if (!tripType) return fallback;
  return tripType.trim().toUpperCase().replace(/\s+/g, '_');
}

// compute distance and eta estimate when coordinates are present
export function resolveTransitMetrics(dto: CreateCompanyTripRequestDto): {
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

// build order input for new submitted trip request
export function buildCreateTripRequestInput(
  companyId: string,
  dto: CreateCompanyTripRequestDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date,
  secondaryVehicle: ResolvedVehicleLike | null = null,
): Omit<CreateOrderRepoInput, 'code'> {
  const { distanceKm, etaMinutes } = resolveTransitMetrics(dto);
  const category = dto.category ?? 'DELIVERY';
  return {
    companyId,
    status: OrderStatus.RECEIVED,
    source: OrderSource.B2B_PORTAL,
    tripType: normalizeTripType(dto.tripType, 'POINT_TO_POINT')!,
    category,
    pickupAddress: dto.pickupAddress,
    pickupLatitude: dto.pickupLatitude,
    pickupLongitude: dto.pickupLongitude,
    dropAddress: dto.dropAddress,
    dropLatitude: dto.dropLatitude,
    dropLongitude: dto.dropLongitude,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : dto.vehicleType,
    secondaryVehicleId: category === 'VEHICLE_CHANGE' ? (secondaryVehicle?.id ?? null) : null,
    secondaryVehicleNeeded:
      category === 'VEHICLE_CHANGE' ? deriveVehicleNeeded(secondaryVehicle) : null,
    automatic: vehicle ? vehicle.transmission === 'automatic' : dto.automatic,
    isElectric: vehicle ? vehicle.fuelType === 'electric' : dto.isElectric,
    contactName: dto.contactName ?? null,
    contactPhone: dto.contactPhone ?? null,
    notes: dto.notes ?? dto.note ?? null,
    distanceKm,
    etaMinutes,
  };
}

/** Derive vehicleNeeded / secondaryVehicleNeeded from a resolved company vehicle. */
export function deriveVehicleNeeded(vehicle: ResolvedVehicleLike | null, fallback?: string | null): string | null {
  if (vehicle) return vehicle.vehicleType.toLowerCase();
  return fallback ?? null;
}

// build order input for new draft trip request
export function buildCreateDraftInput(
  companyId: string,
  dto: SaveCompanyTripRequestDraftDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date | null,
  secondaryVehicle: ResolvedVehicleLike | null = null,
): Omit<CreateOrderRepoInput, 'code'> {
  const category = dto.category ?? 'DELIVERY';
  return {
    companyId,
    status: OrderStatus.DRAFT,
    source: OrderSource.B2B_PORTAL,
    tripType: normalizeTripType(dto.tripType, 'POINT_TO_POINT')!,
    category,
    pickupAddress: dto.pickupAddress ?? null,
    pickupLatitude: dto.pickupLatitude ?? null,
    pickupLongitude: dto.pickupLongitude ?? null,
    dropAddress: dto.dropAddress ?? null,
    dropLatitude: dto.dropLatitude ?? null,
    dropLongitude: dto.dropLongitude ?? null,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: deriveVehicleNeeded(vehicle, dto.vehicleType ?? null),
    secondaryVehicleId: category === 'VEHICLE_CHANGE' ? (secondaryVehicle?.id ?? null) : null,
    secondaryVehicleNeeded:
      category === 'VEHICLE_CHANGE' ? deriveVehicleNeeded(secondaryVehicle) : null,
    automatic: vehicle ? vehicle.transmission === 'automatic' : dto.automatic ?? false,
    isElectric: vehicle ? vehicle.fuelType === 'electric' : dto.isElectric ?? false,
    contactName: dto.contactName ?? null,
    contactPhone: dto.contactPhone ?? null,
    notes: dto.notes ?? dto.note ?? null,
  };
}

// build update input for draft submission
export function buildSubmitDraftUpdateInput(
  validData: ReturnType<typeof validateDraftSubmissionPayload>,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date,
  secondaryVehicle: ResolvedVehicleLike | null = null,
): Partial<CreateOrderRepoInput> {
  const category = validData.category ?? 'DELIVERY';
  return {
    status: OrderStatus.RECEIVED,
    tripType: validData.tripType,
    category,
    pickupAddress: validData.pickupAddress,
    pickupLatitude: validData.pickupLatitude,
    pickupLongitude: validData.pickupLongitude,
    dropAddress: validData.dropAddress,
    dropLatitude: validData.dropLatitude,
    dropLongitude: validData.dropLongitude,
    scheduledAt,
    vehicleId: vehicle?.id ?? null,
    vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : validData.vehicleType,
    secondaryVehicleId: category === 'VEHICLE_CHANGE' ? (secondaryVehicle?.id ?? null) : null,
    secondaryVehicleNeeded:
      category === 'VEHICLE_CHANGE' ? deriveVehicleNeeded(secondaryVehicle) : null,
    automatic: vehicle ? vehicle.transmission === 'automatic' : validData.automatic,
    isElectric: vehicle ? vehicle.fuelType === 'electric' : validData.isElectric,
    contactName: validData.contactName ?? null,
    contactPhone: validData.contactPhone ?? null,
    notes: validData.notes ?? validData.note ?? null,
  };
}

// build partial update input for draft and submitted trip requests
export function buildTripRequestUpdateInput(
  dto: SaveCompanyTripRequestDraftDto | UpdateCompanyTripRequestDto,
  vehicle: ResolvedVehicleLike | null,
  scheduledAt: Date | null,
  existingScheduledAt: Date | null,
  secondaryVehicle: ResolvedVehicleLike | null = null,
  options: { clearSecondaryVehicle?: boolean } = {},
): Partial<CreateOrderRepoInput> {
  const tripType = normalizeTripType(dto.tripType);
  const notes = dto.notes !== undefined ? dto.notes : dto.note !== undefined ? dto.note : undefined;

  return {
    ...(tripType !== undefined && { tripType }),
    ...(dto.category != null && { category: dto.category }),
    ...(dto.pickupAddress !== undefined && { pickupAddress: dto.pickupAddress }),
    ...(dto.pickupLatitude !== undefined && { pickupLatitude: dto.pickupLatitude }),
    ...(dto.pickupLongitude !== undefined && { pickupLongitude: dto.pickupLongitude }),
    ...(dto.dropAddress !== undefined && { dropAddress: dto.dropAddress }),
    ...(dto.dropLatitude !== undefined && { dropLatitude: dto.dropLatitude }),
    ...(dto.dropLongitude !== undefined && { dropLongitude: dto.dropLongitude }),
    ...(scheduledAt !== existingScheduledAt && { scheduledAt }),
    ...(dto.vehicleId !== undefined && { vehicleId: dto.vehicleId }),
    ...(options.clearSecondaryVehicle
      ? { secondaryVehicleId: null, secondaryVehicleNeeded: null }
      : {
          ...(dto.secondaryVehicleId !== undefined && { secondaryVehicleId: dto.secondaryVehicleId }),
          ...(secondaryVehicle
            ? { secondaryVehicleNeeded: deriveVehicleNeeded(secondaryVehicle) }
            : dto.secondaryVehicleId === null || dto.secondaryVehicleId === undefined
              ? {}
              : {}),
        }),
    ...(vehicle
      ? {
          vehicleNeeded: vehicle.vehicleType.toLowerCase(),
          automatic: vehicle.transmission === 'automatic',
          isElectric: vehicle.fuelType === 'electric',
        }
      : {
          ...(dto.vehicleType !== undefined && { vehicleNeeded: dto.vehicleType }),
          ...(dto.automatic !== undefined && { automatic: dto.automatic }),
          ...(dto.isElectric !== undefined && { isElectric: dto.isElectric }),
        }),
    ...(dto.contactName !== undefined && { contactName: dto.contactName }),
    ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
    ...(notes !== undefined && { notes }),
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

  const mergedCategory =
    payload?.category ??
    (existing.category === 'VEHICLE_CHANGE' || existing.category === 'DELIVERY'
      ? existing.category
      : 'DELIVERY');

  const mergedData = {
    tripType: payload?.tripType ?? existing.tripType,
    pickupAddress: payload?.pickupAddress ?? existing.pickupAddress ?? undefined,
    pickupLatitude: payload?.pickupLatitude ?? existing.pickupLatitude ?? undefined,
    pickupLongitude: payload?.pickupLongitude ?? existing.pickupLongitude ?? undefined,
    dropAddress: payload?.dropAddress ?? existing.dropAddress ?? undefined,
    dropLatitude: payload?.dropLatitude ?? existing.dropLatitude ?? undefined,
    dropLongitude: payload?.dropLongitude ?? existing.dropLongitude ?? undefined,
    date: payload?.date ?? existingDate,
    time: payload?.time ?? existingTime,
    vehicleId: payload?.vehicleId ?? existing.vehicleId ?? undefined,
    secondaryVehicleId: payload?.secondaryVehicleId ?? existing.secondaryVehicleId ?? undefined,
    category: mergedCategory,
    note: payload?.note,
    notes: payload?.notes ?? existing.notes ?? undefined,
    vehicleType: payload?.vehicleType ?? existing.vehicleNeeded ?? undefined,
    automatic: payload?.automatic ?? existing.automatic,
    isElectric: payload?.isElectric ?? existing.isElectric,
    contactName: payload?.contactName ?? existing.contactName ?? undefined,
    contactPhone: payload?.contactPhone ?? existing.contactPhone ?? undefined,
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
