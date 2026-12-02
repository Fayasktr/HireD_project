import { MAX_CREDIT_AMOUNT } from '@shared/credit/revolving-credit.helper';
import {
  HaversineRouteDistanceProvider,
  IRouteDistanceProvider,
  resolvePrimaryRouteMetrics,
} from '@shared/routing/route-distance.provider';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import { env } from '@config/env.config';
import { resolveRegionScope, type RegionScopedActor } from '@shared/utils/region-scope.util';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port';
import { IApprovalsService } from '../../admin-approvals/types/approvals.types';
import { PrismaPriceChartsRepository } from '../repositories/price-charts.repository';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { PRICE_CHARTS_ERRORS } from '../constants/price-charts.constants';
import {
  ClientFareEstimateResponse,
  ClientRateCardResponse,
  CreditStatusResponse,
  DriverType,
  EstimateClientFareQuery,
  PayoutCalculationResult,
  StaffEvidenceDto,
  UpsertClientPriceChartDto,
  UpsertDriverPayoutChartDto,
} from '../types/price-charts.types';
import {
  calculateClientFareFromChart,
  formatClientPriceChart,
} from './client-fare-estimator';

export const OUTSOURCED_PAYOUT_HOLD_THRESHOLD = env.OUTSOURCED_PAYOUT_APPROVAL_LIMIT;
export const DEFAULT_SALARIED_PAYOUT_PERCENT = 25.0;
export const NIGHT_SURCHARGE_START_HOUR = 20; // 8:00 PM
export const NIGHT_SURCHARGE_END_HOUR = 6;    // 6:00 AM
export const IST_OFFSET_HOURS = 5.5;

export class PriceChartsService {
  constructor(
    private readonly repository: PrismaPriceChartsRepository,
    private readonly approvalsService?: IApprovalsService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
    private readonly routeDistanceProvider: IRouteDistanceProvider = new HaversineRouteDistanceProvider()
  ) {}

  async getClientPriceChart(companyId?: string): Promise<ClientRateCardResponse> {
    const chart = await this.repository.findClientPriceChart(companyId);
    if (!chart) {
      throw new NotFoundError(PRICE_CHARTS_ERRORS.NO_ACTIVE_CHART);
    }
    return formatClientPriceChart(chart);
  }

  // estimate trip fare from active company or global rate card and check credit
  async estimateCompanyTripFare(
    companyId: string,
    queryOrDistance: number | EstimateClientFareQuery
  ): Promise<ClientFareEstimateResponse> {
    const chart = await this.repository.findClientPriceChart(companyId);
    if (!chart || chart.bands.length === 0) {
      throw new NotFoundError(PRICE_CHARTS_ERRORS.NO_ACTIVE_CHART);
    }

    const query: EstimateClientFareQuery =
      typeof queryOrDistance === 'number' ? { distanceKm: queryOrDistance } : queryOrDistance;

    let distanceKm: number;
    let etaMinutes: number | undefined;

    if (
      query.pickupLat !== undefined &&
      query.pickupLng !== undefined &&
      query.dropLat !== undefined &&
      query.dropLng !== undefined
    ) {
      const route = await resolvePrimaryRouteMetrics(
        this.routeDistanceProvider,
        { latitude: query.pickupLat, longitude: query.pickupLng },
        { latitude: query.dropLat, longitude: query.dropLng }
      );
      distanceKm = route.distanceKm;
      etaMinutes = route.etaMinutes;
    } else if (query.distanceKm !== undefined) {
      distanceKm = query.distanceKm;
    } else {
      throw new BadRequestError(PRICE_CHARTS_ERRORS.DISTANCE_OR_COORDS_REQUIRED);
    }

    const creditStatus = await this.getCompanyCreditStatus(companyId);
    const estimate = calculateClientFareFromChart(chart, distanceKm, creditStatus);
    return etaMinutes !== undefined ? { ...estimate, etaMinutes } : estimate;
  }

  async upsertClientPriceChart(
    companyId: string | null,
    dto: UpsertClientPriceChartDto,
    user: { sub: string; role: string }
  ) {
    const isAdmin = (STAFF_ROLE_GROUPS.ADMIN_LEVEL as readonly string[]).includes(user.role);

    if (!isAdmin && this.approvalsService) {
      const approval = await this.approvalsService.createApprovalRequest(user.sub, {
        requestType: 'CLIENT_PRICE_CHART',
        targetType: 'CLIENT_PRICE_CHART',
        targetId: companyId ?? 'GLOBAL',
        payloadJson: dto as any,
      });
      return {
        isPendingApproval: true,
        approvalRequestId: approval.id,
        message: 'Price chart change submitted for administrative approval.',
      };
    }

    const saved = await this.repository.upsertClientPriceChart(companyId, dto);
    return {
      isPendingApproval: false,
      chart: saved,
      message: 'Price chart updated successfully.',
    };
  }

  async getDriverPayoutChart() {
    const chart = await this.repository.findActiveDriverPayoutChart();
    if (!chart) {
      return null;
    }
    return {
      id: chart.id,
      name: chart.name,
      effectiveFrom: (chart as any).effectiveFrom ?? null,
      bands: chart.bands.map((b) => ({
        id: b.id,
        minDistanceKm: Number(b.minDistanceKm),
        maxDistanceKm: b.maxDistanceKm ? Number(b.maxDistanceKm) : null,
        standardRate: Number(b.standardRate),
        afterEightRate: Number(b.afterEightRate),
      })),
    };
  }

  async upsertDriverPayoutChart(dto: UpsertDriverPayoutChartDto, user: { sub: string; role: string }) {
    const isAdmin = (STAFF_ROLE_GROUPS.ADMIN_LEVEL as readonly string[]).includes(user.role);

    if (!isAdmin && this.approvalsService) {
      const approval = await this.approvalsService.createApprovalRequest(user.sub, {
        requestType: 'DRIVER_SALARY_CHANGE',
        targetType: 'DRIVER_PAYOUT_CHART',
        targetId: 'GLOBAL',
        payloadJson: dto as any,
      });
      return {
        isPendingApproval: true,
        approvalRequestId: approval.id,
        message: 'Driver payout chart change submitted for administrative approval.',
      };
    }

    const saved = await this.repository.upsertDriverPayoutChart(dto);
    return {
      isPendingApproval: false,
      chart: saved,
      message: 'Driver payout chart updated successfully.',
    };
  }

  async calculateDriverPayout(
    tripId: string,
    driverId: string,
    distanceKm: number,
    startedAt: Date,
    proposedOutsourcedAmount?: number
  ): Promise<PayoutCalculationResult> {
    const driver = await this.repository.findDriverDetails(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // Determine after 8 PM (IST = UTC + 5:30)
    const istTime = new Date(startedAt.getTime() + IST_OFFSET_HOURS * 60 * 60 * 1000);
    const hour = istTime.getUTCHours();
    const isAfterEightPm = hour >= NIGHT_SURCHARGE_START_HOUR || hour < NIGHT_SURCHARGE_END_HOUR;

    const driverType = driver.driverType as DriverType;

    if (driverType === DriverType.OUTSOURCED) {
      const outsourcedAmount = proposedOutsourcedAmount ?? 0;
      const isHeld = outsourcedAmount > OUTSOURCED_PAYOUT_HOLD_THRESHOLD;
      const holdReason = isHeld ? `Outsourced payout exceeds ₹${OUTSOURCED_PAYOUT_HOLD_THRESHOLD.toLocaleString('en-IN')} threshold and requires Lead/Head approval` : null;

      const result: PayoutCalculationResult = {
        tripId,
        driverType,
        distanceKm,
        baseRate: outsourcedAmount,
        applicablePercent: 100.0,
        isAfterEightPm,
        calculatedAmount: outsourcedAmount,
        outsourcedAmount,
        isHeldForReview: isHeld,
        holdReason,
      };

      await this.repository.saveTripPayoutSnapshot(result);
      return result;
    }

    // Commission or Salaried
    const chart = await this.repository.findActiveDriverPayoutChart();
    if (!chart || chart.bands.length === 0) {
      throw new BadRequestError(PRICE_CHARTS_ERRORS.NO_ACTIVE_DRIVER_CHART);
    }

    // Match band: minDistanceKm <= distanceKm < maxDistanceKm
    const band = chart.bands.find((b) => {
      const min = Number(b.minDistanceKm);
      const max = b.maxDistanceKm ? Number(b.maxDistanceKm) : Infinity;
      return distanceKm >= min && distanceKm < max;
    });

    if (!band) {
      throw new BadRequestError(PRICE_CHARTS_ERRORS.NO_MATCHING_DRIVER_BAND(distanceKm));
    }

    const baseRate = Number(isAfterEightPm ? band.afterEightRate : band.standardRate);

    let applicablePercent = 100.0;
    if (driverType === DriverType.SALARIED) {
      applicablePercent = driver.salaryPayoutPercent ? Number(driver.salaryPayoutPercent) : DEFAULT_SALARIED_PAYOUT_PERCENT;
    }

    const calculatedAmount = Number(((baseRate * applicablePercent) / 100).toFixed(2));

    const result: PayoutCalculationResult = {
      tripId,
      driverType,
      distanceKm,
      baseRate,
      applicablePercent,
      isAfterEightPm,
      calculatedAmount,
      outsourcedAmount: null,
      isHeldForReview: false,
      holdReason: null,
    };

    await this.repository.saveTripPayoutSnapshot(result);
    return result;
  }

  async getCompanyCreditStatus(companyId: string): Promise<CreditStatusResponse> {
    const record = await this.repository.findCompanyCreditLimit(companyId);
    const creditLimit = record ? Number(record.creditLimit) : 0;
    const usedCredit = record ? Number(record.usedCredit) : 0;
    const reservedCredit = record ? Number(record.reservedCredit) : 0;
    const availableCredit = Number((creditLimit - usedCredit - reservedCredit).toFixed(2));

    return {
      companyId,
      creditLimit,
      usedCredit,
      reservedCredit,
      availableCredit,
      isCreditExceeded: availableCredit < 0,
    };
  }

  async updateCompanyCreditLimit(
    companyId: string,
    creditLimit: number,
    user: { sub: string; role: string }
  ) {
    if (!Number.isFinite(creditLimit) || creditLimit < 0 || creditLimit > MAX_CREDIT_AMOUNT) {
      throw new BadRequestError(PRICE_CHARTS_ERRORS.CREDIT_LIMIT_RANGE);
    }

    const isAdmin = (STAFF_ROLE_GROUPS.ADMIN_LEVEL as readonly string[]).includes(user.role);

    if (!isAdmin && this.approvalsService) {
      const approval = await this.approvalsService.createApprovalRequest(user.sub, {
        requestType: 'COMPANY_CREDIT_LIMIT',
        targetType: 'COMPANY',
        targetId: companyId,
        payloadJson: { creditLimit },
      });
      return {
        isPendingApproval: true,
        approvalRequestId: approval.id,
        message: 'Credit limit adjustment submitted for administrative approval.',
      };
    }

    const saved = await this.repository.upsertCompanyCreditLimit(companyId, creditLimit, user.sub);
    return {
      isPendingApproval: false,
      record: saved,
      message: 'Company credit limit updated successfully.',
    };
  }

  // propose or update outsourced driver share for a trip
  async updateOutsourcedShare(
    requestedTripId: string,
    dto: { outsourcedAmount: number; notes?: string },
    user: RegionScopedActor & { sub: string; role: string }
  ) {
    const trip = await this.repository.findTripWithDriver(requestedTripId);
    if (!trip) throw new NotFoundError('Trip', requestedTripId);
    const tripId = trip.id;
    const { regionIds } = resolveRegionScope(user);
    if (!trip.pickupRegionId || (regionIds && !regionIds.includes(trip.pickupRegionId))) {
      throw new ForbiddenError(PRICE_CHARTS_ERRORS.TRIP_REGION_FORBIDDEN);
    }
    if (trip.driver.driverType !== DriverType.OUTSOURCED) {
      throw new BadRequestError(PRICE_CHARTS_ERRORS.OUTSOURCED_DRIVER_ONLY);
    }
    if (!(STAFF_ROLE_GROUPS.OPERATIONS_WRITE as readonly string[]).includes(user.role)) {
      throw new ForbiddenError(PRICE_CHARTS_ERRORS.OUTSOURCED_SHARE_FORBIDDEN);
    }

    const limit = OUTSOURCED_PAYOUT_HOLD_THRESHOLD;
    const reviewStage = user.role === 'OPERATIONS_EXECUTIVE' ? 'ADMIN_CONFIRMATION'
      : dto.outsourcedAmount > limit ? 'LEAD_HEAD_SIGN_OFF' : null;
    const isHeldForReview = reviewStage !== null;
    const holdReason = reviewStage === 'ADMIN_CONFIRMATION' ? 'Awaiting Admin confirmation'
      : reviewStage === 'LEAD_HEAD_SIGN_OFF' ? 'Awaiting Lead/Head sign-off' : null;
    const { snapshot, approvalRequestId } = await this.repository.saveOutsourcedShareUpdate({
      tripId,
      regionIds,
      outsourcedAmount: dto.outsourcedAmount,
      isHeldForReview,
      holdReason,
      reviewStage,
      limit,
      editorAdminId: user.sub,
      editorRole: user.role,
      notes: dto.notes,
    });

    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'OUTSOURCED_SHARE_UPDATED',
      actorType: 'ADMIN',
      actorUserId: user.sub,
      actorRole: user.role,
      summary: `Outsourced driver payout set to ₹${dto.outsourcedAmount}${isHeldForReview ? ' (held for review)' : ''}`,
      reason: dto.notes ?? null,
      metadata: {
        outsourcedAmount: dto.outsourcedAmount,
        isHeldForReview,
        approvalRequestId,
      },
    });

    return {
      tripId,
      outsourcedAmount: dto.outsourcedAmount,
      isHeldForReview,
      holdReason,
      reviewStage,
      approvalRequestId,
      snapshot,
    };
  }

  // record staff-entered odometer and photo evidence for trips without driver app access
  async recordStaffEvidence(
    tripId: string,
    dto: StaffEvidenceDto,
    user: { sub: string; role: string }
  ) {
    const trip = await this.repository.findTripWithDriver(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }

    const odometerDistanceKm = Number((dto.endOdometerReading - dto.startOdometerReading).toFixed(2));
    const verification = await this.repository.saveStaffTripEvidence({
      tripId,
      startOdometerReading: dto.startOdometerReading,
      endOdometerReading: dto.endOdometerReading,
      odometerDistanceKm,
      startOdometerPhotoKey: dto.startOdometerPhotoKey,
      endOdometerPhotoKey: dto.endOdometerPhotoKey,
      vehiclePhotos: dto.vehiclePhotos,
      notes: dto.notes,
      editorAdminId: user.sub,
      existingAuditLog: trip.editAuditLog,
    });

    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'TRIP_EDITED',
      actorType: 'ADMIN',
      actorUserId: user.sub,
      actorRole: user.role,
      summary: `Staff recorded manual trip evidence (${odometerDistanceKm} km)`,
      reason: dto.notes ?? null,
      metadata: {
        manualEvidence: true,
        odometerDistanceKm,
      },
    });

    return {
      tripId,
      manualEvidence: true,
      odometerDistanceKm,
      verification,
    };
  }
}
