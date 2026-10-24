import { randomUUID } from 'node:crypto';
import { IDriverTripsRepository, TripRecord } from '../repositories/driver-trips.repository.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../../shared/errors/app.error.js';
import { PrivateObjectStorage } from '../../driver-onboarding/services/s3-document-storage.service.js';
import { AddTripExpenseDto, CloseSelfieUploadResult, CloseTripDto, CreateDriverConcernDto, DriverConcern, DriverTrip, DriverTripsResult, ExpenseReceiptUploadResult, RaiseTripConcernDto, RequestCloseSelfieUploadDto, RequestExpenseReceiptUploadDto, RequestStartSelfieUploadDto, StartSelfieUploadResult, StartTripDto, TripHistoryDetails, TripHistoryItem, TripHistoryPage, TripHistoryQuery, TripStatus, VerifyCloseSelfieDto } from '../types/driver-trips.types.js';

const DISPLAY_TIME_ZONE = 'Asia/Kolkata';
const ALLOWED_SELFIE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SELFIE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_RECEIPT_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;

export interface IDriverTripsService {
  getMyTrips(driverId: string): Promise<DriverTripsResult>;
  raiseConcern(driverId: string, tripId: string, dto: RaiseTripConcernDto): Promise<void>;
  requestStartSelfieUpload(driverId: string, tripId: string, dto: RequestStartSelfieUploadDto): Promise<StartSelfieUploadResult>;
  requestCloseSelfieUpload(driverId: string, tripId: string, dto: RequestCloseSelfieUploadDto): Promise<CloseSelfieUploadResult>;
  verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void>;
  startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip>;
  closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip>;
  requestExpenseReceiptUpload(driverId: string, tripId: string, dto: RequestExpenseReceiptUploadDto): Promise<ExpenseReceiptUploadResult>;
  addExpense(driverId: string, tripId: string, dto: AddTripExpenseDto): Promise<void>;
  createConcern(driverId: string, tripId: string, dto: CreateDriverConcernDto): Promise<DriverConcern>;
  getConcern(driverId: string, concernId: string): Promise<DriverConcern>;
  getHistory(driverId: string, query: TripHistoryQuery): Promise<TripHistoryPage>;
  getHistoryDetails(driverId: string, tripId: string): Promise<TripHistoryDetails>;
}

export class DriverTripsService implements IDriverTripsService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly storage: PrivateObjectStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getMyTrips(driverId: string): Promise<DriverTripsResult> {
    const now = this.now();
    const records = await this.repository.findActiveByDriverId(driverId);
    return { trips: records.map((record) => this.toDriverTrip(record, now)) };
  }

  async getHistory(driverId: string, query: TripHistoryQuery): Promise<TripHistoryPage> {
    const records = await this.repository.findHistoryByDriverId(driverId, query);
    const hasNextPage = records.length > query.limit;
    const page = records.slice(0, query.limit);
    return {
      items: page.map((record) => this.toHistoryItem(record)),
      next_cursor: hasNextPage ? page.at(-1)?.id ?? null : null,
    };
  }

  async getHistoryDetails(driverId: string, tripId: string): Promise<TripHistoryDetails> {
    const record = await this.repository.findHistoryDetailsById(tripId, driverId);
    if (!record) throw new NotFoundError('Trip history', tripId);
    const item = this.toHistoryItem(record);
    const issue = this.toHistoryIssue(record.concerns?.[0], true);
    const expenses = (record.expenses ?? []).map((expense: any) => ({
      id: expense.id,
      type: String(expense.type).toLowerCase(),
      amount: this.toWholeRupees(expense.amount),
      description: expense.description ?? null,
      // Object keys are private implementation details. A signed receipt URL belongs in a later storage contract.
      receipt_url: null,
    }));
    return {
      ...item,
      started_at: record.startedAt?.toISOString() ?? null,
      closed_by: this.toClosedBy(record.closedBy),
      expenses,
      total_expenses: expenses.reduce((total: number, expense: { amount: number }) => total + expense.amount, 0),
      fare: null,
      driver_rate_percent: null,
      issue,
      closure_note: issue || !record.closureNote || !record.closureNotedAt
        ? null
        : { text: record.closureNote, at: record.closureNotedAt.toISOString() },
    };
  }

  async raiseConcern(driverId: string, tripId: string, dto: RaiseTripConcernDto): Promise<void> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ASSIGNED') throw new ConflictError('Concerns can only be raised while a trip is assigned');
    if (!(await this.repository.markConcernPending(tripId, driverId, dto))) {
      throw new ConflictError('Trip is no longer assigned');
    }
  }

  async createConcern(driverId: string, tripId: string, dto: CreateDriverConcernDto): Promise<DriverConcern> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) {
      const unscopedTrip = this.repository.findById ? await this.repository.findById(tripId) : null;
      if (!unscopedTrip) throw new NotFoundError('Trip', tripId);
      throw new ForbiddenError('Trip is not assigned to this driver');
    }
    const expectedStatus = dto.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING';
    if (trip.status !== expectedStatus) {
      throw new ConflictError(dto.type === 'PRE_TRIP'
        ? 'Pre-trip concerns can only be reported on assigned trips'
        : 'Emergency concerns can only be reported on ongoing trips');
    }
    if (await this.repository.hasPendingConcernOfType(tripId, driverId, dto.type)) {
      throw new ConflictError(`A ${dto.type === 'PRE_TRIP' ? 'pre-trip' : 'emergency'} concern is already pending review`);
    }
    return this.repository.createDriverConcern(tripId, driverId, dto);
  }

  async getConcern(driverId: string, concernId: string): Promise<DriverConcern> {
    const concern = await this.repository.findDriverConcernById(concernId, driverId);
    if (!concern) throw new NotFoundError('Concern', concernId);
    return concern;
  }

  async requestStartSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestStartSelfieUploadDto,
  ): Promise<StartSelfieUploadResult> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ASSIGNED') throw new ConflictError('Only an assigned trip can receive a start selfie');

    const objectKey = `trip-start-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    if (!(await this.repository.setPendingStartSelfiePath(tripId, driverId, objectKey))) {
      throw new ConflictError('Trip is no longer available to start');
    }
    return { objectKey, ...upload };
  }

  async startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ASSIGNED') throw new ConflictError('Only an assigned trip can be started');

    const startedAt = this.now();
    if (trip.scheduledAt.getTime() > startedAt.getTime()) {
      throw new ConflictError('Trip cannot be started before its scheduled time');
    }
    if (trip.pendingStartSelfiePath !== dto.selfiePath) {
      throw new BadRequestError('Selfie upload does not match the pending trip upload');
    }
    await this.verifySelfie(dto.selfiePath);

    const startedTrip = await this.repository.startAssignedTrip({
      tripId,
      driverId,
      selfiePath: dto.selfiePath,
      startedAt,
      location: dto.location,
    });
    if (!startedTrip) throw new ConflictError('Trip is no longer available to start');
    return this.toDriverTrip(startedTrip, startedAt);
  }

  async requestCloseSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestCloseSelfieUploadDto,
  ): Promise<CloseSelfieUploadResult> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ONGOING') throw new ConflictError('Only an ongoing trip can receive a close selfie');

    const objectKey = `trip-end-selfies/${driverId}/${tripId}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    if (!(await this.repository.setPendingCloseSelfiePath(tripId, driverId, objectKey))) {
      throw new ConflictError('Trip is no longer available to close');
    }
    return { objectKey, ...upload };
  }

  async closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ONGOING') throw new ConflictError('Only an ongoing trip can be closed');
    if (!trip.verifiedCloseSelfiePath) throw new BadRequestError('Close selfie must be verified before closing the trip');
    if (trip.dropOtp !== dto.otp) throw new BadRequestError('Invalid drop-off OTP');

    const completedAt = this.now();
    const closedTrip = await this.repository.closeOngoingTrip({
      tripId,
      driverId,
      otp: dto.otp,
      selfiePath: trip.verifiedCloseSelfiePath,
      completedAt,
      location: dto.location,
    });
    if (!closedTrip) throw new ConflictError('Trip is no longer available to close');
    return this.toDriverTrip(closedTrip, completedAt);
  }

  async verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ONGOING') throw new ConflictError('Only an ongoing trip can verify a close selfie');
    if (trip.pendingCloseSelfiePath !== dto.selfiePath) {
      throw new BadRequestError('Selfie upload does not match the pending trip upload');
    }
    await this.verifySelfie(dto.selfiePath);
    if (!(await this.repository.verifyPendingCloseSelfie(tripId, driverId, dto.selfiePath))) {
      throw new ConflictError('Trip selfie is no longer available to verify');
    }
  }

  async requestExpenseReceiptUpload(
    driverId: string,
    tripId: string,
    dto: RequestExpenseReceiptUploadDto,
  ): Promise<ExpenseReceiptUploadResult> {
    const trip = await this.requireOngoingTrip(driverId, tripId);
    const objectKey = `trip-expense-receipts/${driverId}/${trip.id}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    await this.repository.createExpenseReceiptUpload(trip.id, driverId, objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async addExpense(driverId: string, tripId: string, dto: AddTripExpenseDto): Promise<void> {
    await this.requireOngoingTrip(driverId, tripId);
    const receiptPath = dto.receiptPath ?? null;
    if (receiptPath) await this.verifyReceipt(receiptPath);
    const created = await this.repository.createTripExpense({
      tripId,
      driverId,
      type: dto.type.toUpperCase() as 'FUEL' | 'TOLL' | 'PARKING' | 'FOOD' | 'ACCOMMODATION',
      amount: dto.amount,
      description: dto.description ?? null,
      receiptPath,
    });
    if (!created) throw new ConflictError('Trip is no longer ongoing or the receipt upload has already been used');
  }

  private async requireOngoingTrip(driverId: string, tripId: string): Promise<TripRecord> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ONGOING') throw new ConflictError('Expenses can only be added while a trip is ongoing');
    return trip;
  }

  private async verifyReceipt(objectKey: string): Promise<void> {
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
  }

  private async verifySelfie(objectKey: string): Promise<void> {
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

  private toDriverTrip(record: TripRecord, now: Date): DriverTrip {
    const isToday = this.sameDay(this.calendarDay(record.scheduledAt), this.calendarDay(now));
    return {
      id: record.id,
      code: record.code,
      driverId: record.driverId,
      status: record.status.toLowerCase() as TripStatus,
      scheduledAt: record.scheduledAt.toISOString(),
      scheduledLabel: this.scheduledLabel(record.scheduledAt, now),
      isToday,
      startLocked: record.status === 'ASSIGNED' && record.scheduledAt.getTime() > now.getTime(),
      latestConcern: record.latestConcern,
      pickup: {
        latitude: Number(record.pickupLatitude),
        longitude: Number(record.pickupLongitude),
      },
      destination: {
        latitude: Number(record.destinationLatitude),
        longitude: Number(record.destinationLongitude),
      },
      pickupAddress: record.pickupAddress,
      dropAddress: record.dropAddress,
      routeShortLabel: record.routeShortLabel,
      company: record.company,
      vehicleNeeded: record.vehicleNeeded,
      distanceKm: Number(record.distanceKm),
      etaMinutes: record.etaMinutes,
      contactName: record.contactName,
      contactPhone: record.contactPhone,
      contactCompanyLabel: record.contactCompanyLabel,
      notes: record.notes,
      startedAt: record.startedAt?.toISOString() ?? null,
      completedAt: record.completedAt?.toISOString() ?? null,
      walletCreditAmount: record.walletCreditAmount === null ? null : Number(record.walletCreditAmount),
    };
  }

  private toHistoryItem(record: any): TripHistoryItem {
    return {
      id: record.id,
      trip_code: record.code,
      outcome: this.toOutcome(record.outcome),
      scheduled_at: record.scheduledAt.toISOString(),
      ended_at: record.endedAt.toISOString(),
      pickup: record.pickupAddress,
      destination: record.dropAddress,
      company_name: record.company,
      distance_km: record.distanceKm === null || record.distanceKm === undefined ? null : Number(record.distanceKm),
      payout: record.payoutStatus || record.walletCreditAmount !== null
        ? {
          amount: this.toWholeRupees(record.walletCreditAmount ?? 0),
          status: this.toPayoutStatus(record.payoutStatus, record.walletCreditAmount),
          credited_at: record.payoutCreditedAt?.toISOString() ?? null,
        }
        : null,
      issue: this.toHistoryIssue(record.concerns?.[0], false),
    };
  }

  private toHistoryIssue(concern: any, details: boolean): any {
    if (!concern) return null;
    const type = concern.type === 'EMERGENCY' ? 'emergency' : 'concern';
    const status = concern.status === 'APPROVED' ? 'accepted'
      : concern.status === 'REJECTED' ? 'declined' : 'closed_by_admin';
    const summary = { type, status, admin_note: concern.remark ?? null };
    if (!details) return summary;
    return {
      ...summary,
      reason: String(concern.reason).toLowerCase(),
      message: concern.description,
      admin_response: concern.remark ?? null,
      sent_at: concern.createdAt.toISOString(),
      reviewed_at: concern.updatedAt?.toISOString() ?? null,
    };
  }

  private toOutcome(value: string | null): TripHistoryItem['outcome'] {
    switch (value) {
      case 'CLOSED_BY_ADMIN': return 'closed_by_admin';
      case 'RELEASED': return 'released';
      case 'MISSED': return 'missed';
      case 'CANCELLED': return 'cancelled';
      default: return 'completed';
    }
  }

  private toPayoutStatus(value: string | null, amount: unknown): 'credited' | 'none' | 'decided_by_admin' {
    if (value === 'DECIDED_BY_ADMIN') return 'decided_by_admin';
    if (value === 'CREDITED' || Number(amount ?? 0) > 0) return 'credited';
    return 'none';
  }

  private toClosedBy(value: string | null): 'driver' | 'admin' | 'none' {
    if (value === 'ADMIN') return 'admin';
    if (value === 'DRIVER') return 'driver';
    return 'none';
  }

  private toWholeRupees(value: unknown): number {
    return Math.round(Number(value ?? 0));
  }

  private scheduledLabel(scheduledAt: Date, now: Date): string {
    const scheduledDay = this.calendarDay(scheduledAt);
    const today = this.calendarDay(now);
    const tomorrow = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
    const tomorrowDay = { year: tomorrow.getUTCFullYear(), month: tomorrow.getUTCMonth() + 1, day: tomorrow.getUTCDate() };
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone: DISPLAY_TIME_ZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(scheduledAt);

    if (this.sameDay(scheduledDay, today)) return `Today · ${time}`;
    if (this.sameDay(scheduledDay, tomorrowDay)) return `Tomorrow · ${time}`;

    const date = new Intl.DateTimeFormat('en-US', {
      timeZone: DISPLAY_TIME_ZONE,
      month: 'short',
      day: 'numeric',
    }).format(scheduledAt);
    return `${date} · ${time}`;
  }

  private calendarDay(value: Date): { year: number; month: number; day: number } {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: DISPLAY_TIME_ZONE,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(value);
    const numberPart = (type: 'year' | 'month' | 'day'): number =>
      Number(parts.find((part) => part.type === type)?.value);
    return { year: numberPart('year'), month: numberPart('month'), day: numberPart('day') };
  }

  private sameDay(
    left: { year: number; month: number; day: number },
    right: { year: number; month: number; day: number },
  ): boolean {
    return left.year === right.year && left.month === right.month && left.day === right.day;
  }
}
