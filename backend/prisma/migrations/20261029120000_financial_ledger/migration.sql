-- CreateEnum
CREATE TYPE "TransactionPartyType" AS ENUM ('DRIVER', 'COMPANY', 'PLATFORM');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('CREDIT', 'DEBIT');

-- CreateEnum
CREATE TYPE "TransactionCategory" AS ENUM ('TRIP_EARNING', 'DRIVER_PAYOUT', 'COMPANY_INVOICE_CHARGE', 'COMPANY_SETTLEMENT', 'EXPENSE_REIMBURSEMENT', 'PENALTY_OR_DEDUCTION', 'PLATFORM_COMMISSION');

-- CreateTable
CREATE TABLE "financial_transactions" (
    "id" UUID NOT NULL,
    "transaction_code" VARCHAR(50) NOT NULL,
    "party_type" "TransactionPartyType" NOT NULL,
    "party_id" UUID NOT NULL,
    "driver_id" UUID,
    "company_id" UUID,
    "type" "TransactionType" NOT NULL,
    "category" "TransactionCategory" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "reference_type" VARCHAR(50) NOT NULL,
    "reference_id" VARCHAR(100) NOT NULL,
    "utr_number" VARCHAR(100),
    "payment_method" VARCHAR(50),
    "gateway_ref" VARCHAR(100),
    "idempotency_key" VARCHAR(128) NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "notes" VARCHAR(1000),
    "created_by_id" UUID,
    "reversal_of_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "financial_transactions_transaction_code_key" ON "financial_transactions"("transaction_code");

-- CreateIndex
CREATE UNIQUE INDEX "financial_transactions_idempotency_key_key" ON "financial_transactions"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "financial_transactions_reversal_of_id_key" ON "financial_transactions"("reversal_of_id");

-- CreateIndex
CREATE INDEX "financial_transactions_party_type_party_id_created_at_id_idx" ON "financial_transactions"("party_type", "party_id", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "financial_transactions_category_created_at_idx" ON "financial_transactions"("category", "created_at");

-- CreateIndex
CREATE INDEX "financial_transactions_reference_type_reference_id_idx" ON "financial_transactions"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "financial_transactions_utr_number_idx" ON "financial_transactions"("utr_number");

-- AddForeignKey
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_reversal_of_id_fkey" FOREIGN KEY ("reversal_of_id") REFERENCES "financial_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Identity consistency and supported money contract.
ALTER TABLE financial_transactions
  ADD CONSTRAINT ledger_positive_amount CHECK (amount > 0 AND amount <> 'NaN'::numeric),
  ADD CONSTRAINT ledger_currency CHECK (currency = 'INR'),
  ADD CONSTRAINT ledger_party CHECK (
    (party_type = 'DRIVER' AND driver_id IS NOT NULL AND driver_id = party_id AND company_id IS NULL)
    OR (party_type = 'COMPANY' AND company_id IS NOT NULL AND company_id = party_id AND driver_id IS NULL)
    OR (party_type = 'PLATFORM' AND party_id = '00000000-0000-4000-8000-000000000001'::uuid AND driver_id IS NULL AND company_id IS NULL)
  );

CREATE FUNCTION reject_financial_transaction_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Posted financial transactions are immutable; append a reversal' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER financial_transactions_immutable
  BEFORE UPDATE OR DELETE ON financial_transactions
  FOR EACH ROW EXECUTE FUNCTION reject_financial_transaction_mutation();
CREATE TRIGGER financial_transactions_no_truncate
  BEFORE TRUNCATE ON financial_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION reject_financial_transaction_mutation();

CREATE FUNCTION validate_financial_reversal() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE original financial_transactions%ROWTYPE;
BEGIN
  IF NEW.reversal_of_id IS NOT NULL THEN
    SELECT * INTO original FROM financial_transactions WHERE id = NEW.reversal_of_id;
    IF NOT FOUND OR original.reversal_of_id IS NOT NULL
      OR NEW.party_type <> original.party_type OR NEW.party_id <> original.party_id
      OR NEW.amount <> original.amount OR NEW.currency <> original.currency
      OR NEW.type = original.type OR NEW.category <> original.category
      OR NEW.reference_type <> 'REVERSAL' OR NEW.reference_id <> original.id::text THEN
      RAISE EXCEPTION 'Invalid full ledger reversal' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.reference_type = 'REVERSAL' THEN
    RAISE EXCEPTION 'Reversal reference requires original entry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER financial_transactions_validate_reversal
  BEFORE INSERT ON financial_transactions
  FOR EACH ROW EXECUTE FUNCTION validate_financial_reversal();
