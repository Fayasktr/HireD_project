import {
  HistoryTripDetailsRecord,
  HistoryTripRecord,
  TripRecord,
} from '../repositories/driver-trips.repository.js';
import {
  DriverTrip,
  TripHistoryDetails,
  TripHistoryItem,
  TripStatus,
} from '../types/driver-trips.types.js';
import { tripStatePolicy } from './trip-state.policy.js';

const DISPLAY_TIME_ZONE = 'Asia/Kolkata';

export class TripPresentationMapper {
  toDriverTrip(record: TripRecord, now: Date): DriverTrip {
    const isToday = this.sameDay(this.calendarDay(record.scheduledAt), this.calendarDay(now));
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
      scheduledAt: record.scheduledAt.toISOString(),
      scheduledLabel: this.scheduledLabel(record.scheduledAt, now),
      isToday,
      startLocked: record.status === 'ASSIGNED' && tripStatePolicy.isStartLocked(record.scheduledAt, now),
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
      startLocation:
        record.startLatitude === null || record.startLongitude === null
          ? null
          : {
            latitude: Number(record.startLatitude),
            longitude: Number(record.startLongitude),
          },
      startOdometerReading: record.startOdometerReading === null ? null : Number(record.startOdometerReading),
      endOdometerReading: record.endOdometerReading === null ? null : Number(record.endOdometerReading),
      odometerDistanceKm: record.odometerDistanceKm === null ? null : Number(record.odometerDistanceKm),
      gpsDistanceKm: record.gpsDistanceKm === null ? null : Number(record.gpsDistanceKm),
      discrepancyPercent: record.discrepancyPercent === null ? null : Number(record.discrepancyPercent),
      payoutHoldStatus: this.resolvePayoutHoldStatus(record),
      walletCreditAmount: record.walletCreditAmount === null ? null : Number(record.walletCreditAmount),
      hasCloseSelfie: Boolean(record.closeSelfiePath),
      parentTripId: record.parentTripId,
      legIndex: record.legIndex,
      legs: (record.legs ?? []).map((leg) => ({
        id: leg.id,
        code: leg.code,
        legIndex: leg.legIndex ?? 0,
        status: leg.status.toLowerCase() as TripStatus,
        otpRequired: leg.otpRequired,
        pickup: {
          latitude: Number(leg.pickupLatitude),
          longitude: Number(leg.pickupLongitude),
        },
        destination: {
          latitude: Number(leg.destinationLatitude),
          longitude: Number(leg.destinationLongitude),
        },
        pickupAddress: leg.pickupAddress,
        dropAddress: leg.dropAddress,
        routeShortLabel: leg.routeShortLabel,
        vehicleNeeded: leg.vehicleNeeded,
        distanceKm: Number(leg.distanceKm),
        etaMinutes: leg.etaMinutes,
        startedAt: leg.startedAt?.toISOString() ?? null,
        completedAt: leg.completedAt?.toISOString() ?? null,
        payoutHoldStatus: leg.payoutHoldStatus,
      })),
    };
  }

  /** Parent exchange hold follows any child leg still pending review. */
  private resolvePayoutHoldStatus(record: TripRecord) {
    const legs = record.legs ?? [];
    if (legs.length > 0 && legs.some((leg) => leg.payoutHoldStatus === 'PENDING_REVIEW')) {
      return 'PENDING_REVIEW' as const;
    }
    return record.payoutHoldStatus;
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

  calendarDay(value: Date): { year: number; month: number; day: number } {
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

  sameDay(
    left: { year: number; month: number; day: number },
    right: { year: number; month: number; day: number },
  ): boolean {
    return left.year === right.year && left.month === right.month && left.day === right.day;
  }
}

export const tripPresentationMapper = new TripPresentationMapper();
