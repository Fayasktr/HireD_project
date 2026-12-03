ALTER TABLE "trips" ADD COLUMN "vehicle_change_progress" JSONB;

ALTER TYPE "TripActivityEventType" ADD VALUE 'TRIP_LEG_STARTED';
ALTER TYPE "TripActivityEventType" ADD VALUE 'TRIP_LEG_CLOSED';
