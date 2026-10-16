ALTER TABLE "trips" DROP CONSTRAINT "trips_drop_otp_format_check";
ALTER TABLE "trips" ALTER COLUMN "drop_otp" TYPE VARCHAR(6);
UPDATE "trips" SET "drop_otp" = LPAD("drop_otp", 6, '0') WHERE "drop_otp" IS NOT NULL;
ALTER TABLE "trips"
  ADD CONSTRAINT "trips_drop_otp_format_check"
  CHECK ("drop_otp" IS NULL OR "drop_otp" ~ '^[0-9]{6}$');
