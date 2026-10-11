-- CreateEnum
CREATE TYPE "DriverDocumentType" AS ENUM ('PCC', 'PAN', 'AADHAAR', 'DRIVING_LICENCE');

-- CreateEnum
CREATE TYPE "DriverDocumentStatus" AS ENUM ('PENDING_UPLOAD', 'UPLOADED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "DriverStatus" ADD VALUE 'PENDING_REVIEW';

-- CreateTable
CREATE TABLE "driver_documents" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "document_type" "DriverDocumentType" NOT NULL,
    "object_key" VARCHAR(512) NOT NULL,
    "original_file_name" VARCHAR(255),
    "content_type" VARCHAR(100),
    "size_bytes" INTEGER,
    "status" "DriverDocumentStatus" NOT NULL DEFAULT 'PENDING_UPLOAD',
    "submitted_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "driver_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "driver_documents_driver_id_document_type_key" ON "driver_documents"("driver_id", "document_type");
CREATE INDEX "driver_documents_driver_id_status_idx" ON "driver_documents"("driver_id", "status");

-- AddForeignKey
ALTER TABLE "driver_documents" ADD CONSTRAINT "driver_documents_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
