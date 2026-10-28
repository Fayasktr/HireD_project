-- =============================================================================
-- Normalize identity (shared users + role profiles) and drop trip-recovery /
-- order payroll-freeze columns (business owns vehicle; rescue flow removed).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1) Shared users table
-- ---------------------------------------------------------------------------
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(150),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30),
    "password_hash" VARCHAR(255) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
CREATE INDEX "users_email_idx" ON "users"("email");
CREATE INDEX "users_status_idx" ON "users"("status");

-- ---------------------------------------------------------------------------
-- 2) Move existing admin accounts into users (preserve IDs for FK continuity)
-- ---------------------------------------------------------------------------
INSERT INTO "users" ("id", "full_name", "email", "phone", "password_hash", "status", "created_at", "updated_at")
SELECT
    a."id",
    a."full_name",
    a."email",
    a."phone",
    a."password_hash",
    a."status",
    a."created_at",
    a."updated_at"
FROM "admins" a;

CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN');

CREATE TABLE "admins_new" (
    "user_id" UUID NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "admins_new_pkey" PRIMARY KEY ("user_id")
);

INSERT INTO "admins_new" ("user_id", "role", "created_at", "updated_at")
SELECT
    a."id",
    CASE
        WHEN a."role"::text = 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"AdminRole"
        ELSE 'ADMIN'::"AdminRole"
    END,
    a."created_at",
    a."updated_at"
FROM "admins" a;

-- Drop FKs that currently point at legacy admins(id)
ALTER TABLE "refresh_tokens" DROP CONSTRAINT IF EXISTS "refresh_tokens_user_id_fkey";
ALTER TABLE "admin_status_audits" DROP CONSTRAINT IF EXISTS "admin_status_audits_admin_id_fkey";
ALTER TABLE "admin_status_audits" DROP CONSTRAINT IF EXISTS "admin_status_audits_changed_by_admin_id_fkey";
ALTER TABLE "statements" DROP CONSTRAINT IF EXISTS "statements_creator_admin_id_fkey";
ALTER TABLE "statements" DROP CONSTRAINT IF EXISTS "statements_verifier_admin_id_fkey";
ALTER TABLE "statements" DROP CONSTRAINT IF EXISTS "statements_settled_by_admin_id_fkey";
ALTER TABLE "trip_expenses" DROP CONSTRAINT IF EXISTS "trip_expenses_reviewed_by_fkey";
ALTER TABLE "driver_payout_batches" DROP CONSTRAINT IF EXISTS "driver_payout_batches_settled_by_admin_id_fkey";

DROP TABLE "admins";
ALTER TABLE "admins_new" RENAME TO "admins";
ALTER TABLE "admins" RENAME CONSTRAINT "admins_new_pkey" TO "admins_pkey";

ALTER TABLE "admins"
    ADD CONSTRAINT "admins_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "admins_role_idx" ON "admins"("role");

-- Retarget auth / admin FKs
ALTER TABLE "refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "admin_status_audits"
    ADD CONSTRAINT "admin_status_audits_admin_id_fkey"
    FOREIGN KEY ("admin_id") REFERENCES "admins"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "admin_status_audits"
    ADD CONSTRAINT "admin_status_audits_changed_by_admin_id_fkey"
    FOREIGN KEY ("changed_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "statements"
    ADD CONSTRAINT "statements_creator_admin_id_fkey"
    FOREIGN KEY ("creator_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "statements"
    ADD CONSTRAINT "statements_verifier_admin_id_fkey"
    FOREIGN KEY ("verifier_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "statements"
    ADD CONSTRAINT "statements_settled_by_admin_id_fkey"
    FOREIGN KEY ("settled_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "trip_expenses"
    ADD CONSTRAINT "trip_expenses_reviewed_by_fkey"
    FOREIGN KEY ("reviewed_by") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "driver_payout_batches"
    ADD CONSTRAINT "driver_payout_batches_settled_by_admin_id_fkey"
    FOREIGN KEY ("settled_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

DROP TYPE IF EXISTS "Role";

-- ---------------------------------------------------------------------------
-- 3) Drivers → link to users; drop credential columns; add last_seen;
--    move bank columns into driver_bank_accounts
-- ---------------------------------------------------------------------------
ALTER TABLE "drivers" ADD COLUMN "user_id" UUID;
ALTER TABLE "drivers" ADD COLUMN "last_seen_at" TIMESTAMPTZ(6);

DO $$
DECLARE
    r RECORD;
    new_user_id UUID;
    user_email TEXT;
    user_phone TEXT;
BEGIN
    FOR r IN SELECT * FROM "drivers" LOOP
        new_user_id := gen_random_uuid();
        user_email := COALESCE(NULLIF(BTRIM(r.email), ''), 'driver-' || r.id::text || '@drivers.hired.local');
        IF EXISTS (SELECT 1 FROM "users" u WHERE u.email = user_email) THEN
            user_email := 'driver-' || r.id::text || '@drivers.hired.local';
        END IF;

        user_phone := NULLIF(BTRIM(r.phone), '');
        IF user_phone IS NOT NULL AND EXISTS (SELECT 1 FROM "users" u WHERE u.phone = user_phone) THEN
            user_phone := NULL;
        END IF;

        INSERT INTO "users" ("id", "full_name", "email", "phone", "password_hash", "status", "created_at", "updated_at")
        VALUES (
            new_user_id,
            r.full_name,
            user_email,
            user_phone,
            r.password_hash,
            'ACTIVE'::"UserStatus",
            r.created_at,
            r.updated_at
        );

        UPDATE "drivers" SET "user_id" = new_user_id WHERE "id" = r.id;
    END LOOP;
END $$;

ALTER TABLE "drivers" ALTER COLUMN "user_id" SET NOT NULL;
CREATE UNIQUE INDEX "drivers_user_id_key" ON "drivers"("user_id");
ALTER TABLE "drivers"
    ADD CONSTRAINT "drivers_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Extract bank details before dropping credential/bank columns from drivers
CREATE TABLE "driver_bank_accounts" (
    "driver_id" UUID NOT NULL,
    "account_holder_name" VARCHAR(150),
    "account_number" VARCHAR(34),
    "ifsc_code" VARCHAR(11),
    "bank_name" VARCHAR(100),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "driver_bank_accounts_pkey" PRIMARY KEY ("driver_id")
);

INSERT INTO "driver_bank_accounts" (
    "driver_id",
    "account_holder_name",
    "account_number",
    "ifsc_code",
    "bank_name",
    "updated_at"
)
SELECT
    d."id",
    d."bank_account_holder_name",
    d."bank_account_number",
    d."bank_ifsc_code",
    NULL,
    d."updated_at"
FROM "drivers" d
WHERE d."bank_account_holder_name" IS NOT NULL
   OR d."bank_account_number" IS NOT NULL
   OR d."bank_ifsc_code" IS NOT NULL;

ALTER TABLE "driver_bank_accounts"
    ADD CONSTRAINT "driver_bank_accounts_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX IF EXISTS "drivers_email_key";
DROP INDEX IF EXISTS "drivers_phone_key";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "full_name";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "email";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "phone";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "password_hash";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "bank_account_holder_name";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "bank_account_number";
ALTER TABLE "drivers" DROP COLUMN IF EXISTS "bank_ifsc_code";

CREATE INDEX "drivers_status_idx" ON "drivers"("status");
CREATE INDEX "drivers_is_online_idx" ON "drivers"("is_online");

-- ---------------------------------------------------------------------------
-- 4) Companies → link to users; drop contact email/phone/password
-- ---------------------------------------------------------------------------
ALTER TABLE "companies" ADD COLUMN "user_id" UUID;

DO $$
DECLARE
    r RECORD;
    new_user_id UUID;
    user_email TEXT;
    user_phone TEXT;
BEGIN
    FOR r IN SELECT * FROM "companies" LOOP
        new_user_id := gen_random_uuid();
        user_email := COALESCE(NULLIF(BTRIM(r.contact_email), ''), 'company-' || r.id::text || '@companies.hired.local');
        IF EXISTS (SELECT 1 FROM "users" u WHERE u.email = user_email) THEN
            user_email := 'company-' || r.id::text || '@companies.hired.local';
        END IF;

        user_phone := NULLIF(BTRIM(r.contact_phone), '');
        IF user_phone IS NOT NULL AND EXISTS (SELECT 1 FROM "users" u WHERE u.phone = user_phone) THEN
            user_phone := NULL;
        END IF;

        INSERT INTO "users" ("id", "full_name", "email", "phone", "password_hash", "status", "created_at", "updated_at")
        VALUES (
            new_user_id,
            r.contact_person,
            user_email,
            user_phone,
            r.password_hash,
            CASE WHEN r.is_active THEN 'ACTIVE'::"UserStatus" ELSE 'PENDING_VERIFICATION'::"UserStatus" END,
            r.created_at,
            r.updated_at
        );

        UPDATE "companies" SET "user_id" = new_user_id WHERE "id" = r.id;
    END LOOP;
END $$;

ALTER TABLE "companies" ALTER COLUMN "user_id" SET NOT NULL;
CREATE UNIQUE INDEX "companies_user_id_key" ON "companies"("user_id");
ALTER TABLE "companies"
    ADD CONSTRAINT "companies_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX IF EXISTS "companies_contact_email_key";
DROP INDEX IF EXISTS "companies_contact_phone_key";
ALTER TABLE "companies" DROP COLUMN IF EXISTS "contact_email";
ALTER TABLE "companies" DROP COLUMN IF EXISTS "contact_phone";
ALTER TABLE "companies" DROP COLUMN IF EXISTS "password_hash";

-- ---------------------------------------------------------------------------
-- 5) Driver reviews (completed-trip ratings)
-- ---------------------------------------------------------------------------
CREATE TABLE "driver_reviews" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "comment" VARCHAR(2000),
    "reviewed_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "driver_reviews_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "driver_reviews_trip_id_key" ON "driver_reviews"("trip_id");
CREATE INDEX "driver_reviews_driver_id_created_at_idx" ON "driver_reviews"("driver_id", "created_at");
CREATE INDEX "driver_reviews_reviewed_by_user_id_idx" ON "driver_reviews"("reviewed_by_user_id");

ALTER TABLE "driver_reviews"
    ADD CONSTRAINT "driver_reviews_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "driver_reviews"
    ADD CONSTRAINT "driver_reviews_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "driver_reviews"
    ADD CONSTRAINT "driver_reviews_reviewed_by_user_id_fkey"
    FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- 6) Drop trip recovery / rescue columns
-- ---------------------------------------------------------------------------
ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_parent_trip_id_fkey";
DROP INDEX IF EXISTS "trips_parent_trip_id_idx";

ALTER TABLE "trips" DROP COLUMN IF EXISTS "parent_trip_id";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "stranded_latitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "stranded_longitude";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "requires_rescue_driver";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "interruption_reason";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "interrupted_at";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "disposition_code";
ALTER TABLE "trips" DROP COLUMN IF EXISTS "cargo_status";

-- ---------------------------------------------------------------------------
-- 7) Drop order payroll-freeze / rescue-split columns
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "orders_is_payroll_frozen_idx";
DROP INDEX IF EXISTS "orders_company_id_is_payroll_frozen_idx";

ALTER TABLE "orders" DROP COLUMN IF EXISTS "is_payroll_frozen";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "payroll_frozen_at";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "payroll_frozen_by";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "frozen_driver_share";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "frozen_company_share";
ALTER TABLE "orders" DROP COLUMN IF EXISTS "split_payout_allocated";

-- ---------------------------------------------------------------------------
-- 8) Missing FKs / checks (order fare FK is added later on order_fares)
-- ---------------------------------------------------------------------------
ALTER TABLE "company_login_logs"
    ADD CONSTRAINT "company_login_logs_passkey_id_fkey"
    FOREIGN KEY ("passkey_id") REFERENCES "company_passkeys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "driver_reviews"
    ADD CONSTRAINT "driver_reviews_rating_check"
    CHECK ("rating" >= 1 AND "rating" <= 5);
