ALTER TABLE "drivers"
  ADD COLUMN "profile_image_object_key" VARCHAR(512),
  ADD COLUMN "profile_image_url" VARCHAR(2048),
  ADD COLUMN "pending_profile_image_object_key" VARCHAR(512);
