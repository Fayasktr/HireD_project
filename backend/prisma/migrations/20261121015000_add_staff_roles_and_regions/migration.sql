-- Extend AdminRole enum with Phase 2 staff roles
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'OPERATIONS_EXECUTIVE';
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'HR';
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'ACCOUNTS';
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'LEAD_HEAD';

-- Add configurable price visibility flag for Operations Executive
ALTER TABLE "admins" ADD COLUMN IF NOT EXISTS "can_view_prices" BOOLEAN NOT NULL DEFAULT false;

-- Join table for staff-to-region assignments
CREATE TABLE IF NOT EXISTS "admin_regions" (
    "admin_id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_regions_pkey" PRIMARY KEY ("admin_id", "region_id")
);

CREATE INDEX IF NOT EXISTS "admin_regions_region_id_idx" ON "admin_regions"("region_id");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'admin_regions_admin_id_fkey'
    ) THEN
        ALTER TABLE "admin_regions"
            ADD CONSTRAINT "admin_regions_admin_id_fkey"
            FOREIGN KEY ("admin_id") REFERENCES "admins"("user_id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'admin_regions_region_id_fkey'
    ) THEN
        ALTER TABLE "admin_regions"
            ADD CONSTRAINT "admin_regions_region_id_fkey"
            FOREIGN KEY ("region_id") REFERENCES "regions"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
