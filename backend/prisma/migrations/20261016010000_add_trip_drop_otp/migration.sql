ALTER TABLE "trips" ADD COLUMN "drop_otp" VARCHAR(4);
ALTER TABLE "trips"
  ADD CONSTRAINT "trips_drop_otp_format_check"
  CHECK ("drop_otp" IS NULL OR "drop_otp" ~ '^[0-9]{4}$');
