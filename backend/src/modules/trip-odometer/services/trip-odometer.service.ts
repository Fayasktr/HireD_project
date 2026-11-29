import { TripOdometerVerification, TripPayoutStatus } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../shared/errors/app.error.js';
import { ITripOdometerRepository } from '../repositories/trip-odometer.repository.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  DiscrepancyQueryDto,
  EndOdometerDto,
  OdometerExplanationDto,
  OdometerVerificationResponse,
  ResolveOdometerDiscrepancyDto,
  StartOdometerDto,
} from '../types/trip-odometer.types.js';

export const ODOMETER_DISCREPANCY_THRESHOLD_PERCENT = 10.0;

export interface ITripOdometerService {
  recordStartOdometer(
    driverId: string,
    tripId: string,
    dto: StartOdometerDto
  ): Promise<OdometerVerificationResponse>;
  recordEndOdometer(
    driverId: string,
    tripId: string,
    dto: EndOdometerDto
  ): Promise<OdometerVerificationResponse>;
  submitExplanation(
    driverId: string,
    tripId: string,
    dto: OdometerExplanationDto
  ): Promise<OdometerVerificationResponse>;
  getVerification(tripId: string): Promise<OdometerVerificationResponse>;
  listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (OdometerVerificationResponse & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
    page: number;
    limit: number;
  }>;
  resolveDiscrepancy(
    staffAdminId: string,
    tripId: string,
    dto: ResolveOdometerDiscrepancyDto
  ): Promise<OdometerVerificationResponse>;
}

export interface IOdometerNotificationSender {
  sendToAdmin(input: {
    userId: string;
    title: string;
    body: string;
    type: string;
    data?: Record<string, string>;
  }): Promise<unknown>;
}

export class TripOdometerService implements ITripOdometerService {
  constructor(
    private readonly repository: ITripOdometerRepository,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
    private readonly storage?: PrivateObjectStorage,
    private readonly notificationService?: IOdometerNotificationSender,
  ) {}

  private async resolvePhotoUrl(key: string | null): Promise<string | null> {
    if (!key || !key.trim()) return null;
    if (/^https?:\/\//i.test(key)) return key;
    if (!this.storage) return null;
    try {
      const res = await this.storage.createDownloadUrl(key);
      return res?.viewUrl ?? null;
    } catch (err) {
      logger.warn(
        { key, err: err instanceof Error ? err.message : String(err) },
        'Failed to resolve presigned viewUrl for odometer photo',
      );
      return null;
    }
  }

  private mapEntityToResponse(entity: TripOdometerVerification): OdometerVerificationResponse {
    return {
      id: entity.id,
      tripId: entity.tripId,
      startOdometerReading: Number(entity.startOdometerReading),
      startOdometerPhotoKey: entity.startOdometerPhotoKey,
      endOdometerReading: entity.endOdometerReading ? Number(entity.endOdometerReading) : null,
      endOdometerPhotoKey: entity.endOdometerPhotoKey,
      odometerDistanceKm: entity.odometerDistanceKm ? Number(entity.odometerDistanceKm) : null,
      gpsDistanceKm: entity.gpsDistanceKm ? Number(entity.gpsDistanceKm) : null,
      discrepancyPercent: entity.discrepancyPercent ? Number(entity.discrepancyPercent) : null,
      isDiscrepancyHeld: entity.isDiscrepancyHeld,
      driverExplanation: entity.driverExplanation,
      resolvedById: entity.resolvedById,
      resolutionNote: entity.resolutionNote,
      resolvedAt: entity.resolvedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  async recordStartOdometer(
    driverId: string,
    tripId: string,
    dto: StartOdometerDto
  ): Promise<OdometerVerificationResponse> {
    const trip = await this.repository.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (trip.driverId !== driverId) {
      throw new ForbiddenError('Trip is assigned to another driver');
    }
    if (trip.status !== 'ASSIGNED' && trip.status !== 'ONGOING') {
      throw new ConflictError(`Cannot capture start odometer for trip in status '${trip.status}'`);
    }

    const verification = await this.repository.upsertStartOdometer(
      tripId,
      dto.readingKm,
      dto.photoKey
    );
    return this.mapEntityToResponse(verification);
  }

  async recordEndOdometer(
    driverId: string,
    tripId: string,
    dto: EndOdometerDto
  ): Promise<OdometerVerificationResponse> {
    const trip = await this.repository.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (trip.driverId !== driverId) {
      throw new ForbiddenError('Trip is assigned to another driver');
    }

    const existing = await this.repository.findVerificationByTripId(tripId);
    if (!existing || !existing.startOdometerReading) {
      throw new BadRequestError('Start odometer reading must be captured before capturing end odometer');
    }

    const startReading = Number(existing.startOdometerReading);
    if (dto.readingKm <= startReading) {
      throw new BadRequestError('End odometer reading must be strictly greater than start odometer reading');
    }

    const odometerDistanceKm = Number((dto.readingKm - startReading).toFixed(2));
    let discrepancyPercent: number | undefined;
    let isDiscrepancyHeld = false;

    const hasMissingGpsOrPhoto =
      dto.gpsDistanceKm === undefined ||
      dto.gpsDistanceKm === null ||
      trip.gpsSignalPoor === true ||
      !dto.photoKey?.trim();

    if (hasMissingGpsOrPhoto) {
      isDiscrepancyHeld = true;
    } else if (dto.gpsDistanceKm !== undefined && dto.gpsDistanceKm >= 0) {
      const diff = Math.abs(odometerDistanceKm - dto.gpsDistanceKm);
      discrepancyPercent = Number(((diff / odometerDistanceKm) * 100).toFixed(2));

      // 10% discrepancy SLA rule
      if (discrepancyPercent > ODOMETER_DISCREPANCY_THRESHOLD_PERCENT) {
        isDiscrepancyHeld = true;
      }
    }

    const updated = await this.repository.updateEndOdometer(tripId, {
      endReadingKm: dto.readingKm,
      photoKey: dto.photoKey,
      odometerDistanceKm,
      gpsDistanceKm: dto.gpsDistanceKm,
      discrepancyPercent,
      isDiscrepancyHeld,
    });

    if (isDiscrepancyHeld) {
      await this.repository.updateTripCommercialPayoutStatus(tripId, TripPayoutStatus.HELD_FOR_REVIEW);
    }

    return this.mapEntityToResponse(updated);
  }

  async submitExplanation(
    driverId: string,
    tripId: string,
    dto: OdometerExplanationDto
  ): Promise<OdometerVerificationResponse> {
    const trip = await this.repository.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (trip.driverId !== driverId) {
      throw new ForbiddenError('Trip is assigned to another driver');
    }

    const existing = await this.repository.findVerificationByTripId(tripId);
    if (!existing) {
      throw new NotFoundError('TripOdometerVerification', tripId);
    }
    if (!existing.isDiscrepancyHeld) {
      throw new ConflictError('No active discrepancy hold on this trip odometer');
    }

    const updated = await this.repository.saveDriverExplanation(tripId, dto.explanation);
    return this.mapEntityToResponse(updated);
  }

  async getVerification(tripId: string): Promise<OdometerVerificationResponse> {
    const existing = await this.repository.findVerificationByTripId(tripId);
    if (!existing) {
      throw new NotFoundError('TripOdometerVerification', tripId);
    }
    const base = this.mapEntityToResponse(existing);
    const [startOdometerPhotoUrl, endOdometerPhotoUrl] = await Promise.all([
      this.resolvePhotoUrl(base.startOdometerPhotoKey),
      this.resolvePhotoUrl(base.endOdometerPhotoKey),
    ]);
    return {
      ...base,
      startOdometerPhotoUrl,
      endOdometerPhotoUrl,
    };
  }

  async listDiscrepancies(query: DiscrepancyQueryDto): Promise<{
    items: (OdometerVerificationResponse & {
      trip: {
        id: string;
        code: string;
        company: string;
        driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
      };
    })[];
    total: number;
    page: number;
    limit: number;
  }> {
    const result = await this.repository.listDiscrepancies(query);
    return {
      items: result.items.map((item) => ({
        ...this.mapEntityToResponse(item),
        trip: item.trip,
      })),
      total: result.total,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    };
  }

  async resolveDiscrepancy(
    staffAdminId: string,
    tripId: string,
    dto: ResolveOdometerDiscrepancyDto
  ): Promise<OdometerVerificationResponse> {
    const existing = await this.repository.findVerificationByTripId(tripId);
    if (!existing) {
      throw new NotFoundError('TripOdometerVerification', tripId);
    }

    const originalDistanceKm =
      existing.odometerDistanceKm !== null && existing.odometerDistanceKm !== undefined
        ? Number(existing.odometerDistanceKm)
        : null;

    const resolved = await this.repository.resolveDiscrepancy(tripId, {
      resolvedById: staffAdminId,
      resolutionNote: dto.resolutionNotes,
      resolvedAt: new Date(),
      adjustedDistanceKm: dto.action === 'ADJUST' ? dto.adjustedDistanceKm : undefined,
      originalDistanceKm,
    });

    // Release payout from review to CREDITED
    await this.repository.updateTripCommercialPayoutStatus(tripId, TripPayoutStatus.CREDITED);

    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'ODOMETER_DISCREPANCY_RESOLVED',
      actorType: 'ADMIN',
      actorUserId: staffAdminId,
      summary:
        dto.action === 'ADJUST'
          ? `Odometer distance adjusted (${originalDistanceKm ?? 'N/A'} km → ${dto.adjustedDistanceKm} km)`
          : 'Odometer discrepancy resolved (original distance accepted)',
      reason: dto.resolutionNotes,
      metadata: {
        action: dto.action,
        originalDistanceKm,
        adjustedDistanceKm: dto.action === 'ADJUST' ? dto.adjustedDistanceKm : originalDistanceKm,
      },
    });

    await this.notifyDiscrepancyResolved(
      tripId,
      dto.action,
      originalDistanceKm,
      dto.action === 'ADJUST' ? (dto.adjustedDistanceKm ?? null) : originalDistanceKm,
    );

    return this.mapEntityToResponse(resolved);
  }

  private async notifyDiscrepancyResolved(
    tripId: string,
    action: string,
    originalDistanceKm: number | null,
    finalDistanceKm: number | null,
  ): Promise<void> {
    if (!this.notificationService || !this.repository.findRelevantAdminAndAccountsUserIds) return;
    try {
      const trip = await this.repository.findTripById(tripId);
      const recipientIds = await this.repository.findRelevantAdminAndAccountsUserIds(
        trip?.pickupRegionId ?? null,
      );
      if (recipientIds.length === 0) return;

      const tripLabel = trip?.code ?? tripId;
      const body =
        action === 'ADJUST'
          ? `Odometer distance for trip ${tripLabel} was adjusted (${originalDistanceKm ?? 'N/A'} km → ${finalDistanceKm ?? 'N/A'} km).`
          : `Odometer discrepancy for trip ${tripLabel} was reviewed and accepted (${finalDistanceKm ?? 'N/A'} km).`;

      await Promise.allSettled(
        recipientIds.map((userId) =>
          this.notificationService!.sendToAdmin({
            userId,
            title: 'Odometer Discrepancy Reviewed',
            body,
            type: 'ODOMETER_DISCREPANCY_RESOLVED',
            data: {
              tripId,
              tripCode: tripLabel,
              action,
            },
          }),
        ),
      );
    } catch (err) {
      logger.warn(
        { tripId, err: err instanceof Error ? err.message : String(err) },
        'Failed to notify Admin/Accounts of discrepancy resolution',
      );
    }
  }
}
