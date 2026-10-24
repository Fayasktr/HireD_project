export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type AvailabilityDate = string;

export interface DriverAvailabilityResponse {
  /** Stable driver primary key (UUID). */
  driverId: string;
  /** Human-readable driver code (e.g. DRV-…). */
  driverCode: string;
  unavailableDates: AvailabilityDate[];
  tripAssignedDates: AvailabilityDate[];
}

export interface SaveAvailabilityDto {
  unavailableDates: AvailabilityDate[];
}

export interface IDriverAvailabilityRepository {
  findDriver(driverId: string): Promise<{ id: string; driverCode: string } | null>;
  findUnavailableDates(driverId: string): Promise<AvailabilityDate[]>;
  findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]>;
  replaceUnavailableDates(driverId: string, dates: AvailabilityDate[]): Promise<void>;
  removeUnavailableDate(driverId: string, date: AvailabilityDate): Promise<void>;
}
