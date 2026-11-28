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
  parentTripId?: string | null;
  legIndex?: number | null;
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
        // Parent+child legs: each leg uses single-vehicle evidence (handover = Leg 1 OTP close).
        if (trip.parentTripId) {
          if (!dto.vehiclePhotos) {
            throw new BadRequestError('4 vehicle angle photos are required to start a vehicle change leg');
          }
          evidenceKeys.push(...collectVehiclePhotoKeys(dto.vehiclePhotos));
          return evidenceKeys;
        }
        // Legacy flat Vehicle Change (no parent/legs): dual photos + handover checklist.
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
        const requiredItems = (trip.customChecklistConfig ?? []).filter((item) => item.required);
        if (requiredItems.length > 0) {
          const submittedMap = new Map(
            (dto.customChecklistItems ?? []).map((item) => [item.id, item.completed]),
          );
          const missing = requiredItems.filter((item) => submittedMap.get(item.id) !== true);
          if (missing.length > 0) {
            throw new BadRequestError('All required custom checklist items must be completed before starting');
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
