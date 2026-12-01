-- CreateTable
CREATE TABLE "company_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "fcm_token" VARCHAR(512) NOT NULL,
    "platform" VARCHAR(32) NOT NULL DEFAULT 'WEB',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "company_devices_fcm_token_key" ON "company_devices"("fcm_token");

-- CreateIndex
CREATE INDEX "company_devices_company_id_idx" ON "company_devices"("company_id");

-- CreateIndex
CREATE INDEX "company_devices_is_active_idx" ON "company_devices"("is_active");

-- CreateIndex
CREATE INDEX "company_devices_last_seen_idx" ON "company_devices"("last_seen");

-- AddForeignKey
ALTER TABLE "company_devices" ADD CONSTRAINT "company_devices_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
