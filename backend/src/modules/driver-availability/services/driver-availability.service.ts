import { BadRequestError, NotFoundError } from '../../../shared/errors/app.error.js';
import {
  DailyAvailabilityDto,
  DecideLeaveRequestDto,
  DriverAvailabilityResponse,
  FirstWeekAvailabilityDto,
  IDriverAvailabilityRepository,
  ISO_DATE_PATTERN,
  LeaveRequestResponse,
  ListLeaveRequestsQuery,
  SaveAvailabilityDto,
} from '../types/driver-availability.types.js';

export interface IDriverAvailabilityService {
  get(driverId: string): Promise<DriverAvailabilityResponse>;
  save(driverId: string, dto: SaveAvailabilityDto): Promise<DriverAvailabilityResponse>;
  remove(driverId: string, date: string): Promise<DriverAvailabilityResponse>;
  submitDailyAvailability(driverId: string, dto: DailyAvailabilityDto): Promise<any>;
  setFirstWeekAvailability(driverId: string, dto: FirstWeekAvailabilityDto): Promise<DriverAvailabilityResponse>;
  listLeaveRequests(query: ListLeaveRequestsQuery): Promise<{ items: LeaveRequestResponse[]; total: number; page: number; limit: number }>;
  decideLeaveRequest(id: string, reviewerAdminId: string, dto: DecideLeaveRequestDto): Promise<LeaveRequestResponse>;
}

export class DriverAvailabilityService implements IDriverAvailabilityService {
  constructor(private readonly repository: IDriverAvailabilityRepository, private readonly today = () => new Date()) {}

  async get(driverId: string): Promise<DriverAvailabilityResponse> {
    return this.read(driverId);
  }

  async save(driverId: string, dto: SaveAvailabilityDto): Promise<DriverAvailabilityResponse> {
    const driver = await this.requireDriver(driverId);
    const dates = [...new Set(dto.unavailableDates)].sort();
    this.validateNotPast(dates);
    const assignedDates = await this.repository.findTripAssignedDates(driverId);
    const assigned = new Set(assignedDates);
    const conflictingDate = dates.find((date) => assigned.has(date));
    if (conflictingDate) throw new BadRequestError(`Date ${conflictingDate} already has an assigned trip`);
    await this.repository.replaceUnavailableDates(driver.id, dates);
    return this.response(driver.id, driver.driverCode, dates, assignedDates);
  }

  async remove(driverId: string, date: string): Promise<DriverAvailabilityResponse> {
    await this.requireDriver(driverId);
    this.validateDate(date);
    await this.repository.removeUnavailableDate(driverId, date);
    return this.read(driverId);
  }

  async submitDailyAvailability(driverId: string, dto: DailyAvailabilityDto): Promise<any> {
    await this.requireDriver(driverId);
    this.validateDate(dto.date);
    const dateObj = new Date(`${dto.date}T00:00:00.000Z`);

    if (dto.isAvailable) {
      await this.repository.deletePendingLeaveRequest(driverId, dateObj);
      await this.repository.removeUnavailableDate(driverId, dto.date);
      return {
        date: dto.date,
        isAvailable: true,
        message: 'Availability confirmed for scheduled date.',
      };
    } else {
      // 3 hours SLA calculation from now
      const slaExpiresAt = new Date(Date.now() + 3 * 60 * 60 * 1000);
      const leaveRequest = await this.repository.createLeaveRequest({
        driverId,
        date: dateObj,
        reason: dto.reason,
        slaExpiresAt,
      });

      return {
        date: dto.date,
        isAvailable: false,
        leaveRequestId: leaveRequest.id,
        status: leaveRequest.status,
        slaExpiresAt: slaExpiresAt.toISOString(),
        message: 'Leave request submitted for admin review.',
      };
    }
  }

  async setFirstWeekAvailability(
    driverId: string,
    dto: FirstWeekAvailabilityDto
  ): Promise<DriverAvailabilityResponse> {
    return this.save(driverId, { unavailableDates: dto.unavailableDates });
  }

  async listLeaveRequests(query: ListLeaveRequestsQuery) {
    const { items, total } = await this.repository.findAndCountLeaveRequests(query);
    return {
      items: items.map((item) => ({
        id: item.id,
        driverId: item.driverId,
        driverCode: item.driver.driverCode,
        date: item.date.toISOString().slice(0, 10),
        reason: item.reason,
        status: item.status,
        reviewedById: item.reviewedById,
        rejectionReason: item.rejectionReason,
        isEscalated: item.isEscalated,
        escalatedAt: item.escalatedAt ? item.escalatedAt.toISOString() : null,
        slaExpiresAt: item.slaExpiresAt ? item.slaExpiresAt.toISOString() : null,
        reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
      })),
      page: query.page,
      limit: query.limit,
      total,
    };
  }

  async decideLeaveRequest(
    id: string,
    reviewerAdminId: string,
    dto: DecideLeaveRequestDto
  ): Promise<LeaveRequestResponse> {
    const existing = await this.repository.findLeaveRequestById(id);
    if (!existing) {
      throw new NotFoundError('DriverLeaveRequest', id);
    }

    if (existing.status !== 'PENDING') {
      throw new BadRequestError(`Leave request is already decided with status ${existing.status}`);
    }

    const nextStatus = dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const updated = await this.repository.decideLeaveRequest(
      id,
      reviewerAdminId,
      nextStatus as any,
      dto.rejectionReason
    );

    if (dto.decision === 'APPROVE') {
      const dateStr = existing.date.toISOString().slice(0, 10);
      await this.repository.addUnavailableDate(existing.driverId, dateStr);
    }

    return {
      id: updated.id,
      driverId: updated.driverId,
      driverCode: (existing as any).driver?.driverCode ?? (updated as any).driver?.driverCode,
      date: updated.date.toISOString().slice(0, 10),
      reason: updated.reason,
      status: updated.status,
      reviewedById: updated.reviewedById,
      rejectionReason: updated.rejectionReason,
      isEscalated: updated.isEscalated,
      escalatedAt: updated.escalatedAt ? updated.escalatedAt.toISOString() : null,
      slaExpiresAt: updated.slaExpiresAt ? updated.slaExpiresAt.toISOString() : null,
      reviewedAt: updated.reviewedAt ? updated.reviewedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  private async read(driverId: string): Promise<DriverAvailabilityResponse> {
    const driver = await this.requireDriver(driverId);
    const [unavailableDates, tripAssignedDates] = await Promise.all([
      this.repository.findUnavailableDates(driverId),
      this.repository.findTripAssignedDates(driverId),
    ]);
    return this.response(driver.id, driver.driverCode, unavailableDates, tripAssignedDates);
  }

  private async requireDriver(driverId: string): Promise<{ id: string; driverCode: string }> {
    const driver = await this.repository.findDriver(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private validateNotPast(dates: string[]): void {
    const today = this.today().toISOString().slice(0, 10);
    const invalid = dates.find((date) => !this.isValidCalendarDate(date) || date <= today);
    if (invalid) throw new BadRequestError(`Unavailable date ${invalid} must be a future date`);
  }

  private validateDate(date: string): void {
    if (!this.isValidCalendarDate(date)) throw new BadRequestError('Date must use yyyy-MM-dd format');
  }

  private isValidCalendarDate(date: string): boolean {
    if (!ISO_DATE_PATTERN.test(date)) return false;
    const parsed = new Date(`${date}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  }

  private response(
    driverId: string,
    driverCode: string,
    unavailableDates: string[],
    tripAssignedDates: string[],
  ): DriverAvailabilityResponse {
    return {
      driverId,
      driverCode,
      unavailableDates: [...unavailableDates].sort(),
      tripAssignedDates: [...tripAssignedDates].sort(),
    };
  }
}
