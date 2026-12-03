/**
 * ==============================================================================
 * Admin Telemetry Repository: Prisma ORM Implementation (ADM-020 / US-047)
 * File: admin-telemetry.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates all database queries for live ongoing trips and telemetry
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import { calculateChartPayout, ChartBand } from '@shared/payout/driver-chart-payout.calculator';
import { delayedTripCondition, isDashboardTripDelayed } from '@shared/utils/dashboard-trip-delay.util';
import {
  IAdminTelemetryRepository,
  LiveTripRecord,
  LiveTripsQueryDto,
  LiveTripsSummaryDto,
} from '../types/admin-telemetry.types';

const liveTripInclude = {
  driver: {
    select: {
      id: true,
      driverCode: true,
      driverType: true,
      vehicleTypes: true,
      fuelTypes: true,
      gearTypes: true,
      status: true,
      user: {
        select: {
          fullName: true,
          phone: true,
        },
      },
    },
  },
  route: true,
  contact: true,
  execution: true,
  closure: true,
  commercial: true,
  payoutSnapshot: true,
  review: true,
  expenses: {
    orderBy: { createdAt: 'asc' as const },
  },
  b2cDetail: true,
  statementLineItems: {
    select: {
      statement: {
        select: { status: true },
      },
    },
  },
  odometerVerification: {
    select: {
      isDiscrepancyHeld: true,
      discrepancyPercent: true,
      odometerDistanceKm: true,
      gpsDistanceKm: true,
      startOdometerReading: true,
      endOdometerReading: true,
      startOdometerPhotoKey: true,
      endOdometerPhotoKey: true,
      driverExplanation: true,
      resolvedAt: true,
      resolutionNote: true,
    },
  },
  order: {
    select: {
      id: true,
      code: true,
      status: true,
      companyId: true,
      deliveryOtp: true,
      yardReceiverOtp: true,
      b2cLinkOtp: true,
      fare: {
        select: {
          amount: true,
        },
      },
      contact: {
        select: {
          contactName: true,
          contactPhone: true,
          contactEmail: true,
          additionalPhones: true,
        },
      },
      company: {
        select: {
          id: true,
          companyName: true,
          contactPerson: true,
          user: {
            select: {
              phone: true,
            },
          },
        },
      },
      vehicleRequirement: {
        select: {
          vehicle: {
            select: {
              id: true,
              makeAndModel: true,
              registrationNumber: true,
              vehicleType: true,
              fuelType: true,
              transmission: true,
            },
          },
        },
      },
    },
  },
  concerns: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      type: true,
      reason: true,
      description: true,
      status: true,
      createdAt: true,
    },
  },
} satisfies Prisma.TripInclude;

type LiveTripPrismaRow = Prisma.TripGetPayload<{ include: typeof liveTripInclude }>;

export class PrismaAdminTelemetryRepository implements IAdminTelemetryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Builds the Prisma where clause based on query filters
   */
  private buildWhereClause(query: LiveTripsQueryDto): Prisma.TripWhereInput {
    const where: Prisma.TripWhereInput = {};

    // Status filter
    if (query.status === 'CLOSED') {
      where.status = 'CLOSED';
    } else if (query.status === 'CANCELLED') {
      where.status = 'CANCELLED';
    } else if (query.status === 'UNASSIGNED') {
      where.id = { in: [] };
    } else if (query.status === 'ASSIGNED') {
      const assignedStatuses = ['ASSIGNED', 'DRIVER_REACHED_PICKUP'] as const;
      where.status = query.includeCompleted
        ? { in: [...assignedStatuses, 'CLOSED'] }
        : { in: [...assignedStatuses] };
    } else if (query.status === 'ALL_ACTIVE') {
      const activeStatuses = [
        'ONGOING',
        'DRIVER_REACHED_PICKUP',
        'DRIVER_REACHED_DESTINATION',
        'ISSUE_IN_BETWEEN_TRIP',
        'ASSIGNED',
      ] as const;
      where.status = query.includeCompleted
        ? { in: [...activeStatuses, 'CLOSED'] }
        : { in: [...activeStatuses] };
    } else {
      const ongoingStatuses = ['ONGOING', 'DRIVER_REACHED_DESTINATION', 'ISSUE_IN_BETWEEN_TRIP'] as const;
      where.status = query.includeCompleted
        ? { in: [...ongoingStatuses, 'CLOSED'] }
        : { in: [...ongoingStatuses] };
    }

    // Phase 2 classification & workflow filters
    if (query.entityType) {
      where.entityType = query.entityType;
    }
    if (query.category) {
      where.category = query.category;
    }
    if (query.b2cType) {
      where.b2cType = query.b2cType;
    }
    if (Array.isArray(query.regionIds) && query.regionIds.length > 0) {
      where.pickupRegionId = { in: query.regionIds };
    } else if (query.regionId) {
      where.pickupRegionId = query.regionId;
    }
    if (typeof query.isBackdated === 'boolean') {
      where.isBackdated = query.isBackdated;
    }
    const discrepancyFilter = query.hasDiscrepancy ?? query.isDiscrepancyHeld;
    if (typeof discrepancyFilter === 'boolean') {
      where.odometerVerification = discrepancyFilter
        ? { is: { isDiscrepancyHeld: true } }
        : { isNot: { isDiscrepancyHeld: true } };
    }
    if (query.date) {
      where.scheduledAt = {
        gte: new Date(`${query.date}T00:00:00.000Z`),
        lte: new Date(`${query.date}T23:59:59.999Z`),
      };
    } else if (query.fromDate || query.toDate) {
      where.scheduledAt = {
        ...(query.fromDate ? { gte: new Date(`${query.fromDate}T00:00:00.000Z`) } : {}),
        ...(query.toDate ? { lte: new Date(`${query.toDate}T23:59:59.999Z`) } : {}),
      };
    }

    // Company filter
    if (query.companyId) {
      where.order = {
        companyId: query.companyId,
      };
    }

    // Driver filter
    if (query.driverId) {
      where.driverId = query.driverId;
    }

    // Full-text search across relevant identifiers and text fields
    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { route: { pickupAddress: { contains: term, mode: 'insensitive' } } },
        { route: { dropAddress: { contains: term, mode: 'insensitive' } } },
        { company: { contains: term, mode: 'insensitive' } },
        { driver: { user: { fullName: { contains: term, mode: 'insensitive' } } } },
        { driver: { driverCode: { contains: term, mode: 'insensitive' } } },
        { order: { code: { contains: term, mode: 'insensitive' } } },
        {
          order: {
            vehicleRequirement: {
              vehicle: { registrationNumber: { contains: term, mode: 'insensitive' } },
            },
          },
        },
      ];
    }

    return where;
  }

  private buildOrderBy(
    sortBy: LiveTripsQueryDto['sortBy'],
    sortOrder: 'asc' | 'desc'
  ): Prisma.TripOrderByWithRelationInput {
    if (sortBy === 'startedAt') {
      return { execution: { startedAt: sortOrder } };
    }
    if (sortBy === 'etaMinutes') {
      return { route: { etaMinutes: sortOrder } };
    }
    return { [sortBy ?? 'scheduledAt']: sortOrder };
  }

  private mapToLiveTripRecord(
    row: LiveTripPrismaRow,
    now = new Date(),
    activeChart?: { salaryPayoutPercent?: unknown; bands: ChartBand[] } | null
  ): LiveTripRecord {
    const route = row.route;
    const execution = row.execution;
    const latestConcern = row.concerns?.[0] ?? null;
    const vehicle = row.order?.vehicleRequirement?.vehicle ?? null;
    const orderFareAmount = (row.order as { fare?: { amount?: Prisma.Decimal | null } | null } | null)?.fare?.amount ?? null;
    const effectiveTripAmount = row.commercial?.tripAmount ?? orderFareAmount;

    let effectiveWalletCredit: Prisma.Decimal | number | null =
      row.commercial?.walletCreditAmount ??
      row.payoutSnapshot?.outsourcedAmount ??
      row.payoutSnapshot?.calculatedAmount ??
      null;

    if (
      effectiveWalletCredit == null &&
      activeChart &&
      (row.driver?.driverType === 'SALARIED' || row.driver?.driverType === 'COMMISSION') &&
      route?.distanceKm != null
    ) {
      const calc = calculateChartPayout({
        driverType: row.driver.driverType,
        distanceKm: route.distanceKm,
        startedAt: execution?.startedAt ?? row.scheduledAt,
        bands: activeChart.bands,
        salaryPayoutPercent: (activeChart.salaryPayoutPercent as Prisma.Decimal | number | string | null) ?? null,
      });
      effectiveWalletCredit = calc?.calculatedAmount ?? null;
    }

    return {
      id: row.id,
      code: row.code,
      orderId: row.orderId,
      driverId: row.driverId,
      status: row.status as LiveTripRecord['status'],
      isDashboardDelayed: isDashboardTripDelayed(row.status, row.scheduledAt, now),
      scheduledAt: row.scheduledAt,
      pickupLatitude: route?.pickupLatitude ?? 0,
      pickupLongitude: route?.pickupLongitude ?? 0,
      destinationLatitude: route?.destinationLatitude ?? 0,
      destinationLongitude: route?.destinationLongitude ?? 0,
      pickupAddress: route?.pickupAddress ?? '',
      dropAddress: route?.dropAddress ?? '',
      routeShortLabel: route?.routeShortLabel ?? null,
      company: row.company,
      vehicleNeeded: route?.vehicleNeeded ?? '',
      distanceKm: route?.distanceKm ?? 0,
      etaMinutes: route?.etaMinutes ?? 0,
      contactName: row.contact?.contactName || row.order?.contact?.contactName || '',
      contactPhone: row.contact?.contactPhone || row.order?.contact?.contactPhone || '',
      contactCompanyLabel: row.contact?.contactCompanyLabel ?? '',
      contactEmail: row.order?.contact?.contactEmail ?? null,
      additionalPhones: row.order?.contact?.additionalPhones ?? [],
      notes: row.notes,
      concernPending: latestConcern?.status === 'PENDING_REVIEW',
      concernReason: latestConcern?.reason ?? null,
      concernDescription: latestConcern?.description ?? null,
      concernRaisedAt: latestConcern?.createdAt ?? null,
      startSelfiePath: execution?.startSelfiePath ?? null,
      closeSelfiePath: execution?.closeSelfiePath ?? null,
      dropOtp: execution?.dropOtp ?? row.order?.deliveryOtp ?? null,
      yardReceiverOtp: execution?.yardReceiverOtp ?? row.order?.yardReceiverOtp ?? null,
      b2cLinkOtp: execution?.b2cLinkOtp ?? row.order?.b2cLinkOtp ?? null,
      entityType: row.entityType,
      category: row.category,
      b2cType: row.b2cType ?? null,
      otpRequired: row.otpRequired,
      customChecklistConfig: row.customChecklistConfig ?? null,
      vehiclePhotos: execution?.vehiclePhotos ?? null,
      secondaryVehiclePhotos: execution?.secondaryVehiclePhotos ?? null,
      closeVehiclePhotos: execution?.closeVehiclePhotos ?? null,
      handoverChecklist: execution?.handoverChecklist ?? null,
      customChecklistItems: execution?.customChecklistItems ?? null,
      startOdometerReading: execution?.startOdometerReading ?? null,
      startOdometerPhotoPath: execution?.startOdometerPhotoPath ?? null,
      endOdometerReading: execution?.endOdometerReading ?? null,
      endOdometerPhotoPath: execution?.endOdometerPhotoPath ?? null,
      odometerDistanceKm: execution?.odometerDistanceKm ?? null,
      gpsDistanceKm: execution?.gpsDistanceKm ?? null,
      discrepancyPercent: execution?.discrepancyPercent ?? null,
      gpsSignalPoor: execution?.gpsSignalPoor ?? false,
      driverExplanation: execution?.driverExplanation ?? null,
      endLatitude: execution?.endLatitude ?? null,
      endLongitude: execution?.endLongitude ?? null,
      endedAt: execution?.endedAt ?? null,
      backdatedEvidencePhotos: row.backdatedEvidencePhotos ?? null,
      isBackdated: row.isBackdated,
      manualEvidence: row.manualEvidence,
      pickupRegionId: row.pickupRegionId ?? null,
      isBilledInStatement: Array.isArray(row.statementLineItems)
        ? row.statementLineItems.some((li) => li.statement.status !== 'DRAFT')
        : false,
      backdatedApprovedById: row.backdatedApprovedById ?? null,
      backdatedRejectedById: row.backdatedRejectedById ?? null,
      backdatedJustification: row.backdatedJustification ?? null,
      backdatedRejectionReason: row.backdatedRejectionReason ?? null,
      commercial:
        row.commercial || effectiveTripAmount != null || effectiveWalletCredit != null
          ? {
              tripAmount: effectiveTripAmount,
              driverSplitPercent: row.commercial?.driverSplitPercent ?? null,
              companySplitPercent: row.commercial?.companySplitPercent ?? null,
              walletCreditAmount: effectiveWalletCredit,
              payoutStatus: row.commercial?.payoutStatus ?? null,
              payoutHoldStatus: row.commercial?.payoutHoldStatus ?? 'NONE',
              appliedDriverType: row.commercial?.appliedDriverType ?? row.driver?.driverType ?? null,
            }
          : null,
      b2cDetail: row.b2cDetail
        ? {
            customerName: row.b2cDetail.customerName,
            customerPhone: row.b2cDetail.customerPhone,
            customerEmail: row.b2cDetail.customerEmail ?? null,
            extraContactPhone: row.b2cDetail.extraContactPhone ?? null,
            trackingToken: row.b2cDetail.trackingToken,
            customerRating: row.b2cDetail.customerRating ?? null,
            customerFeedback: row.b2cDetail.customerFeedback ?? null,
            isOnTime: row.b2cDetail.isOnTime ?? null,
            invoicedAt: row.b2cDetail.invoicedAt ?? null,
          }
        : null,
      odometerVerification: row.odometerVerification
        ? {
            isDiscrepancyHeld: row.odometerVerification.isDiscrepancyHeld,
            discrepancyPercent: row.odometerVerification.discrepancyPercent,
            odometerDistanceKm: row.odometerVerification.odometerDistanceKm,
            gpsDistanceKm: row.odometerVerification.gpsDistanceKm,
            startOdometerReading: row.odometerVerification.startOdometerReading,
            endOdometerReading: row.odometerVerification.endOdometerReading,
            startOdometerPhotoKey: row.odometerVerification.startOdometerPhotoKey,
            endOdometerPhotoKey: row.odometerVerification.endOdometerPhotoKey,
            driverExplanation: row.odometerVerification.driverExplanation,
            resolvedAt: row.odometerVerification.resolvedAt,
            resolutionNote: row.odometerVerification.resolutionNote,
          }
        : null,
      closure: row.closure
        ? {
            outcome: row.closure.outcome ?? null,
            closedBy: row.closure.closedBy ?? null,
            closureNote: row.closure.closureNote ?? null,
            closureNotedAt: row.closure.closureNotedAt ?? null,
          }
        : null,
      payoutSnapshot: row.payoutSnapshot
        ? {
            driverType: row.payoutSnapshot.driverType,
            distanceKm: row.payoutSnapshot.distanceKm,
            baseRate: row.payoutSnapshot.baseRate,
            applicablePercent: row.payoutSnapshot.applicablePercent,
            isAfterEightPm: row.payoutSnapshot.isAfterEightPm,
            calculatedAmount: row.payoutSnapshot.calculatedAmount,
            outsourcedAmount: row.payoutSnapshot.outsourcedAmount ?? null,
            isHeldForReview: row.payoutSnapshot.isHeldForReview,
            holdReason: row.payoutSnapshot.holdReason ?? null,
            releasedAt: row.payoutSnapshot.releasedAt ?? null,
          }
        : null,
      review: row.review
        ? {
            rating: row.review.rating,
            comment: row.review.comment ?? null,
            createdAt: row.review.createdAt,
          }
        : null,
      expenses: row.expenses?.map((exp) => ({
        id: exp.id,
        type: exp.type,
        amount: exp.amount,
        description: exp.description ?? null,
        status: exp.status,
        approvedAmount: exp.approvedAmount ?? null,
        rejectionReason: exp.rejectionReason ?? null,
        receiptPath: exp.receiptPath ?? null,
        createdAt: exp.createdAt,
        reviewedAt: exp.reviewedAt ?? null,
      })),
      startLatitude: execution?.startLatitude ?? null,
      startLongitude: execution?.startLongitude ?? null,
      startedAt: execution?.startedAt ?? null,
      completedAt: execution?.completedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      driver: {
        id: row.driver.id,
        driverCode: row.driver.driverCode,
        fullName: row.driver.user?.fullName ?? '',
        phone: row.driver.user?.phone ?? '',
        driverType: row.driver.driverType ?? null,
        vehicleTypes: row.driver.vehicleTypes,
        fuelTypes: row.driver.fuelTypes,
        gearTypes: row.driver.gearTypes,
        status: row.driver.status,
      },
      recoveryOrderId: row.recoveryOrderId,
      requiresRescueDriver: (row.recoveryDetails as { requiresRescueDriver?: boolean } | null)?.requiresRescueDriver === true,
      order: row.order
        ? {
            id: row.order.id,
            code: row.order.code,
            status: row.order.status,
            companyId: row.order.companyId,
            company: row.order.company
              ? {
                  id: row.order.company.id,
                  companyName: row.order.company.companyName,
                  contactPerson: row.order.company.contactPerson,
                  contactPhone: row.order.company.user?.phone ?? null,
                }
              : null,
            vehicle: vehicle
              ? {
                  id: vehicle.id,
                  makeAndModel: vehicle.makeAndModel,
                  registrationNumber: vehicle.registrationNumber,
                  vehicleType: vehicle.vehicleType,
                  fuelType: vehicle.fuelType,
                  transmission: vehicle.transmission,
                }
              : null,
          }
        : null,
      concerns: row.concerns?.map((c) => ({
        id: c.id,
        type: c.type,
        reason: c.reason,
        description: c.description,
        status: c.status,
        createdAt: c.createdAt,
      })),
    };
  }

  /**
   * Retrieves active ongoing trips matching filters with pagination and aggregates
   */
  public async findLiveTrips(query: LiveTripsQueryDto): Promise<{
    records: LiveTripRecord[];
    total: number;
    summary: LiveTripsSummaryDto;
  }> {
    const now = new Date();
    const where = this.buildWhereClause(query);
    if (query.delayed) where.AND = [delayedTripCondition(now)];
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy ?? 'scheduledAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const orderBy = this.buildOrderBy(sortBy, sortOrder);

    const [records, total, [counts], activeChart] =
      await Promise.all([
        this.prisma.trip.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: liveTripInclude,
        }),
        this.prisma.trip.count({ where }),
        // Keep global counters and the full-minute delay threshold used by the live summary.
        this.prisma.$queryRaw<Array<{
          totalOngoing: bigint;
          totalAssigned: bigint;
          totalDelayed: bigint;
        }>>`
          SELECT
            COUNT(*) FILTER (WHERE t.status = 'ONGOING') AS "totalOngoing",
            COUNT(*) FILTER (WHERE t.status = 'ASSIGNED') AS "totalAssigned",
            COUNT(*) FILTER (
              WHERE (t.status = 'ASSIGNED' AND t.scheduled_at < ${now}::timestamptz)
                OR (t.status = 'ONGOING'
                  AND date_trunc('milliseconds', e.started_at) <= ${now}::timestamptz
                    - (COALESCE(r.eta_minutes, 0)::bigint + 1) * INTERVAL '1 minute')
            ) AS "totalDelayed"
          FROM trips t
          LEFT JOIN trip_executions e ON e.trip_id = t.id AND t.status = 'ONGOING'
          LEFT JOIN trip_routes r ON r.trip_id = t.id AND t.status = 'ONGOING'
          WHERE t.status IN ('ONGOING', 'ASSIGNED')
        `,
        this.prisma.driverPayoutChart.findFirst({
          where: { isActive: true },
          include: { bands: true },
          orderBy: { effectiveFrom: 'desc' },
        }),
      ]);

    return {
      records: records.map((row) => this.mapToLiveTripRecord(row, now, activeChart)),
      total,
      summary: {
        totalOngoing: Number(counts.totalOngoing),
        totalAssigned: Number(counts.totalAssigned),
        totalDelayed: Number(counts.totalDelayed),
      },
    };
  }

  /**
   * Finds a single live trip by ID with full relations
   */
  public async findLiveTripById(tripId: string): Promise<LiveTripRecord | null> {
    const [record, activeChart] = await Promise.all([
      this.prisma.trip.findUnique({
        where: { id: tripId },
        include: liveTripInclude,
      }),
      this.prisma.driverPayoutChart.findFirst({
        where: { isActive: true },
        include: { bands: true },
        orderBy: { effectiveFrom: 'desc' },
      }),
    ]);

    if (!record) {
      return null;
    }

    const trip = this.mapToLiveTripRecord(record, new Date(), activeChart);
    if (trip.driver.driverType !== 'OUTSOURCED') return trip;
    if (!record.payoutSnapshot?.outsourcedAmount?.greaterThan(0)) {
      return { ...trip, outsourcedShareStatus: 'MISSING' };
    }

    const proposal = await this.prisma.approvalRequest.findFirst({
      where: { requestType: 'OUTSOURCED_PAYOUT', targetType: 'TRIP', targetId: tripId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { status: true, outsourcedReviewStage: true },
    });
    return {
      ...trip,
      outsourcedShareStatus: proposal?.status === 'PENDING' ? proposal.outsourcedReviewStage ?? undefined
        : proposal?.status === 'REJECTED' ? 'REJECTED'
        : 'AGREED',
    };
  }
}
