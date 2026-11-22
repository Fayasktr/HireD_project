-- Vehicle Change parent/child legs (self-referential trips)
ALTER TABLE "trips" ADD COLUMN IF NOT EXISTS "parent_trip_id" UUID;
ALTER TABLE "trips" ADD COLUMN IF NOT EXISTS "leg_index" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'trips_parent_trip_id_fkey'
  ) THEN
    ALTER TABLE "trips"
      ADD CONSTRAINT "trips_parent_trip_id_fkey"
      FOREIGN KEY ("parent_trip_id") REFERENCES "trips"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "trips_parent_trip_id_leg_index_key"
  ON "trips"("parent_trip_id", "leg_index");

CREATE INDEX IF NOT EXISTS "trips_parent_trip_id_leg_index_idx"
  ON "trips"("parent_trip_id", "leg_index");
