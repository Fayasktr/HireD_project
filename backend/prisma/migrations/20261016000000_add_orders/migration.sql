CREATE TYPE "OrderStatus" AS ENUM ('RECEIVED', 'ACCEPTED', 'REJECTED', 'CANCELLED');
CREATE TYPE "OrderSource" AS ENUM ('B2B_PORTAL', 'PHONE_WHATSAPP');

CREATE TABLE "orders" (
  "id" UUID NOT NULL,
  "code" VARCHAR(30) NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'ACCEPTED',
  "source" "OrderSource" NOT NULL DEFAULT 'B2B_PORTAL',
  "pickup_address" VARCHAR(500) NOT NULL,
  "pickup_latitude" DECIMAL(9,6),
  "pickup_longitude" DECIMAL(9,6),
  "drop_address" VARCHAR(500) NOT NULL,
  "drop_latitude" DECIMAL(9,6),
  "drop_longitude" DECIMAL(9,6),
  "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
  "vehicle_needed" VARCHAR(100),
  "contact_name" VARCHAR(150),
  "contact_phone" VARCHAR(30),
  "notes" VARCHAR(2000),
  "distance_km" DECIMAL(10,2),
  "eta_minutes" INTEGER,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "orders_code_key" ON "orders"("code");
CREATE INDEX "orders_status_scheduled_at_idx" ON "orders"("status", "scheduled_at");

ALTER TABLE "trips" ADD COLUMN "order_id" UUID;
CREATE UNIQUE INDEX "trips_order_id_key" ON "trips"("order_id");
ALTER TABLE "trips"
  ADD CONSTRAINT "trips_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
