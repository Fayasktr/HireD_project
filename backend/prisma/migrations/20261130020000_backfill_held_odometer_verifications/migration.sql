BEGIN;

ALTER TABLE "trip_odometer_verifications" ALTER COLUMN "discrepancy_percent" TYPE DECIMAL(6, 2);

INSERT INTO "trip_odometer_verifications" (
    "id", "trip_id", "start_odometer_reading", "start_odometer_photo_key",
    "end_odometer_reading", "end_odometer_photo_key", "odometer_distance_km",
    "gps_distance_km", "discrepancy_percent", "driver_explanation",
    "is_discrepancy_held", "updated_at"
)
SELECT
    gen_random_uuid(), t."id", e."start_odometer_reading", e."start_odometer_photo_path",
    e."end_odometer_reading", e."end_odometer_photo_path", e."odometer_distance_km",
    e."gps_distance_km", e."discrepancy_percent", e."driver_explanation", TRUE, CURRENT_TIMESTAMP
FROM "trips" t
JOIN "trip_executions" e ON e."trip_id" = t."id"
JOIN "trip_closures" c ON c."trip_id" = t."id"
JOIN "trip_commercials" p ON p."trip_id" = t."id"
WHERE t."status" = 'CLOSED'
  AND c."outcome" = 'COMPLETED'
  AND c."closed_by" = 'DRIVER'
  AND p."payout_status" = 'DECIDED_BY_ADMIN'
  AND p."payout_hold_status" = 'PENDING_REVIEW'
  AND p."payout_credited_at" IS NULL
  AND p."payout_batch_id" IS NULL
  AND e."start_odometer_reading" IS NOT NULL
  AND e."end_odometer_reading" IS NOT NULL
  AND e."odometer_distance_km" IS NOT NULL
ON CONFLICT ("trip_id") DO NOTHING;

COMMIT;
