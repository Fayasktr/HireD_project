-- CreateEnum
CREATE TYPE "AvailabilityResponseStatus" AS ENUM ('NOT_MARKED', 'YES', 'NO');

-- CreateEnum (idempotent in case earlier phase_2_core_models migration created it)
DO $$
BEGIN
    CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable (idempotent in case earlier phase_2_core_models migration added region_id)
ALTER TABLE "drivers" ADD COLUMN IF NOT EXISTS "region_id" UUID;

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "driver_id" UUID NOT NULL,
    "for_date" DATE NOT NULL,
    "response_status" "AvailabilityResponseStatus" NOT NULL DEFAULT 'NOT_MARKED',
    "request_status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" VARCHAR(1000),
    "reviewed_by_admin_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_reason" VARCHAR(1000),
    "prompt_sent_at" TIMESTAMPTZ(6),
    "escalated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- Backfill future unavailable dates from legacy driver_availability as approved leave
INSERT INTO "leave_requests" (
    "id",
    "driver_id",
    "for_date",
    "response_status",
    "request_status",
    "prompt_sent_at",
    "created_at",
    "updated_at"
)
SELECT
    "id",
    "driver_id",
    "unavailable_date",
    'NO'::"AvailabilityResponseStatus",
    'APPROVED'::"LeaveRequestStatus",
    CURRENT_TIMESTAMP,
    "created_at",
    CURRENT_TIMESTAMP
FROM "driver_availability"
WHERE "unavailable_date" >= CURRENT_DATE
ON CONFLICT DO NOTHING;

-- DropTable
DROP TABLE IF EXISTS "driver_availability";
DROP TABLE IF EXISTS "driver_leave_requests";

-- CreateIndex
CREATE INDEX IF NOT EXISTS "drivers_region_id_idx" ON "drivers"("region_id");

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_driver_id_for_date_key" ON "leave_requests"("driver_id", "for_date");

-- CreateIndex
CREATE INDEX "leave_requests_for_date_response_status_request_status_idx" ON "leave_requests"("for_date", "response_status", "request_status");

-- CreateIndex
CREATE INDEX "leave_requests_response_status_request_status_escalated_at__idx" ON "leave_requests"("response_status", "request_status", "escalated_at", "created_at");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "drivers" ADD CONSTRAINT "drivers_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_reviewed_by_admin_id_fkey" FOREIGN KEY ("reviewed_by_admin_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
