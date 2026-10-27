-- =============================================================================
-- Normalize trips & orders: split concern groups; drop duplicated concern*
-- columns from trips (source of truth = concerns). Keep trips.company string
-- and nullable order_id for manual / one-time businesses.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1) Trip child tables + backfill
-- ---------------------------------------------------------------------------
CREATE TABLE "trip_routes" (
    "trip_id" UUID NOT NULL,
    "pickup_latitude" DECIMAL(9,6) NOT NULL,
    "pickup_longitude" DECIMAL(9,6) NOT NULL,
    "destination_latitude" DECIMAL(9,6) NOT NULL,
    "destination_longitude" DECIMAL(9,6) NOT NULL,
    "pickup_address" VARCHAR(500) NOT NULL,
    "drop_address" VARCHAR(500) NOT NULL,
    "route_short_label" VARCHAR(300),
    "vehicle_needed" VARCHAR(100) NOT NULL,
    "distance_km" DECIMAL(10,2) NOT NULL,
    "eta_minutes" INTEGER NOT NULL,
    CONSTRAINT "trip_routes_pkey" PRIMARY KEY ("trip_id")
);

INSERT INTO "trip_routes" (
    "trip_id", "pickup_latitude", "pickup_longitude", "destination_latitude", "destination_longitude",
    "pickup_address", "drop_address", "route_short_label", "vehicle_needed", "distance_km", "eta_minutes"
)
SELECT
    "id", "pickup_latitude", "pickup_longitude", "destination_latitude", "destination_longitude",
    "pickup_address", "drop_address", "route_short_label", "vehicle_needed", "distance_km", "eta_minutes"
FROM "trips";

ALTER TABLE "trip_routes"
    ADD CONSTRAINT "trip_routes_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trip_contacts" (
    "trip_id" UUID NOT NULL,
    "contact_name" VARCHAR(150) NOT NULL,
    "contact_phone" VARCHAR(30) NOT NULL,
    "contact_company_label" VARCHAR(250) NOT NULL,
    CONSTRAINT "trip_contacts_pkey" PRIMARY KEY ("trip_id")
);

INSERT INTO "trip_contacts" ("trip_id", "contact_name", "contact_phone", "contact_company_label")
SELECT "id", "contact_name", "contact_phone", "contact_company_label" FROM "trips";

ALTER TABLE "trip_contacts"
    ADD CONSTRAINT "trip_contacts_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trip_executions" (
    "trip_id" UUID NOT NULL,
    "start_selfie_path" VARCHAR(512),
    "close_selfie_path" VARCHAR(512),
    "drop_otp" VARCHAR(6),
    "start_client_timestamp" TIMESTAMPTZ(6),
    "start_latitude" DECIMAL(9,6),
    "start_longitude" DECIMAL(9,6),
    "end_latitude" DECIMAL(9,6),
    "end_longitude" DECIMAL(9,6),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    CONSTRAINT "trip_executions_pkey" PRIMARY KEY ("trip_id")
);

INSERT INTO "trip_executions" (
    "trip_id", "start_selfie_path", "close_selfie_path", "drop_otp", "start_client_timestamp",
    "start_latitude", "start_longitude", "end_latitude", "end_longitude",
    "started_at", "completed_at", "ended_at"
)
SELECT
    "id", "start_selfie_path", "close_selfie_path", "drop_otp", "start_client_timestamp",
    "start_latitude", "start_longitude", "end_latitude", "end_longitude",
    "started_at", "completed_at", "ended_at"
FROM "trips";

ALTER TABLE "trip_executions"
    ADD CONSTRAINT "trip_executions_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "trip_executions_ended_at_trip_id_idx" ON "trip_executions"("ended_at", "trip_id");

CREATE TABLE "trip_closures" (
    "trip_id" UUID NOT NULL,
    "outcome" "TripOutcome",
    "closed_by" "TripClosedBy",
    "closure_note" VARCHAR(2000),
    "closure_noted_at" TIMESTAMPTZ(6),
    CONSTRAINT "trip_closures_pkey" PRIMARY KEY ("trip_id")
);

INSERT INTO "trip_closures" ("trip_id", "outcome", "closed_by", "closure_note", "closure_noted_at")
SELECT "id", "outcome", "closed_by", "closure_note", "closure_noted_at" FROM "trips";

ALTER TABLE "trip_closures"
    ADD CONSTRAINT "trip_closures_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trip_commercials" (
    "trip_id" UUID NOT NULL,
    "trip_amount" DECIMAL(12,2),
    "driver_split_percent" DECIMAL(5,2),
    "company_split_percent" DECIMAL(5,2),
    "company_share_amount" DECIMAL(12,2),
    "wallet_credit_amount" DECIMAL(12,2),
    "payout_status" "TripPayoutStatus",
    "payout_credited_at" TIMESTAMPTZ(6),
    "settled_payout_at" TIMESTAMPTZ(6),
    "payout_batch_id" UUID,
    CONSTRAINT "trip_commercials_pkey" PRIMARY KEY ("trip_id")
);

INSERT INTO "trip_commercials" (
    "trip_id", "trip_amount", "driver_split_percent", "company_split_percent", "company_share_amount",
    "wallet_credit_amount", "payout_status", "payout_credited_at", "settled_payout_at", "payout_batch_id"
)
SELECT
    "id", "trip_amount", "driver_split_percent", "company_split_percent", "company_share_amount",
    "wallet_credit_amount", "payout_status", "payout_credited_at", "settled_payout_at", "payout_batch_id"
FROM "trips";

ALTER TABLE "trip_commercials"
    ADD CONSTRAINT "trip_commercials_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trip_commercials"
    ADD CONSTRAINT "trip_commercials_payout_batch_id_fkey"
    FOREIGN KEY ("payout_batch_id") REFERENCES "driver_payout_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "trip_commercials_payout_batch_id_idx" ON "trip_commercials"("payout_batch_id");

-- Drop old trip payout FK / indexes before dropping columns
ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_payout_batch_id_fkey";
DROP INDEX IF EXISTS "trips_payout_batch_id_idx";
DROP INDEX IF EXISTS "trips_driver_id_ended_at_id_idx";

ALTER TABLE "trips" DROP COLUMN IF EXISTS "pickup_latitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "pickup_longitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "destination_latitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "destination_longitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "pickup_address";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "drop_address";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "route_short_label";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "vehicle_needed";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "distance_km";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "eta_minutes";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "contact_name";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "contact_phone";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "contact_company_label";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "concern_pending";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "concern_reason";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "concern_description";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "concern_raised_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "start_selfie_path";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "close_selfie_path";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "drop_otp";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "start_client_timestamp";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "start_latitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "start_longitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "end_latitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "end_longitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "started_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "completed_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "ended_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "outcome";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "closed_by";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "payout_status";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "payout_credited_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "settled_payout_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "payout_batch_id";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "closure_note";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "closure_noted_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "wallet_credit_amount";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "trip_amount";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "driver_split_percent";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "company_split_percent";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "company_share_amount";

CREATE INDEX IF NOT EXISTS "concerns_trip_id_status_idx" ON "concerns"("trip_id", "status");

-- ---------------------------------------------------------------------------
-- 2) Order child tables + backfill
-- ---------------------------------------------------------------------------
CREATE TABLE "order_routes" (
    "order_id" UUID NOT NULL,
    "pickup_address" VARCHAR(500),
    "pickup_latitude" DECIMAL(9,6),
    "pickup_longitude" DECIMAL(9,6),
    "drop_address" VARCHAR(500),
    "drop_latitude" DECIMAL(9,6),
    "drop_longitude" DECIMAL(9,6),
    "scheduled_at" TIMESTAMPTZ(6),
    "distance_km" DECIMAL(10,2),
    "eta_minutes" INTEGER,
    CONSTRAINT "order_routes_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_routes" (
    "order_id", "pickup_address", "pickup_latitude", "pickup_longitude",
    "drop_address", "drop_latitude", "drop_longitude", "scheduled_at", "distance_km", "eta_minutes"
)
SELECT
    "id", "pickup_address", "pickup_latitude", "pickup_longitude",
    "drop_address", "drop_latitude", "drop_longitude", "scheduled_at", "distance_km", "eta_minutes"
FROM "orders";

ALTER TABLE "order_routes"
    ADD CONSTRAINT "order_routes_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "order_routes_scheduled_at_idx" ON "order_routes"("scheduled_at");

CREATE TABLE "order_vehicle_requirements" (
    "order_id" UUID NOT NULL,
    "vehicle_id" UUID,
    "vehicle_needed" VARCHAR(100),
    "automatic" BOOLEAN NOT NULL DEFAULT false,
    "is_electric" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "order_vehicle_requirements_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_vehicle_requirements" ("order_id", "vehicle_id", "vehicle_needed", "automatic", "is_electric")
SELECT "id", "vehicle_id", "vehicle_needed", "automatic", "is_electric" FROM "orders";

ALTER TABLE "order_vehicle_requirements"
    ADD CONSTRAINT "order_vehicle_requirements_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "order_vehicle_requirements"
    ADD CONSTRAINT "order_vehicle_requirements_vehicle_id_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "company_vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "order_vehicle_requirements_vehicle_id_idx" ON "order_vehicle_requirements"("vehicle_id");

CREATE TABLE "order_contacts" (
    "order_id" UUID NOT NULL,
    "contact_name" VARCHAR(150),
    "contact_phone" VARCHAR(30),
    CONSTRAINT "order_contacts_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_contacts" ("order_id", "contact_name", "contact_phone")
SELECT "id", "contact_name", "contact_phone" FROM "orders";

ALTER TABLE "order_contacts"
    ADD CONSTRAINT "order_contacts_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "order_fares" (
    "order_id" UUID NOT NULL,
    "amount" DECIMAL(12,2),
    "fare_confirmed_at" TIMESTAMPTZ(6),
    "fare_confirmed_by" UUID,
    "fare_adjustment_note" VARCHAR(1000),
    CONSTRAINT "order_fares_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_fares" ("order_id", "amount", "fare_confirmed_at", "fare_confirmed_by", "fare_adjustment_note")
SELECT "id", "amount", "fare_confirmed_at", "fare_confirmed_by", "fare_adjustment_note" FROM "orders";

ALTER TABLE "order_fares"
    ADD CONSTRAINT "order_fares_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "order_fares"
    ADD CONSTRAINT "order_fares_fare_confirmed_by_fkey"
    FOREIGN KEY ("fare_confirmed_by") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "order_cancellations" (
    "order_id" UUID NOT NULL,
    "cancellation_fee" DECIMAL(12,2),
    "cancellation_reason" VARCHAR(500),
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" VARCHAR(50),
    CONSTRAINT "order_cancellations_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_cancellations" ("order_id", "cancellation_fee", "cancellation_reason", "cancelled_at", "cancelled_by")
SELECT "id", "cancellation_fee", "cancellation_reason", "cancelled_at", "cancelled_by"
FROM "orders"
WHERE "cancellation_fee" IS NOT NULL
   OR "cancellation_reason" IS NOT NULL
   OR "cancelled_at" IS NOT NULL
   OR "cancelled_by" IS NOT NULL;

ALTER TABLE "order_cancellations"
    ADD CONSTRAINT "order_cancellations_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "order_rejections" (
    "order_id" UUID NOT NULL,
    "rejection_reason" VARCHAR(1000),
    "rejection_noted_at" TIMESTAMPTZ(6),
    CONSTRAINT "order_rejections_pkey" PRIMARY KEY ("order_id")
);

INSERT INTO "order_rejections" ("order_id", "rejection_reason", "rejection_noted_at")
SELECT "id", "rejection_reason", "rejection_noted_at"
FROM "orders"
WHERE "rejection_reason" IS NOT NULL OR "rejection_noted_at" IS NOT NULL;

ALTER TABLE "order_rejections"
    ADD CONSTRAINT "order_rejections_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Drop legacy order FKs/indexes/columns
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_vehicle_id_fkey";
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_fare_confirmed_by_fkey";
DROP INDEX IF EXISTS "orders_vehicle_id_idx";
DROP INDEX IF EXISTS "orders_company_id_vehicle_id_scheduled_at_status_idx";
DROP INDEX IF EXISTS "orders_status_scheduled_at_idx";

ALTER TABLE "orders" DROP COLUMN IF EXISTS "pickup_address";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "pickup_latitude";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "pickup_longitude";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "drop_address";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "drop_latitude";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "drop_longitude";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "scheduled_at";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "vehicle_id";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "vehicle_needed";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "automatic";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "is_electric";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "contact_name";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "contact_phone";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "distance_km";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "eta_minutes";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "cancellation_fee";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "cancellation_reason";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "cancelled_at";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "cancelled_by";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "amount";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "fare_confirmed_at";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "fare_confirmed_by";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "fare_adjustment_note";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "rejection_reason";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "rejection_noted_at";

CREATE INDEX IF NOT EXISTS "orders_status_idx" ON "orders"("status");
