import type { TripSupportContact } from '@shared/ports/trip-support-contact.port';
import { tripClosureOtpField } from '@shared/utils/otp.util';
import {
  buildRouteShortLabel,
  extractShortPlaceName,
} from '../../../shared/location/short-place-name.util';
import {
  HistoryTripDetailsRecord,
  HistoryTripRecord,
  TripRecord,
} from '../repositories/driver-trips.repository';
import {
  DriverTrip,
  DriverTripLegDto,
  TripClosureProgress,
  TripHistoryDetails,
  TripHistoryItem,
  TripStatus,
  TripVehicleDetails,
} from '../types/driver-trips.types';
import { computeReportingAt } from '@shared/utils/schedule-date.util';
import { tripStatePolicy } from './trip-state.policy';

const DISPLAY_TIME_ZONE = 'Asia/Kolkata';
const timeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true,
});
const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIME_ZONE, month: 'short', day: 'numeric',
});
const calendarDayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric',
});

export class TripPresentationMapper {
  toDriverTrip(
    record: TripRecord,
    now: Date,
    supportContact: TripSupportContact | null = null,
  ): DriverTrip {
    const startAt = record.scheduledStartAt ?? record.scheduledAt;
    const reportingAt = record.reportingAt ?? computeReportingAt(startAt);
    const endAt =
      record.scheduledEndAt ??
      (record.etaMinutes > 0 ? new Date(startAt.getTime() + record.etaMinutes * 60_000) : null);
    const isToday = this.sameDay(this.calendarDay(startAt), this.calendarDay(now));
    const pickup = {
      latitude: Number(record.pickupLatitude),
      longitude: Number(record.pickupLongitude),
    };
    const destination = {
      latitude: Number(record.destinationLatitude),
      longitude: Number(record.destinationLongitude),
    };
    const pickupShortName = record.pickupShortName ?? extractShortPlaceName(record.pickupAddress);
    const dropShortName = record.dropShortName ?? extractShortPlaceName(record.dropAddress);
    const routeShortLabel =
      record.routeShortLabel ??
      buildRouteShortLabel(
        record.pickupAddress,
        record.dropAddress,
        record.pickupShortName,
        record.dropShortName,
      );
    const distanceKm = Number(record.distanceKm);
    const primaryVehicle = record.vehicle ?? null;
    const secondaryVehicle = record.category === 'VEHICLE_CHANGE' ? (record.secondaryVehicle ?? null) : null;

    return {
      id: record.id,
      code: record.code,
      driverId: record.driverId,
      status: record.status.toLowerCase() as TripStatus,
      entityType: record.entityType,
      category: record.category,
      b2cType: record.b2cType,
      otpRequired: record.otpRequired,
      customChecklistConfig: record.customChecklistConfig,
      ...(record.entityType === 'B2B' && record.category === 'OTHER_WORKS' && {
        customChecklistItems: record.customChecklistItems ?? [],
      }),
      workType: record.workType,
      scheduledAt: startAt.toISOString(),
      scheduledStartAt: startAt.toISOString(),
      scheduledEndAt: endAt ? endAt.toISOString() : null,
      reportingAt: reportingAt.toISOString(),
      scheduledLabel: this.scheduledLabel(startAt, now),
      isToday,
      startLocked: record.status === 'ASSIGNED' && tripStatePolicy.isStartLocked(startAt, now, reportingAt),
      latestConcern: record.latestConcern,
      pickup,
      destination,
      pickupAddress: record.pickupAddress,
      dropAddress: record.dropAddress,
      pickupShortName,
      dropShortName,
      routeShortLabel,
      company: record.company,
      vehicleNeeded: record.vehicleNeeded,
      vehicle: primaryVehicle,
      ...(record.category === 'VEHICLE_CHANGE' && {
        secondaryVehicle,
        vehicleChangeDetails: {
          primaryVehicle,
          secondaryVehicle,
          legs: [
            {
              leg: 1,
              role: 'PRIMARY',
              vehicle: primaryVehicle,
              pickup,
              destination,
              pickupAddress: record.pickupAddress,
              dropAddress: record.dropAddress,
              pickupShortName,
              dropShortName,
              routeShortLabel,
              distanceKm,
              etaMinutes: record.etaMinutes,
            },
            {
              leg: 2,
              role: 'SECONDARY',
              vehicle: secondaryVehicle,
              pickup: destination,
              destination: pickup,
              pickupAddress: record.dropAddress,
              dropAddress: record.pickupAddress,
              pickupShortName: dropShortName,
              dropShortName: pickupShortName,
              routeShortLabel: buildRouteShortLabel(
                record.dropAddress,
                record.pickupAddress,
                dropShortName,
                pickupShortName,
              ),
              distanceKm,
              etaMinutes: record.etaMinutes,
            },
          ],
        },
        legs: this.vehicleChangeLegs(record, {
          pickup,
          destination,
          pickupShortName,
          dropShortName,
          routeShortLabel,
          distanceKm,
          primaryVehicle,
          secondaryVehicle,
        }),
      }),
      distanceKm,
      etaMinutes: record.etaMinutes,
      contactName: record.contactName,
      contactPhone: record.contactPhone,
      contactEmail: record.contactEmail ?? '',
      contactCompanyLabel: record.contactCompanyLabel,
      notes: record.notes,
      startedAt: record.startedAt?.toISOString() ?? null,
      startLocation: record.startLocation,
      completedAt: record.completedAt?.toISOString() ?? null,
      startOdometerReading: record.startOdometerReading === null ? null : Number(record.startOdometerReading),
      endOdometerReading: record.endOdometerReading === null ? null : Number(record.endOdometerReading),
      odometerDistanceKm: record.odometerDistanceKm === null ? null : Number(record.odometerDistanceKm),
      gpsDistanceKm: record.gpsDistanceKm === null ? null : Number(record.gpsDistanceKm),
      discrepancyPercent: record.discrepancyPercent === null ? null : Number(record.discrepancyPercent),
      payoutHoldStatus: record.payoutHoldStatus,
      walletCreditAmount: record.walletCreditAmount === null ? null : Number(record.walletCreditAmount),
      hasCloseSelfie: Boolean(record.closeSelfiePath),
      expenses: record.expenses ?? [],
      closureProgress: record.status === 'ONGOING' ? this.toClosureProgress(record, now) : null,
      pickupRegionId: record.pickupRegionId ?? null,
      supportContact,
    };
  }

  private vehicleLabel(vehicle: TripVehicleDetails | null): string | null {
    if (!vehicle) return null;
    const parts = [vehicle.makeAndModel, vehicle.registrationNumber]
      .filter((part) => part?.trim());
    return parts.length ? parts.join(' · ') : null;
  }

  // Driver-facing leg lifecycle for Vehicle Change (leg 2 is the return route).
  private vehicleChangeLegs(
    record: TripRecord,
    route: {
      pickup: { latitude: number; longitude: number };
      destination: { latitude: number; longitude: number };
      pickupShortName: string | null;
      dropShortName: string | null;
      routeShortLabel: string | null;
      distanceKm: number;
      primaryVehicle: TripVehicleDetails | null;
      secondaryVehicle: TripVehicleDetails | null;
    },
  ): DriverTripLegDto[] {
    const progress = record.vehicleChangeProgress ?? null;
    const tripStatus = record.status.toUpperCase();
    const legStatus = (legIndex: 1 | 2): TripStatus => {
      const stored = legIndex === 1 ? progress?.leg1.status : progress?.leg2.status;
      if (stored) return stored.toLowerCase() as TripStatus;
      if (tripStatus === 'CLOSED') return 'closed';
      if (tripStatus === 'ONGOING') return legIndex === 1 ? 'ongoing' : 'assigned';
      return 'assigned';
    };
    const expenses = record.expenses ?? [];
    const leg1Closed = progress?.leg1.status === 'CLOSED';
    const leg1Expenses = leg1Closed
      ? expenses.slice(0, progress.leg1.expenseCount)
      : expenses;
    const leg2Expenses = leg1Closed ? expenses.slice(progress.leg1.expenseCount) : [];
    const expenseSummary = (items: typeof expenses) => ({
      hasExpenses: items.length > 0,
      expensesTotal: Number(items.reduce((sum, e) => sum + e.amount, 0).toFixed(2)),
    });

    return [
      {
        id: record.id,
        code: record.code,
        legIndex: 1,
        status: legStatus(1),
        pickup: route.pickup,
        destination: route.destination,
        pickupAddress: record.pickupAddress,
        dropAddress: record.dropAddress,
        pickupShortName: route.pickupShortName,
        dropShortName: route.dropShortName,
        vehicleNeeded: this.vehicleLabel(route.primaryVehicle) ?? record.vehicleNeeded,
        distanceKm: route.distanceKm,
        etaMinutes: record.etaMinutes,
        routeShortLabel: route.routeShortLabel,
        startedAt: progress?.leg1.startedAt ?? record.startedAt?.toISOString() ?? null,
        completedAt: progress?.leg1.completedAt ?? null,
        otpRequired: true,
        ...expenseSummary(leg1Expenses),
      },
      {
        id: record.id,
        code: record.code,
        legIndex: 2,
        status: legStatus(2),
        pickup: route.destination,
        destination: route.pickup,
        pickupAddress: record.dropAddress,
        dropAddress: record.pickupAddress,
        pickupShortName: route.dropShortName,
        dropShortName: route.pickupShortName,
        vehicleNeeded: this.vehicleLabel(route.secondaryVehicle) ?? record.vehicleNeeded,
        distanceKm: route.distanceKm,
        etaMinutes: record.etaMinutes,
        routeShortLabel: buildRouteShortLabel(
          record.dropAddress,
          record.pickupAddress,
          route.dropShortName,
          route.pickupShortName,
        ),
        startedAt: progress?.leg2.startedAt ?? null,
        completedAt: progress?.leg2.completedAt
          ?? (tripStatus === 'CLOSED' ? record.completedAt?.toISOString() ?? null : null),
        otpRequired: true,
        ...expenseSummary(leg2Expenses),
      },
    ];
  }

  toClosureProgress(record: TripRecord, now: Date): TripClosureProgress {
    const workflow = record.closureWorkflow;
    const expenseCount = workflow?.expenseCount ?? 0;
    const zeroExpensesConfirmed = workflow?.zeroExpensesConfirmed ?? false;
    const evidenceSubmitted = Boolean(workflow?.evidence);
    const otpRequired = Boolean(tripClosureOtpField(record));
    const email = workflow?.email;
    let emailStatus: TripClosureProgress['emailStatus'];
    if (!otpRequired) emailStatus = 'NOT_REQUIRED';
    else if (!workflow?.emailAvailable && (!email || email.status === 'FAILED' || email.expiresAt <= now)) {
      emailStatus = 'UNAVAILABLE';
    } else if (!email) emailStatus = 'NOT_REQUESTED';
    else emailStatus = email.expiresAt <= now ? 'EXPIRED' : email.status;

    let nextStep: TripClosureProgress['nextStep'];
    if (!expenseCount && !zeroExpensesConfirmed) nextStep = 'EXPENSES';
    else if (!evidenceSubmitted) nextStep = 'CLOSURE_EVIDENCE';
    else if (!otpRequired) nextStep = 'READY_TO_CLOSE';
    else nextStep = emailStatus === 'NOT_REQUESTED' ? 'REQUEST_OTP' : 'ENTER_OTP';

    return {
      expenseCount, zeroExpensesConfirmed, evidenceSubmitted, otpRequired, emailStatus, nextStep,
      emailLinkExpiresAt: emailStatus === 'UNAVAILABLE' || !otpRequired ? null : email?.expiresAt.toISOString() ?? null,
    };
  }

  toHistoryItem(record: HistoryTripRecord): TripHistoryItem {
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

  toHistoryDetails(record: HistoryTripDetailsRecord): TripHistoryDetails {
    const item = this.toHistoryItem(record);
    const issue = this.toHistoryIssue(record.concerns?.[0], true);
    const expenses = (record.expenses ?? []).map((expense) => ({
      id: expense.id,
      type: String(expense.type).toLowerCase(),
      amount: this.toWholeRupees(expense.amount),
      description: expense.description ?? null,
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

  toHistoryIssue(concern: HistoryTripRecord['concerns'][number] | undefined, details: boolean): any {
    if (!concern) return null;
    const type = concern.type === 'EMERGENCY' ? 'emergency' : 'concern';
    const status = concern.status === 'APPROVED' ? 'accepted'
      : concern.status === 'REJECTED' ? 'declined' : 'closed_by_admin';
    const summary = { type, status, admin_note: concern.remark ?? null };
    if (!details) return summary;
    const createdAt = concern.createdAt instanceof Date
      ? concern.createdAt.toISOString()
      : String(concern.createdAt);
    return {
      ...summary,
      reason: String(concern.reason).toLowerCase(),
      message: concern.description,
      admin_response: concern.remark ?? null,
      sent_at: createdAt,
      // Concern has no updatedAt column; keep field for API contract.
      reviewed_at: concern.updatedAt instanceof Date ? concern.updatedAt.toISOString() : null,
    };
  }

  toOutcome(value: string | null): TripHistoryItem['outcome'] {
    switch (value) {
      case 'CLOSED_BY_ADMIN': return 'closed_by_admin';
      case 'RELEASED': return 'released';
      case 'MISSED': return 'missed';
      case 'CANCELLED': return 'cancelled';
      default: return 'completed';
    }
  }

  toPayoutStatus(value: string | null, amount: unknown): 'credited' | 'none' | 'decided_by_admin' {
    if (value === 'DECIDED_BY_ADMIN') return 'decided_by_admin';
    if (value === 'CREDITED' || Number(amount ?? 0) > 0) return 'credited';
    return 'none';
  }

  toClosedBy(value: string | null): 'driver' | 'admin' | 'none' {
    if (value === 'ADMIN') return 'admin';
    if (value === 'DRIVER') return 'driver';
    return 'none';
  }

  toWholeRupees(value: unknown): number {
    return Math.round(Number(value ?? 0));
  }

  scheduledLabel(scheduledAt: Date, now: Date): string {
    const scheduledDay = this.calendarDay(scheduledAt);
    const today = this.calendarDay(now);
    const tomorrow = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
    const tomorrowDay = { year: tomorrow.getUTCFullYear(), month: tomorrow.getUTCMonth() + 1, day: tomorrow.getUTCDate() };
    const time = timeFormatter.format(scheduledAt);

    if (this.sameDay(scheduledDay, today)) return `Today · ${time}`;
    if (this.sameDay(scheduledDay, tomorrowDay)) return `Tomorrow · ${time}`;

    const date = shortDateFormatter.format(scheduledAt);
    return `${date} · ${time}`;
  }

  calendarDay(value: Date): { year: number; month: number; day: number } {
    const parts = calendarDayFormatter.formatToParts(value);
    const numberPart = (type: 'year' | 'month' | 'day'): number =>
      Number(parts.find((part) => part.type === type)?.value);
    return { year: numberPart('year'), month: numberPart('month'), day: numberPart('day') };
  }

  sameDay(
    left: { year: number; month: number; day: number },
    right: { year: number; month: number; day: number },
  ): boolean {
    return left.year === right.year && left.month === right.month && left.day === right.day;
  }
}

export const tripPresentationMapper = new TripPresentationMapper();
