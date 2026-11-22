import { DriverLeaveRequest, LeaveRequestStatus } from '@prisma/client';

export { LeaveRequestStatus };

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

export interface DailyAvailabilityDto {
  date: AvailabilityDate;
  isAvailable: boolean;
  reason?: string;
}

export interface FirstWeekAvailabilityDto {
  unavailableDates: AvailabilityDate[];
}

export type DriverLeaveRequestRecord = DriverLeaveRequest;

export interface LeaveRequestResponse {
  id: string;
  driverId: string;
  driverCode?: string;
  date: string;
  reason: string | null;
  status: LeaveRequestStatus;
  reviewedById: string | null;
  rejectionReason: string | null;
  isEscalated: boolean;
  escalatedAt: string | null;
  slaExpiresAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface ListLeaveRequestsQuery {
  page: number;
  limit: number;
  status?: LeaveRequestStatus;
  driverId?: string;
  date?: string;
}

export interface DecideLeaveRequestDto {
  decision: 'APPROVE' | 'REJECT';
  rejectionReason?: string;
}

export interface IDriverAvailabilityRepository {
  findDriver(driverId: string): Promise<{ id: string; driverCode: string } | null>;
  findUnavailableDates(driverId: string): Promise<AvailabilityDate[]>;
  findTripAssignedDates(driverId: string): Promise<AvailabilityDate[]>;
  replaceUnavailableDates(driverId: string, dates: AvailabilityDate[]): Promise<void>;
  removeUnavailableDate(driverId: string, date: AvailabilityDate): Promise<void>;
  addUnavailableDate(driverId: string, date: AvailabilityDate): Promise<void>;

  createLeaveRequest(input: {
    driverId: string;
    date: Date;
    reason?: string;
    slaExpiresAt: Date;
  }): Promise<DriverLeaveRequestRecord>;
  findPendingLeaveRequest(driverId: string, date: Date): Promise<DriverLeaveRequestRecord | null>;
  deletePendingLeaveRequest(driverId: string, date: Date): Promise<void>;
  findLeaveRequestById(id: string): Promise<DriverLeaveRequestRecord | null>;
  findAndCountLeaveRequests(
    query: ListLeaveRequestsQuery
  ): Promise<{ items: (DriverLeaveRequestRecord & { driver: { driverCode: string } })[]; total: number }>;
  decideLeaveRequest(
    id: string,
    reviewedById: string,
    status: LeaveRequestStatus,
    rejectionReason?: string
  ): Promise<DriverLeaveRequestRecord>;
}
