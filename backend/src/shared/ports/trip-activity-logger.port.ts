import type { Prisma } from '@prisma/client';

export type TripActivityActorType = 'ADMIN' | 'DRIVER' | 'COMPANY' | 'SYSTEM';

export type TripActivityEventType =
  | 'TRIP_CREATED'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_REASSIGNED'
  | 'TRIP_EDITED'
  | 'TRIP_STARTED'
  | 'TRIP_LEG_STARTED'
  | 'TRIP_LEG_CLOSED'
  | 'TRIP_CLOSED'
  | 'TRIP_CANCELLED'
  | 'ADMIN_CLOSED'
  | 'CONCERN_RAISED'
  | 'CONCERN_APPROVED'
  | 'CONCERN_REJECTED'
  | 'VEHICLE_REPLACED'
  | 'ODOMETER_EXPLANATION_SUBMITTED'
  | 'ODOMETER_DISCREPANCY_RESOLVED'
  | 'BACKDATED_APPROVED'
  | 'BACKDATED_REJECTED'
  | 'OUTSOURCED_SHARE_UPDATED'
  | 'PAYOUT_UPDATED';

export interface RecordTripActivityInput {
  tripId: string;
  eventType: TripActivityEventType;
  actorType: TripActivityActorType;
  actorUserId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  fromDriverId?: string | null;
  toDriverId?: string | null;
  summary: string;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  tx?: Prisma.TransactionClient;
}

export interface ITripActivityLogger {
  record(input: RecordTripActivityInput): Promise<void>;
  recordSafe(input: RecordTripActivityInput): Promise<void>;
}

export const noopTripActivityLogger: ITripActivityLogger = {
  async record(): Promise<void> {},
  async recordSafe(): Promise<void> {},
};
