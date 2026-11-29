BEGIN;

CREATE TYPE "OutsourcedReviewStage" AS ENUM ('ADMIN_CONFIRMATION', 'LEAD_HEAD_SIGN_OFF');
ALTER TABLE "approval_requests"
  ADD COLUMN "outsourced_review_stage" "OutsourcedReviewStage",
  ADD COLUMN "outsourced_threshold" DECIMAL(10, 2),
  ADD COLUMN "confirmed_by_id" UUID,
  ADD COLUMN "confirmed_at" TIMESTAMPTZ(6);

UPDATE "approval_requests" a
SET "status" = 'REJECTED',
    "target_id" = lower(a."target_id"),
    "rejection_reason" = 'Trip is no longer assigned to an outsourced driver.',
    "reviewed_at" = CURRENT_TIMESTAMP,
    "updated_at" = CURRENT_TIMESTAMP
FROM "trips" t
JOIN "drivers" d ON d."id" = t."driver_id"
WHERE a."request_type" = 'OUTSOURCED_PAYOUT' AND a."status" = 'PENDING'
  AND a."target_type" = 'TRIP' AND t."id"::text = lower(a."target_id")
  AND d."driver_type" <> 'OUTSOURCED';

-- The old implementation used a fixed ₹1,000 limit.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "approval_requests" a
    WHERE a."request_type" = 'OUTSOURCED_PAYOUT' AND a."status" = 'PENDING'
      AND (a."target_type" <> 'TRIP'
        OR NOT EXISTS (
          SELECT 1 FROM "trips" t JOIN "drivers" d ON d."id" = t."driver_id"
          WHERE t."id"::text = lower(a."target_id") AND t."pickup_region_id" IS NOT NULL
            AND d."driver_type" = 'OUTSOURCED'
        )
        OR NOT EXISTS (
          SELECT 1 FROM "admins" m WHERE m."user_id" = a."requested_by_id"
            AND m."role" IN ('ADMIN', 'SUPER_ADMIN', 'OPERATIONS_EXECUTIVE')
        )
        OR NOT COALESCE(a."payload_json"->>'outsourcedAmount' ~ '^[0-9]{1,8}(\.[0-9]{1,2})?$', false))
  ) THEN
    RAISE EXCEPTION 'Resolve invalid pending outsourced share proposals before migration';
  END IF;
END $$;

UPDATE "approval_requests" a
SET "target_id" = lower(a."target_id"),
    "outsourced_threshold" = 1000,
    "outsourced_review_stage" = CASE WHEN m."role" IN ('ADMIN', 'SUPER_ADMIN')
      AND (a."payload_json"->>'outsourcedAmount')::decimal > 1000
      THEN 'LEAD_HEAD_SIGN_OFF'::"OutsourcedReviewStage" ELSE 'ADMIN_CONFIRMATION'::"OutsourcedReviewStage" END
FROM "admins" m
WHERE a."request_type" = 'OUTSOURCED_PAYOUT' AND a."status" = 'PENDING'
  AND m."user_id" = a."requested_by_id";

CREATE UNIQUE INDEX "one_pending_outsourced_share_per_trip"
  ON "approval_requests" ("target_id")
  WHERE "request_type" = 'OUTSOURCED_PAYOUT' AND "status" = 'PENDING';

COMMIT;
