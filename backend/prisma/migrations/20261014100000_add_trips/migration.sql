CREATE TYPE "TripStatus" AS ENUM ('ASSIGNED', 'ONGOING', 'CLOSED');

CREATE TABLE "trips" (
  "id" UUID NOT NULL,
  "code" VARCHAR(30) NOT NULL,
  "driver_id" UUID NOT NULL,
  "status" "TripStatus" NOT NULL DEFAULT 'ASSIGNED',
  "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
  "pickup_latitude" DECIMAL(9,6) NOT NULL,
  "pickup_longitude" DECIMAL(9,6) NOT NULL,
  "destination_latitude" DECIMAL(9,6) NOT NULL,
  "destination_longitude" DECIMAL(9,6) NOT NULL,
  "pickup_address" VARCHAR(500) NOT NULL,
  "drop_address" VARCHAR(500) NOT NULL,
  "route_short_label" VARCHAR(300),
  "company" VARCHAR(200) NOT NULL,
  "vehicle_needed" VARCHAR(100) NOT NULL,
  "distance_km" DECIMAL(10,2) NOT NULL,
  "eta_minutes" INTEGER NOT NULL,
  "contact_name" VARCHAR(150) NOT NULL,
  "contact_phone" VARCHAR(30) NOT NULL,
  "contact_company_label" VARCHAR(250) NOT NULL,
  "notes" VARCHAR(2000),
  "concern_pending" BOOLEAN NOT NULL DEFAULT false,
  "started_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "wallet_credit_amount" DECIMAL(12,2),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "trips_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "trips_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "trips_pickup_latitude_check" CHECK ("pickup_latitude" BETWEEN -90 AND 90),
  CONSTRAINT "trips_pickup_longitude_check" CHECK ("pickup_longitude" BETWEEN -180 AND 180),
  CONSTRAINT "trips_destination_latitude_check" CHECK ("destination_latitude" BETWEEN -90 AND 90),
  CONSTRAINT "trips_destination_longitude_check" CHECK ("destination_longitude" BETWEEN -180 AND 180),
  CONSTRAINT "trips_distance_km_check" CHECK ("distance_km" >= 0),
  CONSTRAINT "trips_eta_minutes_check" CHECK ("eta_minutes" >= 0),
  CONSTRAINT "trips_wallet_credit_amount_check" CHECK ("wallet_credit_amount" IS NULL OR "wallet_credit_amount" >= 0)
);

CREATE UNIQUE INDEX "trips_code_key" ON "trips"("code");
CREATE INDEX "trips_driver_id_status_scheduled_at_idx" ON "trips"("driver_id", "status", "scheduled_at");
