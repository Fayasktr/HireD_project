-- Narrow DriverVehicleCapability to CAR, PICKUP, VAN, TRAVELLER.
-- No-op when LORRY/BUS were never present (fresh installs after the create migration).

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'DriverVehicleCapability'
      AND e.enumlabel IN ('LORRY', 'BUS')
  ) THEN
    UPDATE "drivers"
    SET "vehicle_types" = array_remove(
      array_remove("vehicle_types", 'LORRY'::"DriverVehicleCapability"),
      'BUS'::"DriverVehicleCapability"
    );

    ALTER TABLE "drivers" ALTER COLUMN "vehicle_types" DROP DEFAULT;

    CREATE TYPE "DriverVehicleCapability_new" AS ENUM ('CAR', 'PICKUP', 'VAN', 'TRAVELLER');

    ALTER TABLE "drivers"
      ALTER COLUMN "vehicle_types" TYPE "DriverVehicleCapability_new"[]
      USING ("vehicle_types"::text[]::"DriverVehicleCapability_new"[]);

    DROP TYPE "DriverVehicleCapability";
    ALTER TYPE "DriverVehicleCapability_new" RENAME TO "DriverVehicleCapability";

    ALTER TABLE "drivers"
      ALTER COLUMN "vehicle_types" SET DEFAULT ARRAY[]::"DriverVehicleCapability"[];
  END IF;
END $$;
