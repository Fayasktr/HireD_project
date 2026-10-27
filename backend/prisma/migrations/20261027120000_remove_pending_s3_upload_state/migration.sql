ALTER TABLE "drivers"
  DROP COLUMN IF EXISTS "pending_profile_image_object_key";

ALTER TABLE "trips"
  DROP COLUMN IF EXISTS "pending_start_selfie_path";

ALTER TABLE "driver_documents"
  ALTER COLUMN "status" SET DEFAULT 'UPLOADED';
