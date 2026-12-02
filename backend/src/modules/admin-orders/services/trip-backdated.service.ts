import { INotificationService } from '@/modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@/shared/ports/trip-activity-logger.port.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';
import {
  BackdatedReviewItemDto,
  BackdatedTripRecord,
  CreateBackdatedTripDto,
  IAdminOrdersRepository,
  PendingBackdatedReviewsResponseDto,
} from '../types/admin-orders.types.js';

// back-dated trip creation and maker-checker review workflow
export class TripBackdatedService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly notificationService: INotificationService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  public async createBackdatedTrip(
    dto: CreateBackdatedTripDto,
    creatorAdminId: string,
  ): Promise<BackdatedReviewItemDto> {
    if (!this.repo.createBackdatedTrip) {
      throw new Error('Backdated trip creation repository method is not configured');
    }

    const scheduledAt = dto.scheduledAt instanceof Date ? dto.scheduledAt : new Date(dto.scheduledAt);
    if (scheduledAt.getTime() >= Date.now()) {
      throw new BadRequestError('Offline trip scheduledAt must be in the past');
    }
    if (dto.endOdometerReading <= dto.startOdometerReading) {
      throw new BadRequestError('endOdometerReading must be greater than startOdometerReading');
    }

    const driver = await this.repo.findDriverForDispatch(dto.driverId);
    if (!driver) {
      throw new NotFoundError('Driver', dto.driverId);
    }
    if (dto.pickupRegionId && driver.regionIds && !driver.regionIds.includes(dto.pickupRegionId)) {
      throw new BadRequestError('The driver is not assigned to the trip pickup region.');
    }

    const created = await this.repo.createBackdatedTrip(dto, creatorAdminId);

    await this.activityLogger.recordSafe({
      tripId: created.id,
      eventType: 'TRIP_CREATED',
      actorType: 'ADMIN',
      actorUserId: creatorAdminId,
      toDriverId: dto.driverId,
      summary: `Offline/backdated trip ${created.code} created`,
      reason: dto.justification ?? null,
      metadata: {
        isBackdated: true,
        odometerDistanceKm: created.odometerDistanceKm,
      },
    });

    // notify other admins for maker-checker review
    if (this.repo.findReviewerAdminUserIds) {
      try {
        const reviewerIds = await this.repo.findReviewerAdminUserIds(creatorAdminId);
        await Promise.allSettled(
          reviewerIds.map((userId) =>
            this.notificationService.sendToAdmin({
              userId,
              title: 'Offline Trip Pending Review',
              body: `Offline trip ${created.code} (${created.odometerDistanceKm} km) requires second-admin approval.`,
              type: 'OFFLINE_TRIP_REVIEW_REQUIRED',
              data: {
                tripId: created.id,
                tripCode: created.code,
                creatorAdminId,
              },
            }),
          ),
        );
      } catch (err) {
        logger.warn({ err, tripId: created.id }, 'Failed to send offline trip review alerts');
      }
    }

    return created;
  }

  public async listPendingReviews(
    page = 1,
    limit = 20,
    regionIds?: string[],
  ): Promise<PendingBackdatedReviewsResponseDto> {
    if (!this.repo.findPendingBackdatedReviews) {
      throw new Error('Pending backdated reviews repository method is not configured');
    }
    const { items, total } = await this.repo.findPendingBackdatedReviews(page, limit, regionIds);
    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  public async approveBackdatedTrip(
    tripId: string,
    approverAdminId: string,
  ): Promise<BackdatedTripRecord> {
    const trip = (await this.repo.findDirectTripById?.(tripId)) ?? (await this.repo.findTripById(tripId));
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (!trip.isBackdated) {
      throw new ConflictError('Trip is not flagged as an offline trip');
    }
    if ('backdatedRejectedById' in trip && trip.backdatedRejectedById) {
      throw new ConflictError('Rejected offline trip cannot be approved');
    }
    if (trip.creatorAdminId && trip.creatorAdminId === approverAdminId) {
      throw new ForbiddenError('Anti-self-approval violation: Creator admin cannot approve their own offline trip');
    }
    // idempotent repeat approval
    if (trip.backdatedApprovedById) {
      return {
        id: trip.id,
        code: trip.code,
        isBackdated: trip.isBackdated,
        creatorAdminId: trip.creatorAdminId,
        backdatedApprovedById: trip.backdatedApprovedById,
      };
    }

    const approved = await this.repo.approveBackdatedTrip(tripId, approverAdminId);
    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'BACKDATED_APPROVED',
      actorType: 'ADMIN',
      actorUserId: approverAdminId,
      summary: `Offline trip ${approved.code} approved`,
    });
    return approved;
  }

  public async rejectBackdatedTrip(
    tripId: string,
    reviewerAdminId: string,
    reason: string,
  ): Promise<BackdatedTripRecord> {
    if (!this.repo.rejectBackdatedTrip) {
      throw new Error('Reject backdated trip repository method is not configured');
    }
    const trip = (await this.repo.findDirectTripById?.(tripId)) ?? (await this.repo.findTripById(tripId));
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (!trip.isBackdated) {
      throw new ConflictError('Trip is not flagged as an offline trip');
    }
    if (trip.backdatedApprovedById) {
      throw new ConflictError('Approved offline trip cannot be rejected');
    }
    if (trip.creatorAdminId && trip.creatorAdminId === reviewerAdminId) {
      throw new ForbiddenError('Anti-self-review violation: Creator admin cannot reject their own offline trip');
    }
    // idempotent repeat rejection
    if ('backdatedRejectedById' in trip && trip.backdatedRejectedById) {
      return {
        id: trip.id,
        code: trip.code,
        isBackdated: trip.isBackdated,
        creatorAdminId: trip.creatorAdminId,
        backdatedApprovedById: trip.backdatedApprovedById,
        backdatedRejectedById: trip.backdatedRejectedById,
        backdatedRejectionReason: trip.backdatedRejectionReason,
      };
    }

    const rejected = await this.repo.rejectBackdatedTrip(tripId, reviewerAdminId, reason.trim());
    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'BACKDATED_REJECTED',
      actorType: 'ADMIN',
      actorUserId: reviewerAdminId,
      summary: `Offline trip ${rejected.code} rejected`,
      reason: reason.trim(),
    });
    return rejected;
  }
}
