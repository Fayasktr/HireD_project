-- CreateTable
CREATE TABLE "admin_devices" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "fcm_token" VARCHAR(512) NOT NULL,
    "platform" VARCHAR(32) NOT NULL DEFAULT 'WEB',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "admin_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_devices_fcm_token_key" ON "admin_devices"("fcm_token");

-- CreateIndex
CREATE INDEX "admin_devices_user_id_idx" ON "admin_devices"("user_id");

-- CreateIndex
CREATE INDEX "admin_devices_is_active_idx" ON "admin_devices"("is_active");

-- CreateIndex
CREATE INDEX "admin_devices_last_seen_idx" ON "admin_devices"("last_seen");

-- AddForeignKey
ALTER TABLE "admin_devices" ADD CONSTRAINT "admin_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
