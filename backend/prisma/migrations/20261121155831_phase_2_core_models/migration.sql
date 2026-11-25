-- CreateEnum
CREATE TYPE "ApprovalRequestType" AS ENUM ('CLIENT_PRICE_CHART', 'COMPANY_CREDIT_LIMIT', 'OUTSOURCED_PAYOUT', 'BACKDATED_TRIP', 'DRIVER_SALARY_CHANGE', 'GENERAL');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DriverVerificationStage" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'DOCUMENTS_VERIFIED', 'APPROVED', 'ACTIVE');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "TripCategory" ADD VALUE IF NOT EXISTS 'B2C';

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'HELD_FOR_CREDIT_APPROVAL';

-- AlterEnum
ALTER TYPE "TripPayoutStatus" ADD VALUE IF NOT EXISTS 'HELD_FOR_REVIEW';

-- AlterTable
ALTER TABLE "drivers" ADD COLUMN     "monthly_salary" DECIMAL(10,2),
ADD COLUMN     "region_id" UUID,
ADD COLUMN     "salary_payout_percent" DECIMAL(5,2) NOT NULL DEFAULT 25.00,
ADD COLUMN     "verification_stage" "DriverVerificationStage" NOT NULL DEFAULT 'SUBMITTED';

-- AlterTable
ALTER TABLE "notifications" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "credit_held_reason" VARCHAR(500),
ADD COLUMN     "is_credit_held" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pickup_region_id" UUID;

-- AlterTable
ALTER TABLE "regions" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "backdated_approved_by_id" UUID,
ADD COLUMN     "is_backdated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "manual_evidence" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pickup_region_id" UUID;

-- CreateTable
CREATE TABLE "company_regions" (
    "company_id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_regions_pkey" PRIMARY KEY ("company_id","region_id")
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" UUID NOT NULL,
    "request_type" "ApprovalRequestType" NOT NULL,
    "target_type" VARCHAR(50) NOT NULL,
    "target_id" VARCHAR(100) NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "reviewed_by_id" UUID,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "payload_json" JSONB NOT NULL,
    "rejection_reason" VARCHAR(1000),
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_leave_requests" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "reason" VARCHAR(1000),
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "rejection_reason" VARCHAR(1000),
    "is_escalated" BOOLEAN NOT NULL DEFAULT false,
    "escalated_at" TIMESTAMPTZ(6),
    "sla_expires_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_payout_charts" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_payout_charts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_payout_chart_bands" (
    "id" UUID NOT NULL,
    "chart_id" UUID NOT NULL,
    "min_distance_km" DECIMAL(10,2) NOT NULL,
    "max_distance_km" DECIMAL(10,2),
    "standard_rate" DECIMAL(10,2) NOT NULL,
    "after_eight_rate" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_payout_chart_bands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_price_charts" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "company_id" UUID,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "client_price_charts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_price_chart_bands" (
    "id" UUID NOT NULL,
    "chart_id" UUID NOT NULL,
    "min_distance_km" DECIMAL(10,2) NOT NULL,
    "max_distance_km" DECIMAL(10,2),
    "rate_per_km" DECIMAL(10,2) NOT NULL,
    "base_fare" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "client_price_chart_bands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_credit_limits" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "credit_limit" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "used_credit" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "reserved_credit" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_credit_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_odometer_verifications" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "start_odometer_reading" DECIMAL(10,2) NOT NULL,
    "start_odometer_photo_key" VARCHAR(512),
    "end_odometer_reading" DECIMAL(10,2),
    "end_odometer_photo_key" VARCHAR(512),
    "odometer_distance_km" DECIMAL(10,2),
    "gps_distance_km" DECIMAL(10,2),
    "discrepancy_percent" DECIMAL(5,2),
    "is_discrepancy_held" BOOLEAN NOT NULL DEFAULT false,
    "driver_explanation" VARCHAR(1000),
    "resolved_by_id" UUID,
    "resolution_note" VARCHAR(1000),
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "trip_odometer_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_payout_snapshots" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_type" "DriverType" NOT NULL,
    "distance_km" DECIMAL(10,2) NOT NULL,
    "base_rate" DECIMAL(10,2) NOT NULL,
    "applicable_percent" DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    "is_after_eight_pm" BOOLEAN NOT NULL DEFAULT false,
    "calculated_amount" DECIMAL(12,2) NOT NULL,
    "outsourced_amount" DECIMAL(12,2),
    "is_held_for_review" BOOLEAN NOT NULL DEFAULT false,
    "hold_reason" VARCHAR(500),
    "released_by_id" UUID,
    "released_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trip_payout_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "b2c_packages" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "fixed_price" DECIMAL(10,2) NOT NULL,
    "included_km" DECIMAL(10,2) NOT NULL,
    "extra_km_rate" DECIMAL(10,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "b2c_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "b2c_trip_details" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "package_id" UUID,
    "customer_name" VARCHAR(150) NOT NULL,
    "customer_phone" VARCHAR(30) NOT NULL,
    "tracking_token" VARCHAR(64) NOT NULL,
    "customer_rating" SMALLINT,
    "customer_feedback" VARCHAR(1000),
    "is_on_time" BOOLEAN,
    "invoiced_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "b2c_trip_details_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "company_regions_region_id_idx" ON "company_regions"("region_id");

-- CreateIndex
CREATE INDEX "approval_requests_status_request_type_idx" ON "approval_requests"("status", "request_type");

-- CreateIndex
CREATE INDEX "approval_requests_target_type_target_id_idx" ON "approval_requests"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "approval_requests_requested_by_id_idx" ON "approval_requests"("requested_by_id");

-- CreateIndex
CREATE INDEX "approval_requests_reviewed_by_id_idx" ON "approval_requests"("reviewed_by_id");

-- CreateIndex
CREATE INDEX "driver_leave_requests_driver_id_date_idx" ON "driver_leave_requests"("driver_id", "date");

-- CreateIndex
CREATE INDEX "driver_leave_requests_status_sla_expires_at_idx" ON "driver_leave_requests"("status", "sla_expires_at");

-- CreateIndex
CREATE INDEX "driver_payout_chart_bands_chart_id_idx" ON "driver_payout_chart_bands"("chart_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_price_charts_company_id_key" ON "client_price_charts"("company_id");

-- CreateIndex
CREATE INDEX "client_price_chart_bands_chart_id_idx" ON "client_price_chart_bands"("chart_id");

-- CreateIndex
CREATE UNIQUE INDEX "company_credit_limits_company_id_key" ON "company_credit_limits"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "trip_odometer_verifications_trip_id_key" ON "trip_odometer_verifications"("trip_id");

-- CreateIndex
CREATE UNIQUE INDEX "trip_payout_snapshots_trip_id_key" ON "trip_payout_snapshots"("trip_id");

-- CreateIndex
CREATE UNIQUE INDEX "b2c_trip_details_trip_id_key" ON "b2c_trip_details"("trip_id");

-- CreateIndex
CREATE UNIQUE INDEX "b2c_trip_details_tracking_token_key" ON "b2c_trip_details"("tracking_token");

-- CreateIndex
CREATE INDEX "b2c_trip_details_tracking_token_idx" ON "b2c_trip_details"("tracking_token");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "drivers_region_id_idx" ON "drivers"("region_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "drivers_driver_type_idx" ON "drivers"("driver_type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "drivers_verification_stage_idx" ON "drivers"("verification_stage");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "orders_pickup_region_id_idx" ON "orders"("pickup_region_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "orders_category_idx" ON "orders"("category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "orders_is_credit_held_idx" ON "orders"("is_credit_held");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trips_pickup_region_id_idx" ON "trips"("pickup_region_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trips_category_idx" ON "trips"("category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trips_is_backdated_idx" ON "trips"("is_backdated");

-- AddForeignKey
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_pickup_region_id_fkey" FOREIGN KEY ("pickup_region_id") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_backdated_approved_by_id_fkey" FOREIGN KEY ("backdated_approved_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_pickup_region_id_fkey" FOREIGN KEY ("pickup_region_id") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_regions" ADD CONSTRAINT "company_regions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_regions" ADD CONSTRAINT "company_regions_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_leave_requests" ADD CONSTRAINT "driver_leave_requests_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_leave_requests" ADD CONSTRAINT "driver_leave_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_chart_bands" ADD CONSTRAINT "driver_payout_chart_bands_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "driver_payout_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_price_charts" ADD CONSTRAINT "client_price_charts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_price_chart_bands" ADD CONSTRAINT "client_price_chart_bands_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "client_price_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_credit_limits" ADD CONSTRAINT "company_credit_limits_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_credit_limits" ADD CONSTRAINT "company_credit_limits_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_odometer_verifications" ADD CONSTRAINT "trip_odometer_verifications_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_odometer_verifications" ADD CONSTRAINT "trip_odometer_verifications_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_payout_snapshots" ADD CONSTRAINT "trip_payout_snapshots_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_payout_snapshots" ADD CONSTRAINT "trip_payout_snapshots_released_by_id_fkey" FOREIGN KEY ("released_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "b2c_trip_details" ADD CONSTRAINT "b2c_trip_details_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "b2c_trip_details" ADD CONSTRAINT "b2c_trip_details_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "b2c_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
