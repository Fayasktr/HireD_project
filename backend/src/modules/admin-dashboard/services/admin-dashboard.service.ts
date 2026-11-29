import { TripPayoutHoldStatus, TripStatus } from '@prisma/client';
import { ForbiddenError } from '@shared/errors/app.error.js';
import { hasPriceVisibility } from '@shared/constants/staff-roles.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import type {
  DashboardActor,
  DashboardAlertItemDto,
  DashboardAlertsResponseDto,
  DashboardDateRegionQuery,
  DashboardDateWindow,
  DashboardDriverAvailabilityResponseDto,
  DashboardOverviewResponseDto,
  DashboardTripItemDto,
  DashboardTripsQuery,
  DashboardTripsResponseDto,
  DistanceVerificationStatus,
  EvidenceReviewStatus,
  IAdminDashboardRepository,
  RawDashboardTripRecord,
} from '../types/admin-dashboard.types.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const ACTIVE_TRIP_STATUSES = new Set<TripStatus>([
  TripStatus.ASSIGNED,
  TripStatus.DRIVER_REACHED_PICKUP,
  TripStatus.ONGOING,
  TripStatus.DRIVER_REACHED_DESTINATION,
  TripStatus.ISSUE_IN_BETWEEN_TRIP,
]);

// build UTC start/end bounds for an IST calendar day (YYYY-MM-DD)
export function buildIstDateWindow(dateInput?: string, now: Date = new Date()): DashboardDateWindow {
  let dateStr = dateInput;
  if (!dateStr) {
    const istNow = new Date(now.getTime() + IST_OFFSET_MS);
    dateStr = istNow.toISOString().slice(0, 10);
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const startUtc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - IST_OFFSET_MS);
  const endUtc = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - IST_OFFSET_MS);
  const dateOnlyUtc = new Date(Date.UTC(year, month - 1, day));

  return { dateStr, startUtc, endUtc, dateOnlyUtc };
}

function resolveRoleSections(role: string) {
  return {
    operations: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'LEAD_HEAD'].includes(role),
    hr: ['SUPER_ADMIN', 'ADMIN', 'HR', 'LEAD_HEAD'].includes(role),
    finance: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'LEAD_HEAD'].includes(role),
    governance: ['SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD', 'ACCOUNTS'].includes(role),
    canReviewBackdated: ['SUPER_ADMIN', 'ADMIN'].includes(role),
    canViewDriverAvailability: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'HR', 'LEAD_HEAD'].includes(role),
    canViewTrips: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'LEAD_HEAD', 'ACCOUNTS'].includes(role),
  };
}

function mapDistanceVerificationStatus(record: RawDashboardTripRecord): DistanceVerificationStatus {
  if (record.odometerVerification?.isDiscrepancyHeld && !record.odometerVerification.resolvedAt) {
    return 'DISCREPANCY_HELD';
  }
  if (record.odometerVerification?.resolvedAt) {
    return 'RESOLVED';
  }
  if (record.execution?.gpsSignalPoor) {
    return 'GPS_UNAVAILABLE';
  }
  if (record.execution?.startOdometerReading != null && record.execution?.endOdometerReading != null) {
    return 'CLEAN';
  }
  return 'AWAITING_READING';
}

function mapEvidenceReviewStatus(record: RawDashboardTripRecord): EvidenceReviewStatus {
  if (record.manualEvidence || record.isBackdated) {
    if (record.isBackdated && !record.backdatedApprovedById && !record.backdatedRejectedById) {
      return 'HELD_FOR_REVIEW';
    }
    return 'MANUAL_EVIDENCE';
  }
  if (
    record.commercial?.payoutHoldStatus === TripPayoutHoldStatus.PENDING_REVIEW ||
    (record.odometerVerification?.isDiscrepancyHeld && !record.odometerVerification.resolvedAt)
  ) {
    return 'HELD_FOR_REVIEW';
  }
  if (record.execution?.gpsSignalPoor) {
    return 'MISSING_EVIDENCE';
  }
  return 'COMPLETE';
}

export class AdminDashboardService {
  constructor(private readonly repo: IAdminDashboardRepository) {}

  public async getOverview(
    actor: DashboardActor,
    query: DashboardDateRegionQuery,
    now: Date = new Date()
  ): Promise<DashboardOverviewResponseDto> {
    const scope = resolveRegionScope(actor, query.regionId);
    const window = buildIstDateWindow(query.date, now);
    const sections = resolveRoleSections(actor.role);
    const canViewPrices = hasPriceVisibility(actor);

    const regionScope = {
      mode: scope.empty ? ('EMPTY' as const) : scope.regionIds ? ('SCOPED' as const) : ('ALL' as const),
      activeRegionId: query.regionId ?? null,
      assignedRegionIds: Array.isArray(actor.regionIds) ? actor.regionIds : [],
    };

    if (scope.empty) {
      return {
        date: window.dateStr,
        generatedAt: now.toISOString(),
        role: actor.role,
        canViewPrices,
        regionScope,
        summary: {
          ...(sections.operations
            ? {
                operations: {
                  todaysOrders: 0,
                  activeTrips: 0,
                  delayedTrips: 0,
                  availableDrivers: 0,
                  pendingOrders: 0,
                  heldCreditOrders: 0,
                  completedTripsToday: 0,
                },
              }
            : {}),
          ...(sections.hr
            ? {
                hr: {
                  driverLeads: 0,
                  pendingDocVerification: 0,
                  underReviewLeads: 0,
                  availableDrivers: 0,
                  pendingLeaveRequests: 0,
                },
              }
            : {}),
          ...(sections.finance
            ? {
                finance: {
                  pendingStatements: 0,
                  payoutsHeldCount: 0,
                  creditWarningCompanies: 0,
                  creditExceededCompanies: 0,
                  unbilledB2cTrips: 0,
                  totalCreditExposure: 0,
                },
              }
            : {}),
          ...(sections.governance
            ? {
                governance: {
                  pendingApprovals: 0,
                  overdueEscalations: 0,
                  pendingBackdatedReviews: 0,
                },
              }
            : {}),
        },
      };
    }

    const [operations, hr, finance, governance] = await Promise.all([
      sections.operations ? this.repo.getOperationsSummary(scope.regionIds, window, now) : Promise.resolve(undefined),
      sections.hr ? this.repo.getHrSummary(scope.regionIds, window) : Promise.resolve(undefined),
      sections.finance ? this.repo.getFinanceSummary(scope.regionIds) : Promise.resolve(undefined),
      sections.governance ? this.repo.getGovernanceSummary(scope.regionIds, now) : Promise.resolve(undefined),
    ]);

    return {
      date: window.dateStr,
      generatedAt: now.toISOString(),
      role: actor.role,
      canViewPrices,
      regionScope,
      summary: {
        ...(operations ? { operations } : {}),
        ...(hr ? { hr } : {}),
        ...(finance ? { finance } : {}),
        ...(governance ? { governance } : {}),
      },
    };
  }

  public async getAlerts(
    actor: DashboardActor,
    query: DashboardDateRegionQuery,
    now: Date = new Date()
  ): Promise<DashboardAlertsResponseDto> {
    const scope = resolveRegionScope(actor, query.regionId);
    const window = buildIstDateWindow(query.date, now);
    const sections = resolveRoleSections(actor.role);

    if (scope.empty) {
      return { date: window.dateStr, generatedAt: now.toISOString(), totalAlerts: 0, items: [] };
    }

    const counts = await this.repo.getAlertCounts(scope.regionIds, window, now, {
      operations: sections.operations,
      hr: sections.hr,
      finance: sections.finance,
      governance: sections.governance,
    });

    const items: DashboardAlertItemDto[] = [];

    if (sections.operations && counts.delayedTrips > 0) {
      items.push({
        id: 'delayed-trips',
        type: 'DELAYED_TRIPS',
        severity: 'critical',
        category: 'operations',
        title: 'Delayed Trips',
        description: `${counts.delayedTrips} active trip${counts.delayedTrips === 1 ? '' : 's'} past schedule or with active ETA concerns`,
        count: counts.delayedTrips,
        route: '/trips?delayed=true',
      });
    }

    if ((sections.operations || sections.finance) && counts.odometerDiscrepancies > 0) {
      items.push({
        id: 'odometer-discrepancies',
        type: 'ODOMETER_DISCREPANCIES',
        severity: 'critical',
        category: 'operations',
        title: 'Odometer / GPS Discrepancies',
        description: `${counts.odometerDiscrepancies} trip${counts.odometerDiscrepancies === 1 ? '' : 's'} held for distance discrepancy review`,
        count: counts.odometerDiscrepancies,
        route: '/trips?discrepancy=true',
      });
    }

    if ((sections.operations || sections.finance) && counts.awaitingDistanceVerification > 0) {
      items.push({
        id: 'awaiting-distance-verification',
        type: 'AWAITING_DISTANCE_VERIFICATION',
        severity: 'warning',
        category: 'finance',
        title: 'Payouts Held for Verification',
        description: `${counts.awaitingDistanceVerification} trip payout${counts.awaitingDistanceVerification === 1 ? '' : 's'} awaiting distance or evidence sign-off`,
        count: counts.awaitingDistanceVerification,
        route: '/payroll',
      });
    }

    if (sections.operations && counts.missingGpsOrEvidence > 0) {
      items.push({
        id: 'missing-gps-evidence',
        type: 'MISSING_GPS_OR_EVIDENCE',
        severity: 'warning',
        category: 'operations',
        title: 'Missing GPS / Evidence Flags',
        description: `${counts.missingGpsOrEvidence} trip${counts.missingGpsOrEvidence === 1 ? '' : 's'} today flagged with poor GPS signal`,
        count: counts.missingGpsOrEvidence,
        route: '/trips',
      });
    }

    if (sections.operations && counts.openDriverConcerns > 0) {
      items.push({
        id: 'open-driver-concerns',
        type: 'OPEN_DRIVER_CONCERNS',
        severity: 'critical',
        category: 'operations',
        title: 'Pending Driver Concerns',
        description: `${counts.openDriverConcerns} driver concern${counts.openDriverConcerns === 1 ? '' : 's'} awaiting staff review`,
        count: counts.openDriverConcerns,
        route: '/concerns',
      });
    }

    if (sections.governance && (counts.overdueApprovalEscalations ?? 0) > 0) {
      const overdueCount = counts.overdueApprovalEscalations ?? 0;
      items.push({
        id: 'overdue-approval-escalations',
        type: 'OVERDUE_APPROVAL_ESCALATIONS',
        severity: 'critical',
        category: 'governance',
        title: 'Overdue Approval SLA Escalations',
        description: `${overdueCount} approval request${overdueCount === 1 ? '' : 's'} exceeded the 3-hour operating SLA`,
        count: overdueCount,
        route: '/approvals',
      });
    }

    for (const alert of [
      { count: counts.overdueConcerns ?? 0, label: 'driver concerns', route: '/concerns' },
      { count: counts.overdueDiscrepancies ?? 0, label: 'odometer reviews', route: '/trips' },
    ]) {
      if (!sections.governance || !alert.count) continue;
      items.push({
        id: `overdue-${alert.route.slice(1)}`,
        type: 'OVERDUE_DRIVER_REVIEW',
        severity: 'critical',
        category: 'governance',
        title: `Overdue ${alert.label}`,
        description: `${alert.count} exceeded the 3-hour operating SLA`,
        count: alert.count,
        route: alert.route,
      });
    }

    if ((sections.hr || actor.role !== 'ACCOUNTS') && sections.governance && counts.overdueEscalations > 0) {
      items.push({
        id: 'overdue-escalations',
        type: 'OVERDUE_ESCALATIONS',
        severity: 'critical',
        category: 'governance',
        title: 'Overdue Driver SLA Escalations',
        description: `${counts.overdueEscalations} driver action${counts.overdueEscalations === 1 ? '' : 's'} exceeded the 3-hour resolution SLA`,
        count: counts.overdueEscalations,
        route: '/drivers',
      });
    }

    if ((sections.hr || actor.role !== 'ACCOUNTS') && sections.governance && counts.pendingLeaveRequests > 0) {
      items.push({
        id: 'pending-leave-requests',
        type: 'PENDING_LEAVE_REQUESTS',
        severity: 'warning',
        category: 'hr',
        title: 'Pending Leave / Unavailability Requests',
        description: `${counts.pendingLeaveRequests} driver unavailability request${counts.pendingLeaveRequests === 1 ? '' : 's'} awaiting approval`,
        count: counts.pendingLeaveRequests,
        route: '/drivers',
      });
    }

    if (sections.hr && counts.pendingDriverOnboarding > 0) {
      items.push({
        id: 'pending-driver-onboarding',
        type: 'PENDING_DRIVER_ONBOARDING',
        severity: 'info',
        category: 'hr',
        title: 'Driver Leads Awaiting Verification',
        description: `${counts.pendingDriverOnboarding} driver lead${counts.pendingDriverOnboarding === 1 ? '' : 's'} pending onboarding review`,
        count: counts.pendingDriverOnboarding,
        route: '/driver-onboarding',
      });
    }

    if (sections.governance && counts.pendingApprovals > 0) {
      items.push({
        id: 'pending-approvals',
        type: 'PENDING_APPROVALS',
        severity: 'warning',
        category: 'governance',
        title: 'Pending Maker-Checker Approvals',
        description: `${counts.pendingApprovals} price chart, credit limit, or payout request${counts.pendingApprovals === 1 ? '' : 's'} awaiting review`,
        count: counts.pendingApprovals,
        route: 'approvals:drawer',
      });
    }

    if (sections.canReviewBackdated && counts.pendingBackdatedReviews > 0) {
      items.push({
        id: 'pending-backdated-reviews',
        type: 'PENDING_BACKDATED_REVIEWS',
        severity: 'warning',
        category: 'governance',
        title: 'Backdated Trips Pending Review',
        description: `${counts.pendingBackdatedReviews} backdated trip${counts.pendingBackdatedReviews === 1 ? '' : 's'} awaiting second-reviewer sign-off`,
        count: counts.pendingBackdatedReviews,
        route: '/trips',
      });
    }

    if (sections.finance && counts.heldCreditOrders > 0) {
      items.push({
        id: 'held-credit-orders',
        type: 'HELD_CREDIT_ORDERS',
        severity: 'critical',
        category: 'finance',
        title: 'Orders Held for Credit Approval',
        description: `${counts.heldCreditOrders} B2B order${counts.heldCreditOrders === 1 ? '' : 's'} held due to credit limit exposure`,
        count: counts.heldCreditOrders,
        route: '/orders',
      });
    }

    const totalCreditAlerts = counts.creditExceededCompanies + counts.creditWarningCompanies;
    if (sections.finance && totalCreditAlerts > 0) {
      items.push({
        id: 'credit-limit-warnings',
        type: 'CREDIT_LIMIT_WARNINGS',
        severity: counts.creditExceededCompanies > 0 ? 'critical' : 'warning',
        category: 'finance',
        title: 'B2B Credit Limit Warnings',
        description: `${counts.creditExceededCompanies} exceeded (≥100%), ${counts.creditWarningCompanies} near limit (≥80%)`,
        count: totalCreditAlerts,
        route: '/companies',
      });
    }

    const severityRank: Record<DashboardAlertItemDto['severity'], number> = {
      critical: 0,
      warning: 1,
      info: 2,
    };
    items.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || b.count - a.count);

    return {
      date: window.dateStr,
      generatedAt: now.toISOString(),
      totalAlerts: items.reduce((sum, item) => sum + item.count, 0),
      items,
    };
  }

  public async getTrips(
    actor: DashboardActor,
    query: DashboardTripsQuery,
    now: Date = new Date()
  ): Promise<DashboardTripsResponseDto> {
    const sections = resolveRoleSections(actor.role);
    if (!sections.canViewTrips) {
      throw new ForbiddenError('You do not have permission to view dashboard trips.');
    }

    const scope = resolveRegionScope(actor, query.regionId);
    const window = buildIstDateWindow(query.date, now);

    if (scope.empty) {
      return {
        date: window.dateStr,
        includeCompleted: Boolean(query.includeCompleted),
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
        items: [],
      };
    }

    const canViewPrices = hasPriceVisibility(actor);
    const { total, items } = await this.repo.listDashboardTrips(scope.regionIds, window, query, now);

    const mapped: DashboardTripItemDto[] = items.map((record) => {
      const hasOpenConcern = record.concerns.length > 0;
      const isDelayed =
        ACTIVE_TRIP_STATUSES.has(record.status) &&
        (record.scheduledAt.getTime() < now.getTime() || hasOpenConcern);
      const rawDiscrepancy =
        record.odometerVerification?.discrepancyPercent ?? record.execution?.discrepancyPercent ?? null;

      const base: DashboardTripItemDto = {
        id: record.id,
        code: record.code,
        entityType: record.entityType,
        category: record.category,
        b2cType: record.b2cType,
        companyName: record.company,
        driverName: record.driver.user.fullName ?? record.driver.driverCode,
        driverCode: record.driver.driverCode,
        pickupAddress: record.route?.pickupAddress ?? null,
        dropAddress: record.route?.dropAddress ?? null,
        pickupRegionId: record.pickupRegionId,
        pickupRegionName: record.pickupRegion?.name ?? null,
        scheduledAt: record.scheduledAt.toISOString(),
        etaMinutes: record.route?.etaMinutes ?? null,
        status: record.status,
        isDelayed,
        hasOpenConcern,
        isBackdated: record.isBackdated,
        manualEvidence: record.manualEvidence,
        distanceVerificationStatus: mapDistanceVerificationStatus(record),
        discrepancyPercent: rawDiscrepancy !== null ? Number(rawDiscrepancy) : null,
        evidenceReviewStatus: mapEvidenceReviewStatus(record),
        payoutHoldStatus: record.commercial?.payoutHoldStatus ?? TripPayoutHoldStatus.NONE,
      };

      if (canViewPrices) {
        base.tripAmount =
          record.commercial?.tripAmount !== null && record.commercial?.tripAmount !== undefined
            ? Number(record.commercial.tripAmount)
            : null;
      }

      return base;
    });

    return {
      date: window.dateStr,
      includeCompleted: Boolean(query.includeCompleted),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
      items: mapped,
    };
  }

  public async getDriverAvailability(
    actor: DashboardActor,
    query: DashboardDateRegionQuery,
    now: Date = new Date()
  ): Promise<DashboardDriverAvailabilityResponseDto> {
    const sections = resolveRoleSections(actor.role);
    if (!sections.canViewDriverAvailability) {
      throw new ForbiddenError('You do not have permission to view driver availability.');
    }

    const scope = resolveRegionScope(actor, query.regionId);
    const window = buildIstDateWindow(query.date, now);

    if (scope.empty) {
      return {
        date: window.dateStr,
        generatedAt: now.toISOString(),
        totalActiveDrivers: 0,
        available: 0,
        unavailable: 0,
        notMarked: 0,
        pendingLeaveRequests: 0,
        escalatedLeaveRequests: 0,
      };
    }

    const counts = await this.repo.getDriverAvailabilitySummary(scope.regionIds, window);

    return {
      date: window.dateStr,
      generatedAt: now.toISOString(),
      ...counts,
    };
  }
}
