import { IDriverTripsRepository, TripRecord } from './driver-trips.repository.js';
import { ConflictError, NotFoundError } from '../../shared/errors/app.error.js';
import { DriverTrip, DriverTripsResult, StartTripDto, TripStatus } from './driver-trips.types.js';

const DISPLAY_TIME_ZONE = 'Asia/Kolkata';

export interface IDriverTripsService {
  getMyTrips(driverId: string): Promise<DriverTripsResult>;
  startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip>;
}

export class DriverTripsService implements IDriverTripsService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getMyTrips(driverId: string): Promise<DriverTripsResult> {
    const now = this.now();
    const records = await this.repository.findActiveByDriverId(driverId);
    return { trips: records.map((record) => this.toDriverTrip(record, now)) };
  }

  async startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.status !== 'ASSIGNED') throw new ConflictError('Only an assigned trip can be started');

    const startedAt = this.now();
    if (trip.scheduledAt.getTime() > startedAt.getTime()) {
      throw new ConflictError('Trip cannot be started before its scheduled time');
    }

    const startedTrip = await this.repository.startAssignedTrip({
      tripId,
      driverId,
      selfiePath: dto.selfiePath,
      clientTimestamp: new Date(dto.timestamp),
      startedAt,
      location: dto.location,
    });
    if (!startedTrip) throw new ConflictError('Trip is no longer available to start');
    return this.toDriverTrip(startedTrip, startedAt);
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
      concernPending: record.concernPending,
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
