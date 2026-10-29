CREATE TABLE "driver_monthly_payouts" (
 "driver_id" UUID NOT NULL REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "month" VARCHAR(7) NOT NULL,
 "on_hold" BOOLEAN NOT NULL DEFAULT false,
 "held_at" TIMESTAMPTZ(6),
 "held_by_admin_id" UUID REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "hold_reason" VARCHAR(1000),
 "settled_at" TIMESTAMPTZ(6),
 "settled_by_admin_id" UUID REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "settlement_amount" DECIMAL(12,2),
 PRIMARY KEY ("driver_id", "month")
);
