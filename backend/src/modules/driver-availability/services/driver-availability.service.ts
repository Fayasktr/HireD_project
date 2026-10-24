import { BadRequestError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IDriverAvailabilityRepository, DriverAvailabilityResponse, SaveAvailabilityDto, ISO_DATE_PATTERN } from '../types/driver-availability.types.js';

export interface IDriverAvailabilityService {
  get(driverId: string): Promise<DriverAvailabilityResponse>;
  save(driverId: string, dto: SaveAvailabilityDto): Promise<DriverAvailabilityResponse>;
  remove(driverId: string, date: string): Promise<DriverAvailabilityResponse>;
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
