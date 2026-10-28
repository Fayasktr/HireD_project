CREATE TABLE "admin_zones" (
  "id" UUID NOT NULL,
  "admin_id" UUID NOT NULL,
  "name" VARCHAR(150),
  "address" TEXT,
  "phone" VARCHAR(30),
  "status" "AdminZoneStatus",
  CONSTRAINT "admin_zones_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_zones_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("user_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "admin_zones_admin_id_idx" ON "admin_zones"("admin_id");
INSERT INTO "admin_zones" ("id", "admin_id", "address", "phone", "status")
SELECT gen_random_uuid(), "user_id", "zone_address", "zone_phone", "zone_status" FROM "admins"
WHERE "zone_address" IS NOT NULL OR "zone_phone" IS NOT NULL OR "zone_status" IS NOT NULL;
ALTER TABLE "admins" DROP COLUMN "zone_address", DROP COLUMN "zone_phone", DROP COLUMN "zone_status";
