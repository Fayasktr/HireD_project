-- CreateEnum
CREATE TYPE "StatementStatus" AS ENUM ('DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'PUBLISHED');

-- DropIndex
DROP INDEX "company_vehicles_company_id_deleted_at_idx";

-- AlterTable
ALTER TABLE "company_vehicles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "company_share_amount" DECIMAL(12,2),
ADD COLUMN     "company_split_percent" DECIMAL(5,2),
ADD COLUMN     "driver_split_percent" DECIMAL(5,2),
ADD COLUMN     "trip_amount" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "statements" (
    "id" UUID NOT NULL,
    "statement_number" VARCHAR(50) NOT NULL,
    "company_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "status" "StatementStatus" NOT NULL DEFAULT 'DRAFT',
    "total_trip_amount" DECIMAL(12,2) NOT NULL,
    "total_driver_share" DECIMAL(12,2) NOT NULL,
    "total_company_share" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL DEFAULT 0,
    "creator_admin_id" UUID NOT NULL,
    "first_verified_at" TIMESTAMPTZ(6),
    "verifier_admin_id" UUID,
    "second_verified_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "notes" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statement_line_items" (
    "id" UUID NOT NULL,
    "statement_id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "trip_code" VARCHAR(30) NOT NULL,
    "driver_id" UUID NOT NULL,
    "driver_name" VARCHAR(150) NOT NULL,
    "driver_code" VARCHAR(30) NOT NULL,
    "trip_amount" DECIMAL(12,2) NOT NULL,
    "driver_split_percent" DECIMAL(5,2) NOT NULL,
    "company_split_percent" DECIMAL(5,2) NOT NULL,
    "driver_share" DECIMAL(12,2) NOT NULL,
    "company_share" DECIMAL(12,2) NOT NULL,
    "completed_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statement_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "statements_statement_number_key" ON "statements"("statement_number");

-- CreateIndex
CREATE INDEX "statements_company_id_status_idx" ON "statements"("company_id", "status");

-- CreateIndex
CREATE INDEX "statements_month_idx" ON "statements"("month");

-- CreateIndex
CREATE UNIQUE INDEX "statements_company_id_month_key" ON "statements"("company_id", "month");

-- CreateIndex
CREATE INDEX "statement_line_items_statement_id_idx" ON "statement_line_items"("statement_id");

-- CreateIndex
CREATE INDEX "statement_line_items_trip_id_idx" ON "statement_line_items"("trip_id");

-- CreateIndex
CREATE INDEX "statement_line_items_driver_id_idx" ON "statement_line_items"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "statement_line_items_statement_id_trip_id_key" ON "statement_line_items"("statement_id", "trip_id");

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_creator_admin_id_fkey" FOREIGN KEY ("creator_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_verifier_admin_id_fkey" FOREIGN KEY ("verifier_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "orders_company_vehicle_schedule_status_idx" RENAME TO "orders_company_id_vehicle_id_scheduled_at_status_idx";
