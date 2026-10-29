-- Rename drivers.district → drivers.zone (operating zone / former district).
ALTER TABLE "drivers" RENAME COLUMN "district" TO "zone";

-- Recreate lookup index (previously dropped as drivers_district_idx).
CREATE INDEX "drivers_zone_idx" ON "drivers"("zone");
