UPDATE "trips"
SET "close_selfie_path" = COALESCE(
  "close_selfie_path",
  "verified_close_selfie_path",
  "pending_close_selfie_path"
)
WHERE "close_selfie_path" IS NULL
  AND (
    "verified_close_selfie_path" IS NOT NULL
    OR "pending_close_selfie_path" IS NOT NULL
  );

ALTER TABLE "trips"
  DROP COLUMN "pending_close_selfie_path",
  DROP COLUMN "verified_close_selfie_path";
