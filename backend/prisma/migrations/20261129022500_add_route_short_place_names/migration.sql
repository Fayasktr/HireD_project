-- AlterTable
ALTER TABLE "order_routes"
  ADD COLUMN "pickup_short_name" VARCHAR(150),
  ADD COLUMN "drop_short_name" VARCHAR(150);

-- AlterTable
ALTER TABLE "trip_routes"
  ADD COLUMN "pickup_short_name" VARCHAR(150),
  ADD COLUMN "drop_short_name" VARCHAR(150);
