import { BadRequestError } from '@shared/errors/app.error.js';
import {
  CloseTripDto,
  CustomChecklistConfigItem,
  StartTripDto,
  TripCategory,
  TripEntityType,
  VehicleAnglePhotosDto,
} from '../types/driver-trips.types.js';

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

    switch (trip.category) {
      case 'DELIVERY':
      case 'RETURN':
        if (!dto.vehiclePhotos) {
          throw new BadRequestError(`4 vehicle angle photos are required to start a ${trip.category} trip`);
        }
        evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        return evidenceKeys;

      case 'VEHICLE_CHANGE':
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

      case 'OTHER_WORKS': {
        const submittedItems = dto.customChecklistItems ?? [];
        const submittedById = new Map<string, (typeof submittedItems)[number]>();
        const submittedByLabel = new Map<string, (typeof submittedItems)[number]>();
        for (const item of submittedItems) {
          if (item.id) submittedById.set(item.id, item);
          submittedByLabel.set(item.label, item);
          if (item.photoPath?.trim()) {
            evidenceKeys.push(item.photoPath.trim());
          }
        }

        const requiredItems = (trip.customChecklistConfig ?? []).filter((item) => item.required);
        for (const cfg of requiredItems) {
          const submitted = cfg.id ? submittedById.get(cfg.id) : submittedByLabel.get(cfg.label);
          if (!submitted || !submitted.completed) {
            throw new BadRequestError('All required custom checklist items must be completed before starting');
          }
          const stepType = cfg.type ?? 'checkbox';
          if (stepType === 'photo' && !submitted.photoPath?.trim()) {
            throw new BadRequestError(`Checklist step "${cfg.label}" requires a photo`);
          }
          if (stepType === 'number' && (typeof submitted.value !== 'number' || !Number.isFinite(submitted.value))) {
            throw new BadRequestError(`Checklist step "${cfg.label}" requires a numeric value`);
          }
          if (stepType === 'text' && (typeof submitted.value !== 'string' || submitted.value.trim().length === 0)) {
            throw new BadRequestError(`Checklist step "${cfg.label}" requires text input`);
          }
        }
        if (dto.vehiclePhotos) {
          evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        }
        return evidenceKeys;
      }
    }
  }

  // validate close evidence and return vehicle photo keys to verify in S3
  validateCloseEvidence(trip: CategoryPolicyTripContext, dto: CloseTripDto): string[] {
    const evidenceKeys: string[] = [dto.endOdometerPhotoPath];

    if (trip.entityType === 'B2C') {
      if (!dto.vehiclePhotos) {
        throw new BadRequestError('4 vehicle angle photos are required to close a B2C trip');
      }
      evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
      return evidenceKeys;
    }

    switch (trip.category) {
      case 'DELIVERY':
      case 'RETURN':
      case 'VEHICLE_CHANGE':
        if (!dto.vehiclePhotos) {
          throw new BadRequestError(`4 vehicle angle photos are required to close a ${trip.category} trip`);
        }
        evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        return evidenceKeys;

      case 'OTHER_WORKS':
        if (dto.vehiclePhotos) {
          evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
        }
        return evidenceKeys;
    }
  }

  // resolve and verify category-specific closure OTP
  validateCloseOtp(trip: CategoryPolicyTripContext, dto: CloseTripDto): OtpValidationResult {
    if (trip.entityType === 'B2C') {
      const expected = trip.b2cLinkOtp ?? trip.dropOtp ?? null;
      if (!dto.otp || !expected || dto.otp !== expected) {
        throw new BadRequestError('Invalid customer link OTP');
      }
      return { otpRequired: true, otpChannel: 'B2C_LINK_OTP', expectedOtp: expected };
    }

    if (trip.category === 'RETURN') {
      const expected = trip.yardReceiverOtp ?? trip.dropOtp ?? null;
      if (!dto.otp || !expected || dto.otp !== expected) {
        throw new BadRequestError('Invalid yard receiver OTP');
      }
      return { otpRequired: true, otpChannel: 'YARD_RECEIVER_OTP', expectedOtp: expected };
    }

    if (trip.category === 'OTHER_WORKS' && !trip.otpRequired) {
      return { otpRequired: false, otpChannel: 'NONE', expectedOtp: null };
    }

    const expected = trip.dropOtp ?? null;
    if (!dto.otp || !expected || dto.otp !== expected) {
      throw new BadRequestError('Invalid receiver OTP');
    }
    return { otpRequired: true, otpChannel: 'RECEIVER_OTP', expectedOtp: expected };
  }
}

export const tripCategoryPolicyService = new TripCategoryPolicyService();
