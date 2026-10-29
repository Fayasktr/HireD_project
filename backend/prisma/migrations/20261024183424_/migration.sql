/*
  Warnings:

  - A unique constraint covering the columns `[utr_number]` on the table `statements` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `updated_at` to the `trip_expenses` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TripExpenseStatus" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'COMPLETED';

-- AlterEnum
ALTER TYPE "StatementStatus" ADD VALUE 'PAID';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TripOutcome" ADD VALUE 'INTERRUPTED';
ALTER TYPE "TripOutcome" ADD VALUE 'FAILED';

-- AlterEnum
ALTER TYPE "TripPayoutStatus" ADD VALUE 'SETTLED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TripStatus" ADD VALUE 'INTERRUPTED';
ALTER TYPE "TripStatus" ADD VALUE 'FAILED';

-- AlterTable
ALTER TABLE "company_vehicles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "amount" DECIMAL(12,2),
ADD COLUMN     "cancellation_fee" DECIMAL(12,2),
ADD COLUMN     "cancellation_reason" VARCHAR(500),
ADD COLUMN     "cancelled_at" TIMESTAMPTZ(6),
ADD COLUMN     "cancelled_by" VARCHAR(50),
ADD COLUMN     "delivery_otp" VARCHAR(6),
ADD COLUMN     "fare_adjustment_note" VARCHAR(1000),
ADD COLUMN     "fare_confirmed_at" TIMESTAMPTZ(6),
ADD COLUMN     "fare_confirmed_by" UUID,
ADD COLUMN     "frozen_company_share" DECIMAL(12,2),
ADD COLUMN     "frozen_driver_share" DECIMAL(12,2),
ADD COLUMN     "is_payroll_frozen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "payroll_frozen_at" TIMESTAMPTZ(6),
ADD COLUMN     "payroll_frozen_by" UUID,
ADD COLUMN     "rejection_noted_at" TIMESTAMPTZ(6),
ADD COLUMN     "rejection_reason" VARCHAR(1000),
ADD COLUMN     "split_payout_allocated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "statements" ADD COLUMN     "amount_paid" DECIMAL(12,2),
ADD COLUMN     "bank_name" VARCHAR(100),
ADD COLUMN     "payment_date" TIMESTAMPTZ(6),
ADD COLUMN     "settled_at" TIMESTAMPTZ(6),
ADD COLUMN     "settled_by_admin_id" UUID,
ADD COLUMN     "utr_number" VARCHAR(50);

-- AlterTable
ALTER TABLE "trip_expenses" ADD COLUMN     "approved_amount" DECIMAL(12,2),
ADD COLUMN     "audit_notes" VARCHAR(2000),
ADD COLUMN     "rejection_reason" VARCHAR(1000),
ADD COLUMN     "reviewed_at" TIMESTAMPTZ(6),
ADD COLUMN     "reviewed_by" UUID,
ADD COLUMN     "status" "TripExpenseStatus" NOT NULL DEFAULT 'SUBMITTED',
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "cargo_status" VARCHAR(50),
ADD COLUMN     "disposition_code" VARCHAR(50),
ADD COLUMN     "interrupted_at" TIMESTAMPTZ(6),
ADD COLUMN     "interruption_reason" VARCHAR(500),
ADD COLUMN     "parent_trip_id" UUID,
ADD COLUMN     "payout_batch_id" UUID,
ADD COLUMN     "requires_rescue_driver" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "settled_payout_at" TIMESTAMPTZ(6),
ADD COLUMN     "stranded_latitude" DECIMAL(9,6),
ADD COLUMN     "stranded_longitude" DECIMAL(9,6);

-- CreateTable
CREATE TABLE "driver_payout_batches" (
    "id" UUID NOT NULL,
    "batch_number" VARCHAR(50) NOT NULL,
    "settled_by_admin_id" UUID NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL,
    "drivers_count" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "notes" VARCHAR(1000),
    "settled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_payout_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_payout_batch_items" (
    "id" UUID NOT NULL,
    "payout_batch_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_payout_batch_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batches_batch_number_key" ON "driver_payout_batches"("batch_number");

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batches_idempotency_key_key" ON "driver_payout_batches"("idempotency_key");

-- CreateIndex
CREATE INDEX "driver_payout_batches_idempotency_key_idx" ON "driver_payout_batches"("idempotency_key");

-- CreateIndex
CREATE INDEX "driver_payout_batches_settled_at_idx" ON "driver_payout_batches"("settled_at");

-- CreateIndex
CREATE INDEX "driver_payout_batches_settled_by_admin_id_idx" ON "driver_payout_batches"("settled_by_admin_id");

-- CreateIndex
CREATE INDEX "driver_payout_batch_items_payout_batch_id_idx" ON "driver_payout_batch_items"("payout_batch_id");

-- CreateIndex
CREATE INDEX "driver_payout_batch_items_driver_id_idx" ON "driver_payout_batch_items"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batch_items_payout_batch_id_driver_id_key" ON "driver_payout_batch_items"("payout_batch_id", "driver_id");

-- CreateIndex
CREATE INDEX "orders_delivery_otp_idx" ON "orders"("delivery_otp");

-- CreateIndex
CREATE INDEX "orders_is_payroll_frozen_idx" ON "orders"("is_payroll_frozen");

-- CreateIndex
CREATE INDEX "orders_company_id_is_payroll_frozen_idx" ON "orders"("company_id", "is_payroll_frozen");

-- CreateIndex
CREATE UNIQUE INDEX "statements_utr_number_key" ON "statements"("utr_number");

-- CreateIndex
CREATE INDEX "statements_utr_number_idx" ON "statements"("utr_number");

-- CreateIndex
CREATE INDEX "trip_expenses_status_idx" ON "trip_expenses"("status");

-- CreateIndex
CREATE INDEX "trip_expenses_status_created_at_idx" ON "trip_expenses"("status", "created_at");

-- CreateIndex
CREATE INDEX "trips_parent_trip_id_idx" ON "trips"("parent_trip_id");

-- CreateIndex
CREATE INDEX "trips_payout_batch_id_idx" ON "trips"("payout_batch_id");

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_parent_trip_id_fkey" FOREIGN KEY ("parent_trip_id") REFERENCES "trips"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "driver_payout_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expenses" ADD CONSTRAINT "trip_expenses_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_settled_by_admin_id_fkey" FOREIGN KEY ("settled_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batches" ADD CONSTRAINT "driver_payout_batches_settled_by_admin_id_fkey" FOREIGN KEY ("settled_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batch_items" ADD CONSTRAINT "driver_payout_batch_items_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "driver_payout_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batch_items" ADD CONSTRAINT "driver_payout_batch_items_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
