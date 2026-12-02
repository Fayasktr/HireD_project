import { TomorrowCalendarStatus } from '@/modules/leave-requests/types/leave-request.types.js';

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type AvailabilityDate = string;

export interface DriverAvailabilityResponse {
  driverId: string;
  driverCode: string;
  unavailableDates: AvailabilityDate[];
  pendingLeaveDates: AvailabilityDate[];
  rejectedLeaveDates: AvailabilityDate[];
  tomorrow: {
    forDate: AvailabilityDate;
    status: TomorrowCalendarStatus;
    shouldPrompt: boolean;
    promptSentAt: string | null;
  };
  tripAssignedDates: AvailabilityDate[];
}

export interface IDriverTripDatesRepository {
  findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]>;
}
