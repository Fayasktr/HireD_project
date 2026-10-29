CREATE TYPE "DriverVehicleCapability" AS ENUM ('CAR', 'PICKUP', 'VAN', 'TRAVELLER');
CREATE TYPE "DriverFuelCapability" AS ENUM ('ELECTRIC', 'FUEL');
CREATE TYPE "DriverGearCapability" AS ENUM ('MANUAL', 'AUTOMATIC');

ALTER TABLE "drivers"
ADD COLUMN "vehicle_types" "DriverVehicleCapability"[] NOT NULL DEFAULT ARRAY[]::"DriverVehicleCapability"[],
ADD COLUMN "fuel_types" "DriverFuelCapability"[] NOT NULL DEFAULT ARRAY[]::"DriverFuelCapability"[],
ADD COLUMN "gear_types" "DriverGearCapability"[] NOT NULL DEFAULT ARRAY[]::"DriverGearCapability"[];
