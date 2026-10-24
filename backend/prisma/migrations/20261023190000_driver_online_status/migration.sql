-- Real-time duty / presence flag for the Trips home Online/Offline toggle.
-- Independent of calendar availability (`driver_availability`).

ALTER TABLE "drivers" ADD COLUMN "is_online" BOOLEAN NOT NULL DEFAULT false;
