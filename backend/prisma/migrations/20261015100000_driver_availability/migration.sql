CREATE TABLE "driver_availability" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "unavailable_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_availability_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "driver_availability_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "driver_availability_driver_id_unavailable_date_key" ON "driver_availability"("driver_id", "unavailable_date");
CREATE INDEX "driver_availability_driver_id_unavailable_date_idx" ON "driver_availability"("driver_id", "unavailable_date");
