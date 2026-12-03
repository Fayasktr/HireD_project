CREATE INDEX CONCURRENTLY "trips_pickup_region_id_scheduled_at_idx"
  ON "trips" ("pickup_region_id", "scheduled_at");
