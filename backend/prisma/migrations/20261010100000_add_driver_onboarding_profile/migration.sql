ALTER TABLE "drivers"
  ADD COLUMN "district" VARCHAR(100),
  ADD COLUMN "pincode" VARCHAR(6),
  ADD COLUMN "locality" VARCHAR(150),
  ADD COLUMN "vehicle_type" VARCHAR(30),
  ADD COLUMN "vehicle_number" VARCHAR(20),
  ADD COLUMN "vehicle_model" VARCHAR(150);

CREATE INDEX "drivers_district_idx" ON "drivers"("district");
CREATE UNIQUE INDEX "drivers_vehicle_number_key" ON "drivers"("vehicle_number")
  WHERE "vehicle_number" IS NOT NULL;
