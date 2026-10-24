CREATE TYPE "VehicleCategory" AS ENUM ('SEDAN', 'SUV', 'LUXURY', 'HATCHBACK', 'VAN');

CREATE TYPE "VehicleTransmission" AS ENUM ('AUTOMATIC', 'MANUAL');

CREATE TYPE "VehicleFuelType" AS ENUM ('DIESEL', 'PETROL', 'ELECTRIC', 'CNG');

CREATE TABLE "company_vehicles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "make_and_model" VARCHAR(150) NOT NULL,
  "registration_number" VARCHAR(20) NOT NULL,
  "transmission" "VehicleTransmission" NOT NULL,
  "fuel_type" "VehicleFuelType" NOT NULL,
  "vehicle_type" "VehicleCategory" NOT NULL,
  "is_available" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "company_vehicles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "company_vehicles_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "company_vehicles_registration_number_key" ON "company_vehicles"("registration_number");

CREATE INDEX "company_vehicles_company_id_idx" ON "company_vehicles"("company_id");
