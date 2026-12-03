-- Add explicit scheduled_start_at, scheduled_end_at, and derived reporting_at (1h before start)
ALTER TABLE "trips"
  ADD COLUMN IF NOT EXISTS "scheduled_start_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "scheduled_end_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "reporting_at" TIMESTAMPTZ(6);

ALTER TABLE "order_routes"
  ADD COLUMN IF NOT EXISTS "scheduled_start_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "scheduled_end_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "reporting_at" TIMESTAMPTZ(6);

-- Backfill existing order_routes from scheduled_at and eta_minutes
UPDATE "order_routes"
SET
  "scheduled_start_at" = COALESCE("scheduled_start_at", "scheduled_at"),
  "reporting_at" = COALESCE("reporting_at", "scheduled_at" - INTERVAL '1 hour'),
  "scheduled_end_at" = COALESCE(
    "scheduled_end_at",
    "scheduled_at" + (COALESCE("eta_minutes", 0) * INTERVAL '1 minute')
  )
WHERE "scheduled_at" IS NOT NULL;

-- Backfill existing trips from scheduled_at and trip_routes.eta_minutes
UPDATE "trips" AS t
SET
  "scheduled_start_at" = COALESCE(t."scheduled_start_at", t."scheduled_at"),
  "reporting_at" = COALESCE(t."reporting_at", t."scheduled_at" - INTERVAL '1 hour'),
  "scheduled_end_at" = COALESCE(
    t."scheduled_end_at",
    t."scheduled_at" + (COALESCE(tr."eta_minutes", 0) * INTERVAL '1 minute')
  )
FROM "trip_routes" AS tr
WHERE tr."trip_id" = t."id";

UPDATE "trips"
SET
  "scheduled_start_at" = COALESCE("scheduled_start_at", "scheduled_at"),
  "reporting_at" = COALESCE("reporting_at", "scheduled_at" - INTERVAL '1 hour'),
  "scheduled_end_at" = COALESCE("scheduled_end_at", "scheduled_at")
WHERE "scheduled_start_at" IS NULL;

CREATE INDEX IF NOT EXISTS "trips_driver_id_status_scheduled_start_at_idx"
  ON "trips" ("driver_id", "status", "scheduled_start_at");

CREATE INDEX IF NOT EXISTS "order_routes_scheduled_start_at_idx"
  ON "order_routes" ("scheduled_start_at");
