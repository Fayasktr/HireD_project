ALTER TABLE "trips"
  ADD COLUMN "start_selfie_path" VARCHAR(512),
  ADD COLUMN "start_client_timestamp" TIMESTAMPTZ(6),
  ADD COLUMN "start_latitude" DECIMAL(9,6),
  ADD COLUMN "start_longitude" DECIMAL(9,6),
  ADD CONSTRAINT "trips_start_latitude_check" CHECK ("start_latitude" IS NULL OR "start_latitude" BETWEEN -90 AND 90),
  ADD CONSTRAINT "trips_start_longitude_check" CHECK ("start_longitude" IS NULL OR "start_longitude" BETWEEN -180 AND 180),
  ADD CONSTRAINT "trips_start_location_pair_check" CHECK (("start_latitude" IS NULL) = ("start_longitude" IS NULL));
