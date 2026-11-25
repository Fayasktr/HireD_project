-- CreateTable
CREATE TABLE "driver_regions" (
    "driver_id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_regions_pkey" PRIMARY KEY ("driver_id","region_id")
);

-- CreateIndex
CREATE INDEX "driver_regions_region_id_idx" ON "driver_regions"("region_id");

-- AddForeignKey
ALTER TABLE "driver_regions" ADD CONSTRAINT "driver_regions_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_regions" ADD CONSTRAINT "driver_regions_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing primary driver regions
INSERT INTO "driver_regions" ("driver_id", "region_id")
SELECT "id", "region_id" FROM "drivers" WHERE "region_id" IS NOT NULL
ON CONFLICT DO NOTHING;
