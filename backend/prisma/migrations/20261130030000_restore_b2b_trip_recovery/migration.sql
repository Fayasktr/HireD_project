ALTER TABLE "trips"
  ADD COLUMN "recovery_order_id" UUID,
  ADD COLUMN "parent_trip_id" UUID,
  ADD COLUMN "recovery_details" JSONB,
  ADD COLUMN "pickup_delay_alerted_at" TIMESTAMPTZ(6);

CREATE INDEX "trips_recovery_order_id_idx" ON "trips"("recovery_order_id");
CREATE UNIQUE INDEX "trips_parent_trip_id_key" ON "trips"("parent_trip_id");

ALTER TABLE "trips"
  ADD CONSTRAINT "trips_recovery_order_id_fkey" FOREIGN KEY ("recovery_order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "trips_parent_trip_id_fkey" FOREIGN KEY ("parent_trip_id") REFERENCES "trips"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concerns"
  ADD COLUMN "acknowledged_at" TIMESTAMPTZ(6),
  ADD COLUMN "acknowledged_by_id" UUID;
