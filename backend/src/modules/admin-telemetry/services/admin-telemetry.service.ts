/**
 * ==============================================================================
 * Admin Telemetry Service: Domain Logic & Live Telemetry Computation (S in MVCS)
 * File: admin-telemetry.service.ts (Full Dot Notation per agent.md)
 * Strictly enforces Decimal-to-number defensive conversion, dynamic ETAs, and zero credential leakage
 * ==============================================================================
 */

import {
  IAdminTelemetryRepository,
  IAdminTelemetryService,
  LiveTripDto,
  LiveTripRecord,
  LiveTripsQueryDto,
  LiveTripsResponseData,
  DecimalLike,
} from '../types/admin-telemetry.types';
import { hasPriceVisibility, hasTripOtpVisibility } from '@shared/constants/staff-roles';
import { ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';
import {
  buildTripCategoryView,
  mapCommercialForViewer,
  resolveTripEditLock,
} from './trip-category-view.mapper';
import {
  buildTripClosureDto,
  buildTripEvidenceDto,
  buildTripExpensesDto,
  buildTripPayoutSnapshotDto,
  buildTripReviewDto,
} from './trip-evidence.mapper';

export class AdminTelemetryService implements IAdminTelemetryService {
  constructor(
    private readonly repository: IAdminTelemetryRepository,
    private readonly storage?: PrivateObjectStorage,
  ) {}

  /**
   * Defensively converts Prisma Decimal or Decimal-like values to standard JavaScript numbers
   */
  private toDecimalNumber(val: DecimalLike | null | undefined): number | null {
    if (val === null || val === undefined) return null;
    if (typeof val === 'number') return isNaN(val) ? null : val;
    if (typeof val === 'string') {
      const parsed = Number(val);
      return isNaN(parsed) ? null : parsed;
    }
    if (typeof (val as { toNumber?: () => number }).toNumber === 'function') {
      return (val as { toNumber: () => number }).toNumber();
    }
    if (typeof (val as { toString?: () => string }).toString === 'function') {
      const parsed = Number((val as { toString: () => string }).toString());
      return isNaN(parsed) ? null : parsed;
    }
    return null;
  }

  /**
   * Maps a raw database record to a secure, sanitized LiveTripDto
   */
  private mapRecordToDto(record: LiveTripRecord, showPrices: boolean, showOtp = true): LiveTripDto {
    const now = Date.now();
    const scheduledTime = new Date(record.scheduledAt).getTime();
    const startedTime = record.startedAt ? new Date(record.startedAt).getTime() : null;

    let elapsedMinutes: number | null = null;
    let etaMinutesRemaining = record.etaMinutes;
    let isDelayed = false;

    if (record.status === 'ONGOING' && startedTime) {
      elapsedMinutes = Math.max(0, Math.floor((now - startedTime) / 60000));
      etaMinutesRemaining = Math.max(0, record.etaMinutes - elapsedMinutes);
      isDelayed = elapsedMinutes > record.etaMinutes;
    } else if (record.status === 'ASSIGNED') {
      elapsedMinutes = 0;
      etaMinutesRemaining = record.etaMinutes;
      isDelayed = scheduledTime < now;
    }

    const pickupLat = this.toDecimalNumber(record.pickupLatitude) ?? 0;
    const pickupLng = this.toDecimalNumber(record.pickupLongitude) ?? 0;
    const destLat = this.toDecimalNumber(record.destinationLatitude) ?? 0;
    const destLng = this.toDecimalNumber(record.destinationLongitude) ?? 0;
    const totalDistance = this.toDecimalNumber(record.distanceKm) ?? 0;

    let currentLat: number | null = null;
    let currentLng: number | null = null;
    let distanceRemainingKm: number | null = totalDistance;

    if (record.status === 'ONGOING') {
      currentLat = this.toDecimalNumber(record.startLatitude) ?? pickupLat;
      currentLng = this.toDecimalNumber(record.startLongitude) ?? pickupLng;

      if (record.etaMinutes > 0) {
        const fractionRemaining = Math.max(0, Math.min(1, etaMinutesRemaining / record.etaMinutes));
        distanceRemainingKm = Number((totalDistance * fractionRemaining).toFixed(2));
      } else {
        distanceRemainingKm = 0;
      }
    } else {
      currentLat = pickupLat;
      currentLng = pickupLng;
      distanceRemainingKm = totalDistance;
    }

    const latestConcern = record.concerns && record.concerns.length > 0 ? record.concerns[0] : null;

    return {
      id: record.id,
      code: record.code,
      status: record.status as 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'CANCELLED',
      orderId: record.orderId,
      orderCode: record.order?.code ?? null,
      orderStatus: record.order?.status ?? null,
      recoveryOrderId: record.recoveryOrderId ?? null,
      requiresRescueDriver: record.requiresRescueDriver,
      company: {
        id: record.order?.company?.id ?? record.order?.companyId ?? null,
        name: record.order?.company?.companyName ?? record.company,
        contactPerson: record.contactName || record.order?.company?.contactPerson || null,
        contactPhone: record.contactPhone || record.order?.company?.contactPhone || null,
      },
      contact: {
        name: record.contactName || record.order?.company?.contactPerson || null,
        phone: record.contactPhone || record.order?.company?.contactPhone || null,
        email: record.contactEmail ?? null,
        additionalPhones: record.additionalPhones ?? [],
      },
      driver: {
        id: record.driver.id,
        driverCode: record.driver.driverCode,
        fullName: record.driver.fullName,
        phone: record.driver.phone,
        ...(record.driver.driverType !== undefined ? { driverType: record.driver.driverType } : {}),
        vehicleTypes: record.driver.vehicleTypes,
        fuelTypes: record.driver.fuelTypes,
        gearTypes: record.driver.gearTypes,
        status: record.driver.status,
      },
      vehicle: {
        id: record.order?.vehicle?.id ?? null,
        registrationNumber: record.order?.vehicle?.registrationNumber ?? null,
        model: record.order?.vehicle?.makeAndModel ?? null,
        vehicleNeeded: record.vehicleNeeded,
        fuelType: record.order?.vehicle?.fuelType ?? null,
        transmission: record.order?.vehicle?.transmission ?? null,
      },
      route: {
        pickupAddress: record.pickupAddress,
        dropAddress: record.dropAddress,
        pickupCoordinates: {
          latitude: pickupLat,
          longitude: pickupLng,
        },
        destinationCoordinates: {
          latitude: destLat,
          longitude: destLng,
        },
        distanceKm: totalDistance,
        routeShortLabel: record.routeShortLabel,
      },
      telemetry: {
        currentLatitude: currentLat,
        currentLongitude: currentLng,
        lastPingAt: record.startedAt ? new Date(record.startedAt).toISOString() : null,
        etaMinutesRemaining,
        distanceRemainingKm,
      },
      isDashboardDelayed: record.isDashboardDelayed,
      timing: {
        scheduledAt: new Date(record.scheduledAt).toISOString(),
        startedAt: record.startedAt ? new Date(record.startedAt).toISOString() : null,
        elapsedMinutes,
        etaMinutes: record.etaMinutes,
        isDelayed,
      },
      concern: {
        isPending: record.concernPending,
        type: latestConcern?.type ?? null,
        reason: record.concernReason ?? latestConcern?.reason ?? null,
        description: record.concernDescription ?? latestConcern?.description ?? null,
        raisedAt: record.concernRaisedAt ? new Date(record.concernRaisedAt).toISOString() : (latestConcern?.createdAt ? new Date(latestConcern.createdAt).toISOString() : null),
      },
      startSelfieVerified: Boolean(record.startSelfiePath),
      closeSelfieVerified: Boolean(record.closeSelfiePath),
      dropOtp: showOtp ? (record.dropOtp ?? null) : null,
      yardReceiverOtp: showOtp ? (record.yardReceiverOtp ?? null) : null,
      b2cLinkOtp: showOtp ? (record.b2cLinkOtp ?? null) : null,
      ...(record.entityType !== undefined ? { entityType: record.entityType } : {}),
      ...(record.category !== undefined ? { category: record.category } : {}),
      ...(record.b2cType !== undefined ? { b2cType: record.b2cType ?? null } : {}),
      ...(record.otpRequired !== undefined ? { otpRequired: record.otpRequired } : {}),
      ...(record.customChecklistConfig !== undefined ? { customChecklistConfig: record.customChecklistConfig ?? null } : {}),
      ...(record.b2cDetail !== undefined
        ? {
            b2cDetail: record.b2cDetail
              ? {
                  customerName: record.b2cDetail.customerName,
                  customerPhone: record.b2cDetail.customerPhone,
                  customerEmail: record.b2cDetail.customerEmail ?? null,
                  extraContactPhone: record.b2cDetail.extraContactPhone ?? null,
                  trackingToken: record.b2cDetail.trackingToken,
                  customerRating: record.b2cDetail.customerRating ?? null,
                  customerFeedback: record.b2cDetail.customerFeedback ?? null,
                  isOnTime: record.b2cDetail.isOnTime ?? null,
                  invoicedAt: record.b2cDetail.invoicedAt
                    ? new Date(record.b2cDetail.invoicedAt).toISOString()
                    : null,
                }
              : null,
          }
        : {}),
      notes: record.notes,
      pickupRegionId: record.pickupRegionId ?? null,
      ...resolveTripEditLock(record.status),
      isAmountEditable: !(record.isBilledInStatement || Boolean(record.b2cDetail?.invoicedAt)),
      amountEditLockReason:
        record.isBilledInStatement || Boolean(record.b2cDetail?.invoicedAt)
          ? 'Trip amount is locked because this trip is already included in a submitted statement or invoice'
          : null,
      isBackdated: record.isBackdated ?? false,
      manualEvidence: record.manualEvidence ?? false,
      backdatedApprovedById: record.backdatedApprovedById ?? null,
      backdatedRejectedById: record.backdatedRejectedById ?? null,
      backdatedJustification: record.backdatedJustification ?? null,
      backdatedRejectionReason: record.backdatedRejectionReason ?? null,
      categoryView: buildTripCategoryView(
        showOtp ? record : { ...record, dropOtp: null, yardReceiverOtp: null, b2cLinkOtp: null },
      ),
      commercial: mapCommercialForViewer(record, showPrices),
      ...(record.odometerVerification !== undefined
        ? {
            odometerVerification: record.odometerVerification
              ? {
                  isDiscrepancyHeld: record.odometerVerification.isDiscrepancyHeld,
                  discrepancyPercent: this.toDecimalNumber(record.odometerVerification.discrepancyPercent),
                  odometerDistanceKm: this.toDecimalNumber(record.odometerVerification.odometerDistanceKm),
                  gpsDistanceKm: this.toDecimalNumber(record.odometerVerification.gpsDistanceKm),
                }
              : null,
          }
        : {}),
      createdAt: new Date(record.createdAt).toISOString(),
      updatedAt: new Date(record.updatedAt).toISOString(),
    };
  }

  /**
   * Retrieves active ongoing trips and computes telemetry, dynamic ETAs, and aggregate summaries
   */
  public async getLiveTrips(query: LiveTripsQueryDto, viewerRole?: string, canViewPrices?: boolean): Promise<LiveTripsResponseData> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;

    const { records, total, summary } = await this.repository.findLiveTrips(query);
    const showPrices = viewerRole === undefined || hasPriceVisibility({ role: viewerRole, canViewPrices });
    const showOtp = viewerRole === undefined || hasTripOtpVisibility(viewerRole);
    const trips = records.map((record) => this.mapRecordToDto(record, showPrices, showOtp));
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      summary,
      trips,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    };
  }

  /**
   * Retrieves a single live ongoing trip by ID
   */
  public async getLiveTripById(tripId: string, viewerRole?: string, regionIds?: string[], canViewPrices?: boolean): Promise<LiveTripDto> {
    const record = await this.repository.findLiveTripById(tripId);
    if (!record) {
      throw new NotFoundError('Trip', tripId);
    }
    if (regionIds && (!record.pickupRegionId || !regionIds.includes(record.pickupRegionId))) {
      throw new ForbiddenError('You do not have access to this trip\'s region.');
    }

    const showPrices = viewerRole === undefined || hasPriceVisibility({ role: viewerRole, canViewPrices });
    const showOtp = viewerRole === undefined || hasTripOtpVisibility(viewerRole);
    const baseDto = this.mapRecordToDto(record, showPrices, showOtp);
    const canViewChecklistPhotos = viewerRole === 'SUPER_ADMIN' || regionIds !== undefined;
    const [evidence, expenses] = await Promise.all([
      buildTripEvidenceDto(record, canViewChecklistPhotos, this.storage),
      buildTripExpensesDto(record, showPrices, this.storage),
    ]);

    return {
      ...baseDto,
      ...(record.odometerVerification
        ? {
            odometerVerification: {
              ...baseDto.odometerVerification!,
              startOdometerReading: this.toDecimalNumber(record.odometerVerification.startOdometerReading),
              endOdometerReading: this.toDecimalNumber(record.odometerVerification.endOdometerReading),
              startOdometerPhotoKey: record.odometerVerification.startOdometerPhotoKey ?? null,
              endOdometerPhotoKey: record.odometerVerification.endOdometerPhotoKey ?? null,
              driverExplanation: record.odometerVerification.driverExplanation ?? null,
              resolvedAt: record.odometerVerification.resolvedAt
                ? new Date(record.odometerVerification.resolvedAt).toISOString()
                : null,
              resolutionNote: record.odometerVerification.resolutionNote ?? null,
            },
          }
        : {}),
      evidence,
      closure: buildTripClosureDto(record),
      expenses,
      payoutSnapshot: buildTripPayoutSnapshotDto(record, showPrices),
      outsourcedShareStatus: record.outsourcedShareStatus,
      review: buildTripReviewDto(record),
    };
  }
}
