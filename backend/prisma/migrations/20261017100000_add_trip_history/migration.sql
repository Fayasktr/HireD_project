ALTER TYPE "TripStatus" ADD VALUE IF NOT EXISTS 'RELEASED';
ALTER TYPE "TripStatus" ADD VALUE IF NOT EXISTS 'MISSED';
ALTER TYPE "TripStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "TripExpenseType" ADD VALUE IF NOT EXISTS 'OTHER';
ALTER TYPE "ConcernStatus" ADD VALUE IF NOT EXISTS 'CLOSED_BY_ADMIN';

CREATE TYPE "TripOutcome" AS ENUM ('COMPLETED', 'CLOSED_BY_ADMIN', 'RELEASED', 'MISSED', 'CANCELLED');
CREATE TYPE "TripClosedBy" AS ENUM ('DRIVER', 'ADMIN', 'NONE');
CREATE TYPE "TripPayoutStatus" AS ENUM ('CREDITED', 'NONE', 'DECIDED_BY_ADMIN');

ALTER TABLE "trips"
  ADD COLUMN "ended_at" TIMESTAMPTZ(6),
  ADD COLUMN "outcome" "TripOutcome",
  ADD COLUMN "closed_by" "TripClosedBy",
  ADD COLUMN "payout_status" "TripPayoutStatus",
  ADD COLUMN "payout_credited_at" TIMESTAMPTZ(6),
  ADD COLUMN "closure_note" VARCHAR(2000),
  ADD COLUMN "closure_noted_at" TIMESTAMPTZ(6);

UPDATE "trips"
SET
  "ended_at" = "completed_at",
  "outcome" = 'COMPLETED',
  "closed_by" = 'DRIVER',
  "payout_status" = CASE WHEN "wallet_credit_amount" > 0 THEN 'CREDITED'::"TripPayoutStatus" ELSE 'NONE'::"TripPayoutStatus" END,
  "payout_credited_at" = CASE WHEN "wallet_credit_amount" > 0 THEN "completed_at" ELSE NULL END
WHERE "status" = 'CLOSED' AND "completed_at" IS NOT NULL;

CREATE INDEX "trips_driver_id_ended_at_id_idx" ON "trips"("driver_id", "ended_at", "id");
