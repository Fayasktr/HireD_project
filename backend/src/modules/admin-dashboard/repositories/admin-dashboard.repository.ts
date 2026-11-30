import { regionalApprovalWhere } from '@shared/utils/approval-region-scope.util.js';
import {
  ApprovalStatus,
  AvailabilityResponseStatus,
  ConcernStatus,
  DriverDocumentStatus,
  DriverStatus,
  DriverVerificationStage,
  LeaveRequestStatus,
  OrderStatus,
  Prisma,
  PrismaClient,
  StatementStatus,
  TripEntityType,
  TripPayoutHoldStatus,
  TripStatus,
} from '@prisma/client';
import type {
  DashboardDateWindow,
  DashboardDriverAvailabilityResponseDto,
  DashboardTripsQuery,
  FinanceSummaryDto,
  GovernanceSummaryDto,
  HrSummaryDto,
  IAdminDashboardRepository,
  OperationsSummaryDto,
  RawDashboardTripRecord,
} from '../types/admin-dashboard.types.js';

const ACTIVE_TRIP_STATUSES: TripStatus[] = [
  TripStatus.ASSIGNED,
  TripStatus.DRIVER_REACHED_PICKUP,
  TripStatus.ONGOING,
  TripStatus.DRIVER_REACHED_DESTINATION,
  TripStatus.ISSUE_IN_BETWEEN_TRIP,
];

const COMPLETED_TRIP_STATUSES: TripStatus[] = [
  TripStatus.CLOSED,
  TripStatus.CANCELLED,
  TripStatus.REASSIGNED,
  TripStatus.MISSED,
  TripStatus.FAILED,
  TripStatus.INTERRUPTED,
];


function driverRegionWhere(regionIds: string[] | undefined): Prisma.DriverWhereInput {
  if (!regionIds) return {};
  return {
    OR: [
      { regionId: { in: regionIds } },
      { assignedRegions: { some: { regionId: { in: regionIds } } } },
    ],
  };
}

function companyRegionWhere(regionIds: string[] | undefined): Prisma.CompanyWhereInput {
  if (!regionIds) return {};
  return { regions: { some: { regionId: { in: regionIds } } } };
}

function tripRegionWhere(regionIds: string[] | undefined): Prisma.TripWhereInput {
  if (!regionIds) return {};
  return { pickupRegionId: { in: regionIds } };
}

function orderRegionWhere(regionIds: string[] | undefined): Prisma.OrderWhereInput {
  if (!regionIds) return {};
  return { pickupRegionId: { in: regionIds } };
}

function delayedTripCondition(now: Date): Prisma.TripWhereInput {
  return {
    status: { in: ACTIVE_TRIP_STATUSES },
    OR: [
      { scheduledAt: { lt: now } },
      { concerns: { some: { status: ConcernStatus.PENDING_REVIEW } } },
    ],
  };
}

export class AdminDashboardRepository implements IAdminDashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getOperationsSummary(
    regionIds: string[] | undefined,
    window: DashboardDateWindow,
    now: Date
  ): Promise<OperationsSummaryDto> {
    const orderBase = orderRegionWhere(regionIds);
    const tripBase = tripRegionWhere(regionIds);
    const driverBase = driverRegionWhere(regionIds);

    const [
      todaysOrders,
      pendingOrders,
      heldCreditOrders,
      activeTrips,
      delayedTrips,
      completedTripsToday,
      availableDrivers,
    ] = await Promise.all([
      this.prisma.order.count({
        where: { ...orderBase, createdAt: { gte: window.startUtc, lte: window.endUtc } },
      }),
      this.prisma.order.count({
        where: { ...orderBase, status: OrderStatus.RECEIVED },
      }),
      this.prisma.order.count({
        where: { ...orderBase, OR: [{ isCreditHeld: true }, { status: OrderStatus.HELD_FOR_CREDIT_APPROVAL }] },
      }),
      this.prisma.trip.count({
        where: { ...tripBase, status: { in: ACTIVE_TRIP_STATUSES } },
      }),
      this.prisma.trip.count({
        where: { ...tripBase, ...delayedTripCondition(now) },
      }),
      this.prisma.trip.count({
        where: {
          ...tripBase,
          status: TripStatus.CLOSED,
          scheduledAt: { gte: window.startUtc, lte: window.endUtc },
        },
      }),
      this.prisma.leaveRequest.count({
        where: {
          forDate: window.dateOnlyUtc,
          responseStatus: AvailabilityResponseStatus.YES,
          driver: { status: DriverStatus.ACTIVE, ...driverBase },
        },
      }),
    ]);

    return {
      todaysOrders,
      activeTrips,
      delayedTrips,
      availableDrivers,
      pendingOrders,
      heldCreditOrders,
      completedTripsToday,
    };
  }

  public async getHrSummary(
    regionIds: string[] | undefined,
    window: DashboardDateWindow
  ): Promise<HrSummaryDto> {
    const driverBase = driverRegionWhere(regionIds);

    const [driverLeads, pendingDocVerification, underReviewLeads, availableDrivers, pendingLeaveRequests] =
      await Promise.all([
        this.prisma.driver.count({
          where: { ...driverBase, status: { in: [DriverStatus.PENDING_ONBOARDING, DriverStatus.PENDING_REVIEW] } },
        }),
        this.prisma.driver.count({
          where: {
            ...driverBase,
            status: { in: [DriverStatus.PENDING_ONBOARDING, DriverStatus.PENDING_REVIEW] },
            documents: { some: { status: { in: [DriverDocumentStatus.UPLOADED, DriverDocumentStatus.PENDING_REVIEW] } } },
          },
        }),
        this.prisma.driver.count({
          where: {
            ...driverBase,
            verificationStage: { in: [DriverVerificationStage.SUBMITTED, DriverVerificationStage.UNDER_REVIEW] },
            status: { not: DriverStatus.ACTIVE },
          },
        }),
        this.prisma.leaveRequest.count({
          where: {
            forDate: window.dateOnlyUtc,
            responseStatus: AvailabilityResponseStatus.YES,
            driver: { status: DriverStatus.ACTIVE, ...driverBase },
          },
        }),
        this.prisma.leaveRequest.count({
          where: {
            responseStatus: AvailabilityResponseStatus.NO,
            requestStatus: LeaveRequestStatus.PENDING,
            driver: { status: DriverStatus.ACTIVE, ...driverBase },
          },
        }),
      ]);

    return {
      driverLeads,
      pendingDocVerification,
      underReviewLeads,
      availableDrivers,
      pendingLeaveRequests,
    };
  }

  public async getFinanceSummary(regionIds: string[] | undefined): Promise<FinanceSummaryDto> {
    const tripBase = tripRegionWhere(regionIds);
    const compBase = companyRegionWhere(regionIds);

    const [pendingStatements, payoutsHeldCount, unbilledB2cTrips, creditLimits] = await Promise.all([
      this.prisma.statement.count({
        where: {
          status: { in: [StatementStatus.DRAFT, StatementStatus.PENDING_VERIFICATION] },
          company: compBase,
        },
      }),
      this.prisma.tripCommercial.count({
        where: {
          payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW,
          trip: tripBase,
        },
      }),
      this.prisma.trip.count({
        where: {
          ...tripBase,
          entityType: TripEntityType.B2C,
          status: TripStatus.CLOSED,
          statementLineItems: { none: {} },
        },
      }),
      this.prisma.companyCreditLimit.findMany({
        where: { creditLimit: { gt: 0 }, company: compBase },
        select: { creditLimit: true, usedCredit: true, reservedCredit: true },
      }),
    ]);

    let creditWarningCompanies = 0;
    let creditExceededCompanies = 0;
    let totalCreditExposure = 0;

    for (const row of creditLimits) {
      const limit = Number(row.creditLimit);
      const exposure = Number(row.usedCredit) + Number(row.reservedCredit);
      totalCreditExposure += exposure;
      if (limit > 0) {
        const ratio = exposure / limit;
        if (ratio >= 1) creditExceededCompanies += 1;
        else if (ratio >= 0.8) creditWarningCompanies += 1;
      }
    }

    return {
      pendingStatements,
      payoutsHeldCount,
      creditWarningCompanies,
      creditExceededCompanies,
      unbilledB2cTrips,
      totalCreditExposure: Number(totalCreditExposure.toFixed(2)),
    };
  }

  public async getGovernanceSummary(
    regionIds: string[] | undefined,
    _now: Date
  ): Promise<GovernanceSummaryDto> {
    const tripBase = tripRegionWhere(regionIds);
    const driverBase = driverRegionWhere(regionIds);
    const approvalScope = regionIds ? await regionalApprovalWhere(this.prisma, regionIds) : {};

    const [pendingApprovals, overdueApprovalCount, overdueLeaveCount, pendingBackdatedReviews] = await Promise.all([
      this.prisma.approvalRequest.count({
        where: { ...approvalScope, status: ApprovalStatus.PENDING },
      }),
      this.prisma.approvalRequest.count({
        where: { ...approvalScope, status: ApprovalStatus.PENDING, slaEscalatedAt: { not: null } },
      }),
      this.prisma.leaveRequest.count({
        where: {
          responseStatus: AvailabilityResponseStatus.NO,
          requestStatus: LeaveRequestStatus.PENDING,
          driver: { status: DriverStatus.ACTIVE, ...driverBase },
          escalatedAt: { not: null },
        },
      }),
      this.prisma.trip.count({
        where: {
          ...tripBase,
          isBackdated: true,
          backdatedApprovedById: null,
          backdatedRejectedById: null,
        },
      }),
    ]);

    return {
      pendingApprovals,
      overdueEscalations: overdueLeaveCount + overdueApprovalCount,
      pendingBackdatedReviews,
    };
  }

  public async getAlertCounts(
    regionIds: string[] | undefined,
    window: DashboardDateWindow,
    now: Date,
    sections: { operations: boolean; hr: boolean; finance: boolean; governance: boolean }
  ) {
    const tripBase = tripRegionWhere(regionIds);
    const orderBase = orderRegionWhere(regionIds);
    const driverBase = driverRegionWhere(regionIds);
    const compBase = companyRegionWhere(regionIds);
    const approvalScope = sections.governance && regionIds ? await regionalApprovalWhere(this.prisma, regionIds) : {};

    const [
      delayedTrips,
      odometerDiscrepancies,
      awaitingDistanceVerification,
      missingGpsOrEvidence,
      openDriverConcerns,
      overdueConcerns,
      overdueDiscrepancies,
      pendingLeaveRequests,
      overdueEscalations,
      overdueApprovalEscalations,
      pendingApprovals,
      pendingBackdatedReviews,
      heldCreditOrders,
      pendingDriverOnboarding,
      creditLimits,
    ] = await Promise.all([
      sections.operations
        ? this.prisma.trip.count({ where: { ...tripBase, ...delayedTripCondition(now) } })
        : Promise.resolve(0),
      sections.operations || sections.finance
        ? this.prisma.tripOdometerVerification.count({
            where: { isDiscrepancyHeld: true, resolvedAt: null, trip: tripBase },
          })
        : Promise.resolve(0),
      sections.operations || sections.finance
        ? this.prisma.tripCommercial.count({
            where: { payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW, trip: tripBase },
          })
        : Promise.resolve(0),
      sections.operations
        ? this.prisma.trip.count({
            where: {
              ...tripBase,
              scheduledAt: { gte: window.startUtc, lte: window.endUtc },
              execution: { gpsSignalPoor: true },
            },
          })
        : Promise.resolve(0),
      sections.operations
        ? this.prisma.concern.count({
            where: { status: ConcernStatus.PENDING_REVIEW, trip: tripBase },
          })
        : Promise.resolve(0),
      sections.governance
        ? this.prisma.concern.count({
            where: { status: ConcernStatus.PENDING_REVIEW, slaEscalatedAt: { not: null }, trip: tripBase },
          })
        : Promise.resolve(0),
      sections.governance
        ? this.prisma.tripOdometerVerification.count({
            where: { isDiscrepancyHeld: true, resolvedAt: null, slaEscalatedAt: { not: null }, trip: tripBase },
          })
        : Promise.resolve(0),
      sections.hr || sections.governance
        ? this.prisma.leaveRequest.count({
            where: {
              responseStatus: AvailabilityResponseStatus.NO,
              requestStatus: LeaveRequestStatus.PENDING,
              driver: { status: DriverStatus.ACTIVE, ...driverBase },
            },
          })
        : Promise.resolve(0),
      sections.hr || sections.governance
        ? this.prisma.leaveRequest.count({
            where: {
              responseStatus: AvailabilityResponseStatus.NO,
              requestStatus: LeaveRequestStatus.PENDING,
              driver: { status: DriverStatus.ACTIVE, ...driverBase },
              escalatedAt: { not: null },
            },
          })
        : Promise.resolve(0),
      sections.governance
        ? this.prisma.approvalRequest.count({
            where: { ...approvalScope, status: ApprovalStatus.PENDING, slaEscalatedAt: { not: null } },
          })
        : Promise.resolve(0),
      sections.governance
        ? this.prisma.approvalRequest.count({ where: { ...approvalScope, status: ApprovalStatus.PENDING } })
        : Promise.resolve(0),
      sections.governance
        ? this.prisma.trip.count({
            where: {
              ...tripBase,
              isBackdated: true,
              backdatedApprovedById: null,
              backdatedRejectedById: null,
            },
          })
        : Promise.resolve(0),
      sections.finance || sections.governance
        ? this.prisma.order.count({
            where: {
              ...orderBase,
              OR: [{ isCreditHeld: true }, { status: OrderStatus.HELD_FOR_CREDIT_APPROVAL }],
            },
          })
        : Promise.resolve(0),
      sections.hr
        ? this.prisma.driver.count({
            where: {
              ...driverBase,
              status: { in: [DriverStatus.PENDING_ONBOARDING, DriverStatus.PENDING_REVIEW] },
            },
          })
        : Promise.resolve(0),
      sections.finance
        ? this.prisma.companyCreditLimit.findMany({
            where: { creditLimit: { gt: 0 }, company: compBase },
            select: { creditLimit: true, usedCredit: true, reservedCredit: true },
          })
        : Promise.resolve([]),
    ]);

    let creditWarningCompanies = 0;
    let creditExceededCompanies = 0;
    for (const row of creditLimits) {
      const limit = Number(row.creditLimit);
      const exposure = Number(row.usedCredit) + Number(row.reservedCredit);
      if (limit > 0) {
        const ratio = exposure / limit;
        if (ratio >= 1) creditExceededCompanies += 1;
        else if (ratio >= 0.8) creditWarningCompanies += 1;
      }
    }

    return {
      delayedTrips,
      odometerDiscrepancies,
      awaitingDistanceVerification,
      missingGpsOrEvidence,
      openDriverConcerns,
      overdueConcerns,
      overdueDiscrepancies,
      pendingLeaveRequests,
      overdueEscalations,
      overdueApprovalEscalations,
      pendingApprovals,
      pendingBackdatedReviews,
      creditWarningCompanies,
      creditExceededCompanies,
      heldCreditOrders,
      pendingDriverOnboarding,
    };
  }

  public async listDashboardTrips(
    regionIds: string[] | undefined,
    window: DashboardDateWindow,
    query: DashboardTripsQuery,
    now: Date
  ): Promise<{ total: number; items: RawDashboardTripRecord[] }> {
    const where: Prisma.TripWhereInput = {
      ...tripRegionWhere(regionIds),
      scheduledAt: { gte: window.startUtc, lte: window.endUtc },
    };

    if (query.entityType) where.entityType = query.entityType;
    if (query.category) where.category = query.category;
    if (query.b2cType) where.b2cType = query.b2cType;

    if (query.status) {
      where.status = query.status;
    } else if (!query.includeCompleted) {
      where.status = { notIn: COMPLETED_TRIP_STATUSES };
    }

    if (query.delayedOnly) {
      Object.assign(where, delayedTripCondition(now));
    }

    if (query.discrepancyOnly) {
      where.OR = [
        { odometerVerification: { isDiscrepancyHeld: true, resolvedAt: null } },
        { commercial: { payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      this.prisma.trip.count({ where }),
      this.prisma.trip.findMany({
        where,
        orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
        select: {
          id: true,
          code: true,
          entityType: true,
          category: true,
          b2cType: true,
          company: true,
          scheduledAt: true,
          status: true,
          isBackdated: true,
          manualEvidence: true,
          backdatedApprovedById: true,
          backdatedRejectedById: true,
          pickupRegionId: true,
          pickupRegion: { select: { name: true } },
          driver: { select: { driverCode: true, user: { select: { fullName: true } } } },
          route: { select: { pickupAddress: true, dropAddress: true, etaMinutes: true } },
          execution: {
            select: {
              startOdometerReading: true,
              endOdometerReading: true,
              startOdometerPhotoPath: true,
              endOdometerPhotoPath: true,
              discrepancyPercent: true,
              gpsSignalPoor: true,
            },
          },
          odometerVerification: {
            select: {
              isDiscrepancyHeld: true,
              discrepancyPercent: true,
              resolvedAt: true,
            },
          },
          commercial: {
            select: {
              tripAmount: true,
              payoutHoldStatus: true,
            },
          },
          concerns: {
            where: { status: ConcernStatus.PENDING_REVIEW },
            select: { id: true },
          },
        },
      }),
    ]);

    return { total, items };
  }

  public async getDriverAvailabilitySummary(
    regionIds: string[] | undefined,
    window: DashboardDateWindow
  ): Promise<Omit<DashboardDriverAvailabilityResponseDto, 'date' | 'generatedAt'>> {
    const driverBase = driverRegionWhere(regionIds);
    const activeDriverWhere: Prisma.DriverWhereInput = { status: DriverStatus.ACTIVE, ...driverBase };

    const [totalActiveDrivers, available, unavailable, pendingLeaveRequests, escalatedLeaveRequests] =
      await Promise.all([
        this.prisma.driver.count({ where: activeDriverWhere }),
        this.prisma.leaveRequest.count({
          where: {
            forDate: window.dateOnlyUtc,
            responseStatus: AvailabilityResponseStatus.YES,
            driver: activeDriverWhere,
          },
        }),
        this.prisma.leaveRequest.count({
          where: {
            forDate: window.dateOnlyUtc,
            responseStatus: AvailabilityResponseStatus.NO,
            requestStatus: LeaveRequestStatus.APPROVED,
            driver: activeDriverWhere,
          },
        }),
        this.prisma.leaveRequest.count({
          where: {
            responseStatus: AvailabilityResponseStatus.NO,
            requestStatus: LeaveRequestStatus.PENDING,
            driver: activeDriverWhere,
          },
        }),
        this.prisma.leaveRequest.count({
          where: {
            responseStatus: AvailabilityResponseStatus.NO,
            requestStatus: LeaveRequestStatus.PENDING,
            escalatedAt: { not: null },
            driver: activeDriverWhere,
          },
        }),
      ]);

    const notMarked = Math.max(0, totalActiveDrivers - available - unavailable);

    return {
      totalActiveDrivers,
      available,
      unavailable,
      notMarked,
      pendingLeaveRequests,
      escalatedLeaveRequests,
    };
  }
}
