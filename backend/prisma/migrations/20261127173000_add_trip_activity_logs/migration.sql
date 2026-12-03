-- CreateEnum
CREATE TYPE "TripActivityActorType" AS ENUM ('ADMIN', 'DRIVER', 'COMPANY', 'SYSTEM');

-- CreateEnum
CREATE TYPE "TripActivityEventType" AS ENUM (
  'TRIP_CREATED',
  'DRIVER_ASSIGNED',
  'DRIVER_REASSIGNED',
  'TRIP_EDITED',
  'TRIP_STARTED',
  'TRIP_CLOSED',
  'TRIP_CANCELLED',
  'ADMIN_CLOSED',
  'CONCERN_RAISED',
  'CONCERN_APPROVED',
  'CONCERN_REJECTED',
  'VEHICLE_REPLACED',
  'ODOMETER_EXPLANATION_SUBMITTED',
  'ODOMETER_DISCREPANCY_RESOLVED',
  'BACKDATED_APPROVED',
  'BACKDATED_REJECTED',
  'OUTSOURCED_SHARE_UPDATED',
  'PAYOUT_UPDATED'
);

-- CreateTable
CREATE TABLE "trip_activity_logs" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "event_type" "TripActivityEventType" NOT NULL,
    "actor_type" "TripActivityActorType" NOT NULL,
    "actor_user_id" UUID,
    "actor_name" VARCHAR(150),
    "actor_role" VARCHAR(50),
    "from_driver_id" UUID,
    "to_driver_id" UUID,
    "summary" VARCHAR(500) NOT NULL,
    "reason" VARCHAR(1000),
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trip_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "trip_activity_logs_trip_id_created_at_idx" ON "trip_activity_logs"("trip_id", "created_at");

-- CreateIndex
CREATE INDEX "trip_activity_logs_event_type_created_at_idx" ON "trip_activity_logs"("event_type", "created_at");

-- CreateIndex
CREATE INDEX "trip_activity_logs_actor_user_id_created_at_idx" ON "trip_activity_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "trip_activity_logs_from_driver_id_idx" ON "trip_activity_logs"("from_driver_id");

-- CreateIndex
CREATE INDEX "trip_activity_logs_to_driver_id_idx" ON "trip_activity_logs"("to_driver_id");

-- CreateIndex
CREATE INDEX "trip_activity_logs_created_at_idx" ON "trip_activity_logs"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "trip_activity_logs" ADD CONSTRAINT "trip_activity_logs_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_activity_logs" ADD CONSTRAINT "trip_activity_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_activity_logs" ADD CONSTRAINT "trip_activity_logs_from_driver_id_fkey" FOREIGN KEY ("from_driver_id") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_activity_logs" ADD CONSTRAINT "trip_activity_logs_to_driver_id_fkey" FOREIGN KEY ("to_driver_id") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
