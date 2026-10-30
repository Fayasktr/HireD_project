-- CreateEnum
CREATE TYPE "DriverDevicePlatform" AS ENUM ('ANDROID', 'IOS');

-- CreateTable
CREATE TABLE "driver_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "driver_id" UUID NOT NULL,
    "fcm_token" VARCHAR(512) NOT NULL,
    "platform" "DriverDevicePlatform" NOT NULL DEFAULT 'ANDROID',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "driver_devices_fcm_token_key" ON "driver_devices"("fcm_token");

-- CreateIndex
CREATE INDEX "driver_devices_driver_id_idx" ON "driver_devices"("driver_id");

-- CreateIndex
CREATE INDEX "driver_devices_is_active_idx" ON "driver_devices"("is_active");

-- CreateIndex
CREATE INDEX "driver_devices_last_seen_idx" ON "driver_devices"("last_seen");

-- AddForeignKey
ALTER TABLE "driver_devices" ADD CONSTRAINT "driver_devices_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
