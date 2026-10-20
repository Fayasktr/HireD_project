CREATE TABLE "driver_devices" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "fcm_token" TEXT NOT NULL,
    "platform" VARCHAR(10) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_devices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "driver_devices_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "driver_devices_fcm_token_key" ON "driver_devices"("fcm_token");
CREATE INDEX "driver_devices_driver_id_idx" ON "driver_devices"("driver_id");
