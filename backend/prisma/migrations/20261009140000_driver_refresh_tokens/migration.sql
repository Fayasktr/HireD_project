CREATE TABLE "driver_refresh_tokens" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "driver_refresh_tokens_token_hash_key" ON "driver_refresh_tokens"("token_hash");
CREATE INDEX "driver_refresh_tokens_driver_id_idx" ON "driver_refresh_tokens"("driver_id");
CREATE INDEX "driver_refresh_tokens_token_hash_idx" ON "driver_refresh_tokens"("token_hash");
CREATE INDEX "driver_refresh_tokens_expires_at_idx" ON "driver_refresh_tokens"("expires_at");

ALTER TABLE "driver_refresh_tokens"
ADD CONSTRAINT "driver_refresh_tokens_driver_id_fkey"
FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
