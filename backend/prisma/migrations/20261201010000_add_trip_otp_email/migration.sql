CREATE TYPE "TripOtpEmailStatus" AS ENUM ('PENDING', 'SENDING', 'ACCEPTED', 'FAILED', 'UNCERTAIN', 'EXPIRED');

CREATE TABLE "trip_otp_email" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "email" VARCHAR(255),
    "status" "TripOtpEmailStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "next_attempt_at" TIMESTAMPTZ(6) NOT NULL,
    "message_id" TEXT,
    CONSTRAINT "trip_otp_email_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "trip_otp_email_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "trip_otp_email_trip_id_key" ON "trip_otp_email"("trip_id");
CREATE INDEX "trip_otp_email_status_next_attempt_at_idx" ON "trip_otp_email"("status", "next_attempt_at");
