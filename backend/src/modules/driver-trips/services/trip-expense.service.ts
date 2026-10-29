import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import type { PrivateObjectStorage } from '../../../shared/storage/private-object-storage.js';
import { IDriverTripsRepository, TripRecord } from '../repositories/driver-trips.repository.js';
import {
  AddTripExpenseDto,
  ExpenseReceiptUploadResult,
  RequestExpenseReceiptUploadDto,
} from '../types/driver-trips.types.js';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy.js';

const ALLOWED_RECEIPT_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;

export class TripExpenseService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly storage: PrivateObjectStorage,
    private readonly policy: TripStatePolicy = tripStatePolicy,
  ) {}

  async requestExpenseReceiptUpload(
    driverId: string,
    tripId: string,
    dto: RequestExpenseReceiptUploadDto,
  ): Promise<ExpenseReceiptUploadResult> {
    const objectKey = `trip-expense-receipts/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async addExpense(driverId: string, tripId: string, dto: AddTripExpenseDto): Promise<void> {
    await this.requireOngoingTrip(driverId, tripId);
    const receiptPath = dto.receiptPath ?? null;
    const receiptContentType = receiptPath ? await this.verifyReceipt(driverId, tripId, receiptPath) : null;
    const created = await this.repository.createTripExpense({
      tripId,
      driverId,
      type: dto.type.toUpperCase() as 'FUEL' | 'TOLL' | 'PARKING' | 'FOOD' | 'ACCOMMODATION',
      amount: dto.amount,
      description: dto.description ?? null,
      receiptPath,
      receiptContentType,
    });
    if (!created) throw new ConflictError('Trip is no longer ongoing or the receipt upload has already been used');
  }

  private async requireOngoingTrip(driverId: string, tripId: string): Promise<TripRecord> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, 'Expenses can only be added while a trip is ongoing');
    return trip;
  }

  private async verifyReceipt(driverId: string, tripId: string, objectKey: string): Promise<string> {
    const prefix = `trip-expense-receipts/${driverId}/${tripId}/`;
    const uploadId = objectKey.startsWith(prefix) ? objectKey.slice(prefix.length) : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uploadId)) {
      throw new BadRequestError('Receipt object key does not belong to this driver and trip');
    }
    let metadata: Awaited<ReturnType<PrivateObjectStorage['getObjectMetadata']>>;
    try {
      metadata = await this.storage.getObjectMetadata(objectKey);
    } catch {
      throw new BadRequestError('Receipt upload could not be verified');
    }
    if (!metadata.contentType || !ALLOWED_RECEIPT_CONTENT_TYPES.has(metadata.contentType)) {
      throw new BadRequestError('Receipt must be a JPEG, PNG, or WebP image');
    }
    if (!metadata.sizeBytes || metadata.sizeBytes > MAX_RECEIPT_SIZE_BYTES) {
      throw new BadRequestError('Receipt must be between 1 byte and 10 MiB');
    }
    return metadata.contentType;
  }
}
