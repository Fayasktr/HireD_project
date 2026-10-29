CREATE TYPE "AdminZoneStatus" AS ENUM ('ACTIVE', 'INACTIVE');
ALTER TABLE "admins" ADD COLUMN "contact_email" VARCHAR(255), ADD COLUMN "contact_phone" VARCHAR(30), ADD COLUMN "zone_address" TEXT, ADD COLUMN "zone_phone" VARCHAR(30), ADD COLUMN "zone_status" "AdminZoneStatus";
