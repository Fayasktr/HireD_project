CREATE TYPE "TripExpenseType" AS ENUM ('FUEL', 'TOLL', 'PARKING', 'FOOD', 'ACCOMMODATION');

CREATE TABLE "trip_expenses" (
  "id" UUID NOT NULL,
  "trip_id" UUID NOT NULL,
  "driver_id" UUID NOT NULL,
  "type" "TripExpenseType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "description" VARCHAR(1000),
  "receipt_path" VARCHAR(512),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "trip_expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "trip_expenses_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "trip_expenses_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "trip_expenses_amount_check" CHECK ("amount" > 0)
);

CREATE TABLE "trip_expense_receipt_uploads" (
  "id" UUID NOT NULL,
  "trip_id" UUID NOT NULL,
  "driver_id" UUID NOT NULL,
  "object_key" VARCHAR(512) NOT NULL,
  "content_type" VARCHAR(100) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consumed_at" TIMESTAMPTZ(6),
  CONSTRAINT "trip_expense_receipt_uploads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "trip_expense_receipt_uploads_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "trip_expense_receipt_uploads_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "trip_expense_receipt_uploads_object_key_key" ON "trip_expense_receipt_uploads"("object_key");
CREATE INDEX "trip_expenses_trip_id_created_at_idx" ON "trip_expenses"("trip_id", "created_at");
CREATE INDEX "trip_expenses_driver_id_created_at_idx" ON "trip_expenses"("driver_id", "created_at");
CREATE INDEX "trip_expense_receipt_uploads_trip_id_driver_id_consumed_at_idx" ON "trip_expense_receipt_uploads"("trip_id", "driver_id", "consumed_at");
