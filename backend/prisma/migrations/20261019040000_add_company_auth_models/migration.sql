-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "CompanyLoginMethod" AS ENUM ('PASSWORD', 'PASSKEY', 'TEMPORARY_SETUP', 'PASSWORD_RESET');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "companies" (
    "id" UUID NOT NULL,
    "company_name" VARCHAR(200) NOT NULL,
    "contact_person" VARCHAR(150) NOT NULL,
    "contact_email" VARCHAR(255) NOT NULL,
    "contact_phone" VARCHAR(30) NOT NULL,
    "address" TEXT NOT NULL,
    "notes" TEXT,
    "password_hash" VARCHAR(255) NOT NULL,
    "driver_split_percent" DECIMAL(5,2) NOT NULL,
    "company_split_percent" DECIMAL(5,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "current_challenge" VARCHAR(512),
    "challenge_expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_passkeys" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "credential_id" VARCHAR(512) NOT NULL,
    "public_key" BYTEA NOT NULL,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "device_name" VARCHAR(150) NOT NULL,
    "device_type" VARCHAR(50) NOT NULL,
    "backed_up" BOOLEAN NOT NULL DEFAULT false,
    "transports" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_passkeys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_refresh_tokens" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_password_reset_tokens" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_login_logs" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "login_method" "CompanyLoginMethod" NOT NULL,
    "client_timestamp" TIMESTAMPTZ(6),
    "server_timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "passkey_id" UUID,

    CONSTRAINT "company_login_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "companies_contact_email_key" ON "companies"("contact_email");
CREATE INDEX IF NOT EXISTS "companies_company_name_idx" ON "companies"("company_name");
CREATE INDEX IF NOT EXISTS "companies_is_active_idx" ON "companies"("is_active");
CREATE INDEX IF NOT EXISTS "companies_must_change_password_idx" ON "companies"("must_change_password");
CREATE UNIQUE INDEX IF NOT EXISTS "company_passkeys_credential_id_key" ON "company_passkeys"("credential_id");
CREATE INDEX IF NOT EXISTS "company_passkeys_company_id_idx" ON "company_passkeys"("company_id");
CREATE INDEX IF NOT EXISTS "company_passkeys_credential_id_idx" ON "company_passkeys"("credential_id");
CREATE UNIQUE INDEX IF NOT EXISTS "company_refresh_tokens_token_hash_key" ON "company_refresh_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "company_refresh_tokens_company_id_idx" ON "company_refresh_tokens"("company_id");
CREATE INDEX IF NOT EXISTS "company_refresh_tokens_token_hash_idx" ON "company_refresh_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "company_refresh_tokens_expires_at_idx" ON "company_refresh_tokens"("expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "company_password_reset_tokens_token_hash_key" ON "company_password_reset_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "company_password_reset_tokens_company_id_idx" ON "company_password_reset_tokens"("company_id");
CREATE INDEX IF NOT EXISTS "company_password_reset_tokens_token_hash_idx" ON "company_password_reset_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "company_password_reset_tokens_expires_at_is_used_idx" ON "company_password_reset_tokens"("expires_at", "is_used");
CREATE INDEX IF NOT EXISTS "company_login_logs_company_id_server_timestamp_idx" ON "company_login_logs"("company_id", "server_timestamp");
CREATE INDEX IF NOT EXISTS "company_login_logs_login_method_idx" ON "company_login_logs"("login_method");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "company_passkeys" ADD CONSTRAINT "company_passkeys_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "company_refresh_tokens" ADD CONSTRAINT "company_refresh_tokens_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "company_password_reset_tokens" ADD CONSTRAINT "company_password_reset_tokens_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "company_login_logs" ADD CONSTRAINT "company_login_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
