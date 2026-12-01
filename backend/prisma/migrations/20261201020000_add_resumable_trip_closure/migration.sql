ALTER TABLE "trips"
ADD COLUMN "staged_closure" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "zero_expenses_confirmed_at" TIMESTAMPTZ(6),
ADD COLUMN "closure_evidence" JSONB;
