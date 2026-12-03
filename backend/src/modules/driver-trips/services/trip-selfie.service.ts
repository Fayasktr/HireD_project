import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository';
import {
  CloseSelfieUploadResult,
  RequestCloseSelfieUploadDto,
  RequestStartSelfieUploadDto,
  RequestTripEvidenceUploadDto,
  StartSelfieUploadResult,
  TripEvidenceUploadResult,
  VerifyCloseSelfieDto,
} from '../types/driver-trips.types';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy';

const ALLOWED_SELFIE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SELFIE_SIZE_BYTES = 10 * 1024 * 1024;
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    this.policy.requireAssigned(trip.status, 'Only an assigned trip can be started');
    this.policy.requireNoOngoingTrip(await this.repository.hasOngoingTrip(driverId, tripId));

    const objectKey = `trip-start-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async requestCloseSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestCloseSelfieUploadDto,
  ): Promise<CloseSelfieUploadResult> {
    const objectKey = `trip-end-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  // issue presigned upload URL for odometer or vehicle angle photo
  async requestEvidenceUpload(
    driverId: string,
    tripId: string,
    dto: RequestTripEvidenceUploadDto,
  ): Promise<TripEvidenceUploadResult> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ASSIGNED' && trip.status !== 'ONGOING') {
      throw new ConflictError('Evidence can only be uploaded for assigned or ongoing trips');
    }
    const objectKey = `trip-evidence/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, 'Only an ongoing trip can verify a close selfie');
    const uploadId = dto.selfiePath.split('/').at(-1) ?? '';
    if (dto.selfiePath !== `trip-end-selfies/${driverId}/${tripId}/${uploadId}` || !UUID_V4_REGEX.test(uploadId)) {
      throw new BadRequestError('End selfie object key does not belong to this driver and trip');
    }
    await this.verifySelfieObject(dto.selfiePath);
    if (!(await this.repository.setCloseSelfiePath(tripId, driverId, dto.selfiePath, dto.deferOtpEmail))) {
      throw new ConflictError('Trip is no longer available to close');
    }
  }

  // verify start selfie key ownership and S3 metadata
  async verifyStartSelfieObject(objectKey: string, driverId: string, tripId: string): Promise<void> {
    const uploadId = objectKey.split('/').at(-1) ?? '';
    if (objectKey !== `trip-start-selfies/${driverId}/${tripId}/${uploadId}` || !UUID_V4_REGEX.test(uploadId)) {
      throw new BadRequestError('Start selfie object key does not belong to this driver and trip');
    }
    await this.verifySelfieObject(objectKey);
  }

  // verify evidence key ownership and S3 metadata
  async verifyEvidenceObject(objectKey: string, driverId: string, tripId: string): Promise<void> {
    const uploadId = objectKey.split('/').at(-1) ?? '';
    if (objectKey !== `trip-evidence/${driverId}/${tripId}/${uploadId}` || !UUID_V4_REGEX.test(uploadId)) {
      throw new BadRequestError('Evidence object key does not belong to this driver and trip');
    }
    await this.verifySelfieObject(objectKey);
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
