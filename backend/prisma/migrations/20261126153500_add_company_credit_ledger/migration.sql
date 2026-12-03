-- CreateEnum
CREATE TYPE "CompanyCreditLedgerType" AS ENUM ('INITIAL_LIMIT', 'LIMIT_UPDATED', 'ORDER_RESERVED', 'RESERVATION_RELEASED', 'TRIP_BILLED', 'PAYMENT_RECEIVED', 'PARTIAL_PAYMENT', 'CREDIT_NOTE', 'REFUND');

-- CreateTable
CREATE TABLE "company_credit_ledger" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "type" "CompanyCreditLedgerType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "previous_limit" DECIMAL(12,2) NOT NULL,
    "new_limit" DECIMAL(12,2) NOT NULL,
    "previous_used" DECIMAL(12,2) NOT NULL,
    "new_used" DECIMAL(12,2) NOT NULL,
    "previous_reserved" DECIMAL(12,2) NOT NULL,
    "new_reserved" DECIMAL(12,2) NOT NULL,
    "reference_id" VARCHAR(100),
    "reason" VARCHAR(500),
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_credit_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "company_credit_ledger_company_id_created_at_idx" ON "company_credit_ledger"("company_id", "created_at");

-- CreateIndex
CREATE INDEX "company_credit_ledger_company_id_type_idx" ON "company_credit_ledger"("company_id", "type");

-- AddForeignKey
ALTER TABLE "company_credit_ledger" ADD CONSTRAINT "company_credit_ledger_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_credit_ledger" ADD CONSTRAINT "company_credit_ledger_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
