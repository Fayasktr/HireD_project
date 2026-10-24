-- Consolidate legacy company vehicle categories into the approved fleet taxonomy.
ALTER TYPE "VehicleCategory" RENAME TO "VehicleCategory_old";

CREATE TYPE "VehicleCategory" AS ENUM ('CAR', 'PICKUP', 'VAN', 'TRAVELLER');

ALTER TABLE "company_vehicles"
  ALTER COLUMN "vehicle_type" TYPE "VehicleCategory"
  USING (
    CASE "vehicle_type"::text
      WHEN 'VAN' THEN 'VAN'
      WHEN 'SEDAN' THEN 'CAR'
      WHEN 'SUV' THEN 'CAR'
      WHEN 'LUXURY' THEN 'CAR'
      WHEN 'HATCHBACK' THEN 'CAR'
    END
  )::"VehicleCategory";

DROP TYPE "VehicleCategory_old";
