-- Drop legacy trip_type column from orders (replaced by category / b2c_type)
ALTER TABLE "orders" DROP COLUMN IF EXISTS "trip_type";
