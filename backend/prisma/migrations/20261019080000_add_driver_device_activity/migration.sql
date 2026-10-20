ALTER TABLE "driver_devices" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "driver_devices_driver_id_is_active_idx" ON "driver_devices"("driver_id", "is_active");
