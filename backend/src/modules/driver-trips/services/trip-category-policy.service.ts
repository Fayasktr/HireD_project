import { BadRequestError } from '@shared/errors/app.error';
import { tripClosureOtpField } from '@shared/utils/otp.util';
import {
  ClosureEvidenceDto,
  StagedCloseTripDto,
  CustomChecklistConfigItem,
  CustomChecklistItemDto,
  StartTripDto,
  TripCategory,
  TripEntityType,
  UpdateTripChecklistItemDto,
  VehicleAnglePhotosDto,
} from '../types/driver-trips.types';

export interface CategoryPolicyTripContext {
  entityType: TripEntityType;
  category: TripCategory;
  otpRequired: boolean;
  customChecklistConfig: CustomChecklistConfigItem[] | null;
  dropOtp?: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
}

export interface OtpValidationResult {
  otpRequired: boolean;
  otpChannel: 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'B2C_LINK_OTP' | 'NONE';
  expectedOtp: string | null;
}

// collect photo keys from 4-angle vehicle set
function collectVehiclePhotoKeys(photos: VehicleAnglePhotosDto): string[] {
  return [photos.front, photos.back, photos.left, photos.right];
}

export class TripCategoryPolicyService {
  // validate start evidence and return all evidence object keys to verify
  validateStartEvidence(trip: CategoryPolicyTripContext, dto: StartTripDto): string[] {
    const evidenceKeys: string[] = [dto.startOdometerPhotoPath];

    if (trip.entityType === 'B2C') {
      if (!dto.vehiclePhotos) {
        throw new BadRequestError('4 vehicle angle photos are required to start a B2C trip');
      }
      evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
      return evidenceKeys;
    }

    const startValidators: Record<TripCategory, () => string[]> = {
      DELIVERY: () => {
        if (!dto.vehiclePhotos) {
          throw new BadRequestError(`4 vehicle angle photos are required to start a ${trip.category} trip`);
        }
        evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        return evidenceKeys;
      },
      RETURN: () => {
        if (!dto.vehiclePhotos) {
          throw new BadRequestError(`4 vehicle angle photos are required to start a ${trip.category} trip`);
        }
        evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        return evidenceKeys;
      },
      VEHICLE_CHANGE: () => {
        // Per-leg start: only this leg's vehicle photos (handover is the
        // leg 1 close OTP). Legacy start without legIndex keeps dual photos.
        if (dto.legIndex) {
          if (!dto.vehiclePhotos) {
            throw new BadRequestError('4 vehicle angle photos are required to start a vehicle change leg');
          }
          evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
          return evidenceKeys;
        }
        if (!dto.vehiclePhotos) {
          throw new BadRequestError('4 vehicle angle photos for the primary vehicle are required');
        }
        if (!dto.secondaryVehiclePhotos) {
          throw new BadRequestError('4 vehicle angle photos for the secondary vehicle are required for vehicle change');
        }
        if (!dto.handoverChecklist?.keyHandoverConfirmed) {
          throw new BadRequestError('Key handover confirmation is required for vehicle change');
        }
        evidenceKeys.push(
          ...collectVehiclePhotoKeys(dto.vehiclePhotos),
          ...collectVehiclePhotoKeys(dto.secondaryVehiclePhotos),
        );
        return evidenceKeys;
      },
      OTHER_WORKS: () => {
        for (const item of dto.customChecklistItems ?? []) {
          if (item.photoPath?.trim()) evidenceKeys.push(item.photoPath.trim());
        }
        if (dto.vehiclePhotos) {
          evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        }
        return evidenceKeys;
      },
    };

    return startValidators[trip.category]();
  }

  normalizeChecklistUpdate(trip: CategoryPolicyTripContext, dto: UpdateTripChecklistItemDto): CustomChecklistItemDto {
    if (trip.entityType !== 'B2B' || trip.category !== 'OTHER_WORKS') {
      throw new BadRequestError('Only Other Works trips have a custom checklist');
    }
    const config = trip.customChecklistConfig?.find((item) =>
      item.id ? item.id === dto.id : !dto.id && item.label === dto.label,
    );
    if (!config) throw new BadRequestError('Checklist item is not configured for this trip');

    const type = config.type ?? 'checkbox';
    if ((dto.photoPath != null && type !== 'photo') ||
        (dto.value != null && !((type === 'number' && typeof dto.value === 'number') ||
                               (type === 'text' && typeof dto.value === 'string')))) {
      throw new BadRequestError(`Invalid answer for checklist item "${config.label}"`);
    }
    const answer = {
      id: config.id || '',
      label: config.label,
      type,
      completed: dto.completed,
      ...(dto.value != null && { value: dto.value }),
      ...(dto.photoPath != null && { photoPath: dto.photoPath }),
    };
    if (answer.completed && !hasChecklistEvidence(type, answer)) {
      throw new BadRequestError(`Checklist item "${config.label}" requires a ${type} answer`);
    }
    return answer;
  }

  validateRequiredChecklist(trip: CategoryPolicyTripContext, answers: CustomChecklistItemDto[]): void {
    const latestFirst = [...answers].reverse();
    const config = trip.customChecklistConfig ?? [];
    const configuredIds = new Set(config.map((item) => item.id).filter(Boolean));
    const missingChecklistItems = config.filter((item) => {
      if (!item.required) return false;
      const answer = latestFirst.find((candidate) =>
        item.id ? candidate.id === item.id : !candidate.id && candidate.label === item.label,
      ) ?? (!item.id ? latestFirst.find((candidate) => candidate.label === item.label && !configuredIds.has(candidate.id)) : undefined);
      return !answer?.completed || !hasChecklistEvidence(item.type ?? 'checkbox', answer);
    });
    if (missingChecklistItems.length) {
      throw new BadRequestError('Complete the required checklist items before closing the trip', { missingChecklistItems });
    }
  }

  // validate close evidence and return vehicle photo keys to verify in S3
  validateCloseEvidence(trip: CategoryPolicyTripContext, dto: ClosureEvidenceDto): string[] {
    const evidenceKeys: string[] = [dto.endOdometerPhotoPath];

    if (trip.entityType === 'B2C') {
      if (!dto.vehiclePhotos) {
        throw new BadRequestError('4 vehicle angle photos are required to close a B2C trip');
      }
      evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
      return evidenceKeys;
    }

    const closeRequireVehiclePhotos: Record<TripCategory, boolean> = {
      DELIVERY: true,
      RETURN: true,
      VEHICLE_CHANGE: true,
      OTHER_WORKS: false,
    };

    if (closeRequireVehiclePhotos[trip.category] && !dto.vehiclePhotos) {
      throw new BadRequestError(`4 vehicle angle photos are required to close a ${trip.category} trip`);
    }
    if (dto.vehiclePhotos) {
      evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
    }
    return evidenceKeys;
  }

  // resolve and verify category-specific closure OTP
  validateCloseOtp(trip: CategoryPolicyTripContext, dto: Pick<StagedCloseTripDto, 'otp'>): OtpValidationResult {
    const field = tripClosureOtpField(trip);
    if (!field) {
      return { otpRequired: false, otpChannel: 'NONE', expectedOtp: null };
    }
    const channels = {
      b2cLinkOtp: { channel: 'B2C_LINK_OTP', label: 'customer link' },
      yardReceiverOtp: { channel: 'YARD_RECEIVER_OTP', label: 'yard receiver' },
      dropOtp: { channel: 'RECEIVER_OTP', label: 'receiver' },
    } as const;
    const expectedOtp = trip[field] ?? trip.dropOtp ?? null;
    const { channel, label } = channels[field];
    if (!dto.otp || dto.otp !== expectedOtp) {
      throw new BadRequestError(`Invalid ${label} OTP`);
    }
    return { otpRequired: true, otpChannel: channel, expectedOtp };
  }
}

const CHECKLIST_EVIDENCE_VALIDATORS: Record<
  NonNullable<CustomChecklistItemDto['type']>,
  (answer: CustomChecklistItemDto) => boolean
> = {
  photo: (answer) => Boolean(answer.photoPath?.trim()),
  number: (answer) => typeof answer.value === 'number' && Number.isFinite(answer.value),
  text: (answer) => typeof answer.value === 'string' && Boolean(answer.value.trim()),
  checkbox: () => true,
};

function hasChecklistEvidence(
  type: NonNullable<CustomChecklistItemDto['type']>,
  answer: CustomChecklistItemDto,
): boolean {
  return CHECKLIST_EVIDENCE_VALIDATORS[type](answer);
}

export const tripCategoryPolicyService = new TripCategoryPolicyService();
