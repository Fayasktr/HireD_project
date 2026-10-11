-- CreateEnum
CREATE TYPE "DriverDocumentSide" AS ENUM ('SINGLE', 'FRONT', 'BACK');

-- Add the side dimension while preserving existing single-file uploads.
ALTER TABLE "driver_documents"
ADD COLUMN "side" "DriverDocumentSide" NOT NULL DEFAULT 'SINGLE';

-- A driver may now upload an Aadhaar and driving-licence image for each side.
DROP INDEX "driver_documents_driver_id_document_type_key";
CREATE UNIQUE INDEX "driver_documents_driver_id_document_type_side_key"
ON "driver_documents"("driver_id", "document_type", "side");
