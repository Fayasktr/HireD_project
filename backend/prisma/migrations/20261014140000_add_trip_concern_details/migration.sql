ALTER TABLE "trips"
  ADD COLUMN "concern_reason" VARCHAR(50),
  ADD COLUMN "concern_description" VARCHAR(2000),
  ADD COLUMN "concern_raised_at" TIMESTAMPTZ(6);
