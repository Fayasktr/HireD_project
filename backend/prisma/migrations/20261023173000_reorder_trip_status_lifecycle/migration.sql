CREATE TYPE "TripStatus_new" AS ENUM (
  'ASSIGNED',
  'DRIVER_REACHED_PICKUP',
  'ONGOING',
  'DRIVER_REACHED_DESTINATION',
  'ISSUE_IN_BETWEEN_TRIP',
  'CLOSED',
  'REASSIGNED',
  'MISSED',
  'CANCELLED'
);

ALTER TABLE "trips"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "TripStatus_new" USING ("status"::text::"TripStatus_new"),
  ALTER COLUMN "status" SET DEFAULT 'ASSIGNED';

ALTER TYPE "TripStatus" RENAME TO "TripStatus_old";
ALTER TYPE "TripStatus_new" RENAME TO "TripStatus";
DROP TYPE "TripStatus_old";
