-- Prevent multiple company accounts from sharing one contact phone number.
-- Existing duplicate values must be resolved before this migration is deployed.
CREATE UNIQUE INDEX "companies_contact_phone_key" ON "companies"("contact_phone");
