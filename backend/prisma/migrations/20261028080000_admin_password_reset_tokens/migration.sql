CREATE TABLE "admin_password_reset_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "admin_password_reset_tokens_token_hash_key"
    ON "admin_password_reset_tokens"("token_hash");
CREATE INDEX "admin_password_reset_tokens_user_id_idx"
    ON "admin_password_reset_tokens"("user_id");
CREATE INDEX "admin_password_reset_tokens_expires_at_used_at_idx"
    ON "admin_password_reset_tokens"("expires_at", "used_at");

ALTER TABLE "admin_password_reset_tokens"
    ADD CONSTRAINT "admin_password_reset_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
