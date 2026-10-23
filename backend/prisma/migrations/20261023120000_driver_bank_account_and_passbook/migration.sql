ALTER TYPE "DriverDocumentType" ADD VALUE 'PASSBOOK';

ALTER TABLE "drivers"
  ADD COLUMN "bank_account_holder_name" VARCHAR(150),
  ADD COLUMN "bank_name" VARCHAR(150),
  ADD COLUMN "bank_account_number" VARCHAR(34),
  ADD COLUMN "bank_ifsc_code" VARCHAR(11);
