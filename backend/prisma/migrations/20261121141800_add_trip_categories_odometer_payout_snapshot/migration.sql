-- CreateEnum
CREATE TYPE "TripEntityType" AS ENUM ('B2B', 'B2C');

-- CreateEnum
CREATE TYPE "TripCategory" AS ENUM ('DELIVERY', 'RETURN', 'VEHICLE_CHANGE', 'OTHER_WORKS');

-- CreateEnum
CREATE TYPE "B2cTripType" AS ENUM ('ONE_WAY', 'ROUND_TRIP');

-- CreateEnum
CREATE TYPE "DriverType" AS ENUM ('SALARIED', 'COMMISSION', 'OUTSOURCED');

-- CreateEnum
CREATE TYPE "TripPayoutHoldStatus" AS ENUM ('NONE', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "drivers"
  ADD COLUMN "driver_type" "DriverType" NOT NULL DEFAULT 'COMMISSION',
  ADD COLUMN "payout_rate_config" JSONB DEFAULT '{}';

-- AlterTable
ALTER TABLE "orders"
  ADD COLUMN "entity_type" "TripEntityType" NOT NULL DEFAULT 'B2B',
  ADD COLUMN "category" "TripCategory" NOT NULL DEFAULT 'DELIVERY',
  ADD COLUMN "b2c_type" "B2cTripType",
  ADD COLUMN "otp_required" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "custom_checklist_config" JSONB,
  ADD COLUMN "yard_receiver_otp" VARCHAR(6),
  ADD COLUMN "b2c_link_otp" VARCHAR(6);

-- AlterTable
ALTER TABLE "trips"
  ADD COLUMN "entity_type" "TripEntityType" NOT NULL DEFAULT 'B2B',
  ADD COLUMN "category" "TripCategory" NOT NULL DEFAULT 'DELIVERY',
  ADD COLUMN "b2c_type" "B2cTripType",
  ADD COLUMN "otp_required" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "custom_checklist_config" JSONB;

-- AlterTable
ALTER TABLE "trip_executions"
  ADD COLUMN "yard_receiver_otp" VARCHAR(6),
  ADD COLUMN "b2c_link_otp" VARCHAR(6),
  ADD COLUMN "start_odometer_reading" DECIMAL(10,2),
  ADD COLUMN "start_odometer_photo_path" VARCHAR(512),
  ADD COLUMN "end_odometer_reading" DECIMAL(10,2),
  ADD COLUMN "end_odometer_photo_path" VARCHAR(512),
  ADD COLUMN "odometer_distance_km" DECIMAL(10,2),
  ADD COLUMN "gps_distance_km" DECIMAL(10,2),
  ADD COLUMN "discrepancy_percent" DECIMAL(6,2),
  ADD COLUMN "gps_signal_poor" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "driver_explanation" VARCHAR(1000),
  ADD COLUMN "vehicle_photos" JSONB,
  ADD COLUMN "secondary_vehicle_photos" JSONB,
  ADD COLUMN "handover_checklist" JSONB,
  ADD COLUMN "custom_checklist_items" JSONB;

-- AlterTable
ALTER TABLE "trip_commercials"
  ADD COLUMN "payout_hold_status" "TripPayoutHoldStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "applied_driver_type" "DriverType",
  ADD COLUMN "payout_snapshot" JSONB;
