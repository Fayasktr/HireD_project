ALTER TABLE "orders" ADD COLUMN "vehicle_id" UUID;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_vehicle_id_fkey"
  FOREIGN KEY ("vehicle_id") REFERENCES "company_vehicles"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "orders_vehicle_id_idx" ON "orders"("vehicle_id");
CREATE INDEX "orders_company_vehicle_schedule_status_idx"
  ON "orders"("company_id", "vehicle_id", "scheduled_at", "status");

CREATE UNIQUE INDEX "orders_active_vehicle_schedule_key"
  ON "orders"("company_id", "vehicle_id", "scheduled_at")
  WHERE "vehicle_id" IS NOT NULL AND "status" IN ('RECEIVED', 'ACCEPTED');
