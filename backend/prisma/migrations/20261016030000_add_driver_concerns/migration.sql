CREATE TYPE "ConcernType" AS ENUM ('PRE_TRIP', 'EMERGENCY');
CREATE TYPE "ConcernReason" AS ENUM (
  'SCHEDULE_CONFLICT', 'FAMILY_EMERGENCY', 'VEHICLE_ISSUE',
  'UNABLE_TO_REACH_PICKUP', 'ACCIDENT', 'FLAT_TIRE',
  'VEHICLE_BREAKDOWN', 'MEDICAL_EMERGENCY', 'POLICE_ISSUE', 'OTHER'
);
CREATE TYPE "ConcernStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

CREATE TABLE "concerns" (
  "id" UUID NOT NULL,
  "trip_id" UUID NOT NULL,
  "driver_id" UUID NOT NULL,
  "type" "ConcernType" NOT NULL,
  "reason" "ConcernReason" NOT NULL,
  "description" VARCHAR(300) NOT NULL,
  "status" "ConcernStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "latitude" DECIMAL(9,6),
  "longitude" DECIMAL(9,6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "concerns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "concerns_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "concerns_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "concerns_driver_id_created_at_idx" ON "concerns"("driver_id", "created_at");
CREATE INDEX "concerns_trip_id_created_at_idx" ON "concerns"("trip_id", "created_at");
