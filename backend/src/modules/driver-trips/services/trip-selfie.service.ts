import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import type { PrivateObjectStorage } from '../../../shared/storage/private-object-storage.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  CloseSelfieUploadResult,
  RequestCloseSelfieUploadDto,
  RequestStartSelfieUploadDto,
  StartSelfieUploadResult,
  VerifyCloseSelfieDto,
} from '../types/driver-trips.types.js';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy.js';

const ALLOWED_SELFIE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SELFIE_SIZE_BYTES = 10 * 1024 * 1024;

export class TripSelfieService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly storage: PrivateObjectStorage,
    private readonly policy: TripStatePolicy = tripStatePolicy,
  ) {}

  async requestStartSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestStartSelfieUploadDto,
  ): Promise<StartSelfieUploadResult> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireAssigned(trip.status, 'Only an assigned trip can receive a start selfie');

    const objectKey = `trip-start-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    if (!(await this.repository.setPendingStartSelfiePath(tripId, driverId, objectKey))) {
      throw new ConflictError('Trip is no longer available to start');
    }
    return { objectKey, ...upload };
  }

  async requestCloseSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestCloseSelfieUploadDto,
  ): Promise<CloseSelfieUploadResult> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, 'Only an ongoing trip can receive a close selfie');

    const objectKey = `trip-end-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    if (!(await this.repository.setPendingCloseSelfiePath(tripId, driverId, objectKey))) {
      throw new ConflictError('Trip is no longer available to close');
    }
    return { objectKey, ...upload };
  }

  async verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, 'Only an ongoing trip can verify a close selfie');
    if (trip.pendingCloseSelfiePath !== dto.selfiePath) {
      throw new BadRequestError('Selfie upload does not match the pending trip upload');
    }
    await this.verifySelfieObject(dto.selfiePath);
    if (!(await this.repository.verifyPendingCloseSelfie(tripId, driverId, dto.selfiePath))) {
      throw new ConflictError('Trip selfie is no longer available to verify');
    }
  }

  async verifySelfieObject(objectKey: string): Promise<void> {
    let selfieMetadata: Awaited<ReturnType<PrivateObjectStorage['getObjectMetadata']>>;
    try {
      selfieMetadata = await this.storage.getObjectMetadata(objectKey);
    } catch {
      throw new BadRequestError('Selfie upload could not be verified');
    }
    if (!selfieMetadata.contentType || !ALLOWED_SELFIE_CONTENT_TYPES.has(selfieMetadata.contentType)) {
      throw new BadRequestError('Selfie must be a JPEG, PNG, or WebP image');
    }
    if (!selfieMetadata.sizeBytes || selfieMetadata.sizeBytes > MAX_SELFIE_SIZE_BYTES) {
      throw new BadRequestError('Selfie must be between 1 byte and 10 MiB');
    }
  }
}
