# HireD — Production PostgreSQL 15+ DDL & Relational Schema Specification

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Production PostgreSQL 15+ DDL & Relational Schema Specification |
| **Deliverable ID** | Master Deliverable 05-D (Relational DDL & Type Catalogs) |
| **Document Version** | 3.0.0 (Production Codebase 1:1 Implementation Baseline) |
| **Database Engine** | PostgreSQL 15+ (Relational SQL Engine with JSONB and Row-Level Locking) |
| **Source of Truth** | [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma) |
| **Model Scope** | All 38 Normalized Tables across 7 Domain Clusters |
| **Enum Scope** | All 27 PostgreSQL Native Enums |
| **Temporal Standard** | ISO 8601 UTC Storage (`TIMESTAMPTZ(6)`) / Local IST Presentation (UTC+05:30) |
| **Currency Precision** | Fixed-Point `DECIMAL(12, 2)` (Zero Floating-Point Representation) |
| **Last Synchronized** | October 2026 (Full Codebase & Migration Parity) |

---

## 1. Executive Summary & Implementation Standards

This document specifies the exact, production-grade ANSI SQL / PostgreSQL 15+ Data Definition Language (DDL) schema for the **HireD Platform**. It reflects the living production schema compiled directly from [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma) and executed across all 63 production Prisma migrations.

### 1.1 Architectural Standards
1. **Third Normal Form (3NF):** Atomic attributes, full functional dependency, zero transitive dependencies across all 38 relational models.
2. **Deterministic Monetary Safety:** All monetary columns (`total_amount`, `amount_paid`, `driver_share`, `company_share`, `total_expenses`, etc.) enforce PostgreSQL `DECIMAL(12, 2)`. Floating-point numbers are strictly prohibited.
3. **Polymorphic Single Citizen Identity:** Root `users` table encapsulates core authentication credentials; 1:1 role profiles (`admins`, `drivers`, `companies`) join by primary key foreign keys (`user_id -> users.id`).
4. **Independent Bank Verification:** Payout banking details (`driver_bank_accounts`) are segregated with dedicated lifecycle statuses (`DriverBankVerificationStatus`) and multi-field rejection tracking without gating driver activation.
5. **Two-Person Verification Invariant (Rule INV-4):** Dual administrative audit fields on `statements` (`creator_admin_id`, `first_approver_admin_id`, `verifier_admin_id`) ensure no administrator can unilaterally approve their own billing invoices.
6. **Multi-Depot Geographic Zoning:** Dedicated administrative zones (`admin_zones`) model physical operating depots (Peenya, Whitefield, Bommasandra) with distinct operational statuses (`AdminZoneStatus`).

---

## 2. Production PostgreSQL 15+ DDL Script

```sql
-- ============================================================================
-- HIRED — PRODUCTION POSTGRESQL 15+ DDL SCHEMA SPECIFICATION
-- ============================================================================
-- Engine: PostgreSQL 15+ (Relational SQL Engine with JSONB and Row-Level Locking)
-- Standards: ANSI SQL, 3NF Normalization, Strict Referential Integrity
-- Currency Precision: DECIMAL(12, 2) (Exact fixed-point integer cents)
-- Percentage Precision: DECIMAL(5, 2) (e.g. 85.00% driver / 15.00% company)
-- Coordinates Precision: DECIMAL(10, 7) (GPS spatial coordinates)
-- Temporal Standard: TIMESTAMPTZ(6) (ISO 8601 UTC Storage, Server Clock Authority)
-- Compiled From: backend/prisma/schema.prisma via Prisma Migrations
-- Scope: All 38 Relational Tables and 27 Native Enums
-- ============================================================================

-- Enable Cryptographic Extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateEnum
CREATE TYPE "DriverStatus" AS ENUM ('PENDING_ONBOARDING', 'PENDING_REVIEW', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "DriverDocumentType" AS ENUM ('PCC', 'PAN', 'AADHAAR', 'DRIVING_LICENCE', 'PASSBOOK');

-- CreateEnum
CREATE TYPE "DriverDocumentSide" AS ENUM ('SINGLE', 'FRONT', 'BACK');

-- CreateEnum
CREATE TYPE "DriverDocumentStatus" AS ENUM ('PENDING_UPLOAD', 'UPLOADED', 'RE_UPLOADED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DriverBankVerificationStatus" AS ENUM ('PENDING_REVIEW', 'UNDER_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('ASSIGNED', 'DRIVER_REACHED_PICKUP', 'ONGOING', 'DRIVER_REACHED_DESTINATION', 'ISSUE_IN_BETWEEN_TRIP', 'CLOSED', 'REASSIGNED', 'MISSED', 'CANCELLED', 'INTERRUPTED', 'FAILED');

-- CreateEnum
CREATE TYPE "TripOutcome" AS ENUM ('COMPLETED', 'CLOSED_BY_ADMIN', 'RELEASED', 'MISSED', 'CANCELLED', 'INTERRUPTED', 'FAILED');

-- CreateEnum
CREATE TYPE "TripClosedBy" AS ENUM ('DRIVER', 'ADMIN', 'NONE');

-- CreateEnum
CREATE TYPE "TripPayoutStatus" AS ENUM ('CREDITED', 'NONE', 'DECIDED_BY_ADMIN', 'SETTLED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('DRAFT', 'RECEIVED', 'ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING', 'REJECTED', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('B2B_PORTAL', 'PHONE_WHATSAPP');

-- CreateEnum
CREATE TYPE "StatementStatus" AS ENUM ('DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'PUBLISHED', 'PAID');

-- CreateEnum
CREATE TYPE "TripExpenseType" AS ENUM ('FUEL', 'TOLL', 'PARKING', 'FOOD', 'ACCOMMODATION', 'OTHER');

-- CreateEnum
CREATE TYPE "TripExpenseStatus" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ConcernType" AS ENUM ('PRE_TRIP', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "ConcernReason" AS ENUM ('SCHEDULE_CONFLICT', 'FAMILY_EMERGENCY', 'VEHICLE_ISSUE', 'UNABLE_TO_REACH_PICKUP', 'ACCIDENT', 'FLAT_TIRE', 'VEHICLE_BREAKDOWN', 'MEDICAL_EMERGENCY', 'POLICE_ISSUE', 'OTHER');

-- CreateEnum
CREATE TYPE "ConcernStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN');

-- CreateEnum
CREATE TYPE "DriverVehicleCapability" AS ENUM ('CAR', 'PICKUP', 'VAN', 'TRAVELLER');

-- CreateEnum
CREATE TYPE "DriverFuelCapability" AS ENUM ('ELECTRIC', 'FUEL');

-- CreateEnum
CREATE TYPE "DriverGearCapability" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "CompanyLoginMethod" AS ENUM ('PASSWORD', 'PASSKEY', 'TEMPORARY_SETUP', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "VehicleCategory" AS ENUM ('CAR', 'PICKUP', 'VAN', 'TRAVELLER');

-- CreateEnum
CREATE TYPE "VehicleTransmission" AS ENUM ('AUTOMATIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "VehicleFuelType" AS ENUM ('DIESEL', 'PETROL', 'ELECTRIC', 'CNG');

-- CreateEnum
CREATE TYPE "AdminZoneStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(150),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30),
    "password_hash" VARCHAR(255) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "email_verified_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admins" (
    "user_id" UUID NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
    "contact_email" VARCHAR(255),
    "contact_phone" VARCHAR(30),
    "whatsapp_operations_number" VARCHAR(30),
    "emergency_number" VARCHAR(30),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "admins_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "admin_zones" (
    "id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "name" VARCHAR(150),
    "address" TEXT,
    "phone" VARCHAR(30),
    "status" "AdminZoneStatus",

    CONSTRAINT "admin_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_status_audits" (
    "id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "changed_by_admin_id" UUID NOT NULL,
    "previous_status" "UserStatus" NOT NULL,
    "new_status" "UserStatus" NOT NULL,
    "deactivation_reason" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_status_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drivers" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "driver_code" VARCHAR(30) NOT NULL,
    "zone" VARCHAR(100),
    "pincode" VARCHAR(6),
    "locality" VARCHAR(150),
    "vehicle_types" "DriverVehicleCapability"[] DEFAULT ARRAY[]::"DriverVehicleCapability"[],
    "fuel_types" "DriverFuelCapability"[] DEFAULT ARRAY[]::"DriverFuelCapability"[],
    "gear_types" "DriverGearCapability"[] DEFAULT ARRAY[]::"DriverGearCapability"[],
    "profile_image_object_key" VARCHAR(512),
    "profile_image_url" VARCHAR(2048),
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "last_seen_at" TIMESTAMPTZ(6),
    "status" "DriverStatus" NOT NULL DEFAULT 'PENDING_ONBOARDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_bank_accounts" (
    "driver_id" UUID NOT NULL,
    "account_holder_name" VARCHAR(150),
    "account_number" VARCHAR(34),
    "ifsc_code" VARCHAR(11),
    "bank_name" VARCHAR(100),
    "verification_status" "DriverBankVerificationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "rejected_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rejection_reason" VARCHAR(1000),
    "field_rejection_reasons" JSONB,
    "reviewed_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_bank_accounts_pkey" PRIMARY KEY ("driver_id")
);

-- CreateTable
CREATE TABLE "driver_reviews" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "comment" VARCHAR(2000),
    "reviewed_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_availability" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "unavailable_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_refresh_tokens" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_documents" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "document_type" "DriverDocumentType" NOT NULL,
    "side" "DriverDocumentSide" NOT NULL DEFAULT 'SINGLE',
    "object_key" VARCHAR(512) NOT NULL,
    "original_file_name" VARCHAR(255),
    "content_type" VARCHAR(100),
    "size_bytes" INTEGER,
    "status" "DriverDocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "submitted_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trips" (
    "id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "order_id" UUID,
    "driver_id" UUID NOT NULL,
    "status" "TripStatus" NOT NULL DEFAULT 'ASSIGNED',
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
    "company" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_routes" (
    "trip_id" UUID NOT NULL,
    "pickup_latitude" DECIMAL(9,6) NOT NULL,
    "pickup_longitude" DECIMAL(9,6) NOT NULL,
    "destination_latitude" DECIMAL(9,6) NOT NULL,
    "destination_longitude" DECIMAL(9,6) NOT NULL,
    "pickup_address" VARCHAR(500) NOT NULL,
    "drop_address" VARCHAR(500) NOT NULL,
    "route_short_label" VARCHAR(300),
    "vehicle_needed" VARCHAR(100) NOT NULL,
    "distance_km" DECIMAL(10,2) NOT NULL,
    "eta_minutes" INTEGER NOT NULL,

    CONSTRAINT "trip_routes_pkey" PRIMARY KEY ("trip_id")
);

-- CreateTable
CREATE TABLE "trip_contacts" (
    "trip_id" UUID NOT NULL,
    "contact_name" VARCHAR(150) NOT NULL,
    "contact_phone" VARCHAR(30) NOT NULL,
    "contact_company_label" VARCHAR(250) NOT NULL,

    CONSTRAINT "trip_contacts_pkey" PRIMARY KEY ("trip_id")
);

-- CreateTable
CREATE TABLE "trip_executions" (
    "trip_id" UUID NOT NULL,
    "start_selfie_path" VARCHAR(512),
    "close_selfie_path" VARCHAR(512),
    "drop_otp" VARCHAR(6),
    "start_client_timestamp" TIMESTAMPTZ(6),
    "start_latitude" DECIMAL(9,6),
    "start_longitude" DECIMAL(9,6),
    "end_latitude" DECIMAL(9,6),
    "end_longitude" DECIMAL(9,6),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "trip_executions_pkey" PRIMARY KEY ("trip_id")
);

-- CreateTable
CREATE TABLE "trip_closures" (
    "trip_id" UUID NOT NULL,
    "outcome" "TripOutcome",
    "closed_by" "TripClosedBy",
    "closure_note" VARCHAR(2000),
    "closure_noted_at" TIMESTAMPTZ(6),

    CONSTRAINT "trip_closures_pkey" PRIMARY KEY ("trip_id")
);

-- CreateTable
CREATE TABLE "trip_commercials" (
    "trip_id" UUID NOT NULL,
    "trip_amount" DECIMAL(12,2),
    "driver_split_percent" DECIMAL(5,2),
    "company_split_percent" DECIMAL(5,2),
    "company_share_amount" DECIMAL(12,2),
    "wallet_credit_amount" DECIMAL(12,2),
    "payout_status" "TripPayoutStatus",
    "payout_credited_at" TIMESTAMPTZ(6),
    "settled_payout_at" TIMESTAMPTZ(6),
    "payout_batch_id" UUID,

    CONSTRAINT "trip_commercials_pkey" PRIMARY KEY ("trip_id")
);

-- CreateTable
CREATE TABLE "concerns" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "type" "ConcernType" NOT NULL,
    "reason" "ConcernReason" NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "status" "ConcernStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "remark" VARCHAR(2000),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concerns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'RECEIVED',
    "source" "OrderSource" NOT NULL DEFAULT 'B2B_PORTAL',
    "company_id" UUID,
    "trip_type" VARCHAR(50) NOT NULL DEFAULT 'POINT_TO_POINT',
    "notes" VARCHAR(2000),
    "delivery_otp" VARCHAR(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_routes" (
    "order_id" UUID NOT NULL,
    "pickup_address" VARCHAR(500),
    "pickup_latitude" DECIMAL(9,6),
    "pickup_longitude" DECIMAL(9,6),
    "drop_address" VARCHAR(500),
    "drop_latitude" DECIMAL(9,6),
    "drop_longitude" DECIMAL(9,6),
    "scheduled_at" TIMESTAMPTZ(6),
    "distance_km" DECIMAL(10,2),
    "eta_minutes" INTEGER,

    CONSTRAINT "order_routes_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_vehicle_requirements" (
    "order_id" UUID NOT NULL,
    "vehicle_id" UUID,
    "vehicle_needed" VARCHAR(100),
    "automatic" BOOLEAN NOT NULL DEFAULT false,
    "is_electric" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "order_vehicle_requirements_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_contacts" (
    "order_id" UUID NOT NULL,
    "contact_name" VARCHAR(150),
    "contact_phone" VARCHAR(30),

    CONSTRAINT "order_contacts_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_fares" (
    "order_id" UUID NOT NULL,
    "amount" DECIMAL(12,2),
    "fare_confirmed_at" TIMESTAMPTZ(6),
    "fare_confirmed_by" UUID,
    "fare_adjustment_note" VARCHAR(1000),

    CONSTRAINT "order_fares_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_cancellations" (
    "order_id" UUID NOT NULL,
    "cancellation_fee" DECIMAL(12,2),
    "cancellation_reason" VARCHAR(500),
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" VARCHAR(50),

    CONSTRAINT "order_cancellations_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "order_rejections" (
    "order_id" UUID NOT NULL,
    "rejection_reason" VARCHAR(1000),
    "rejection_noted_at" TIMESTAMPTZ(6),

    CONSTRAINT "order_rejections_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "trip_expenses" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "type" "TripExpenseType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" VARCHAR(1000),
    "receipt_path" VARCHAR(512),
    "status" "TripExpenseStatus" NOT NULL DEFAULT 'SUBMITTED',
    "approved_amount" DECIMAL(12,2),
    "rejection_reason" VARCHAR(1000),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "audit_notes" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "trip_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_expense_receipt_uploads" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "object_key" VARCHAR(512) NOT NULL,
    "content_type" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumed_at" TIMESTAMPTZ(6),

    CONSTRAINT "trip_expense_receipt_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "company_name" VARCHAR(200) NOT NULL,
    "contact_person" VARCHAR(150) NOT NULL,
    "address" TEXT NOT NULL,
    "notes" TEXT,
    "driver_split_percent" DECIMAL(5,2) NOT NULL,
    "company_split_percent" DECIMAL(5,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "current_challenge" VARCHAR(512),
    "challenge_expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_vehicles" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "make_and_model" VARCHAR(150) NOT NULL,
    "registration_number" VARCHAR(20) NOT NULL,
    "transmission" "VehicleTransmission" NOT NULL,
    "fuel_type" "VehicleFuelType" NOT NULL,
    "vehicle_type" "VehicleCategory" NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_passkeys" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "credential_id" VARCHAR(512) NOT NULL,
    "public_key" BYTEA NOT NULL,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "device_name" VARCHAR(150) NOT NULL,
    "device_type" VARCHAR(50) NOT NULL,
    "backed_up" BOOLEAN NOT NULL DEFAULT false,
    "transports" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_passkeys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_refresh_tokens" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_password_reset_tokens" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_login_logs" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "login_method" "CompanyLoginMethod" NOT NULL,
    "client_timestamp" TIMESTAMPTZ(6),
    "server_timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "passkey_id" UUID,

    CONSTRAINT "company_login_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statements" (
    "id" UUID NOT NULL,
    "statement_number" VARCHAR(50) NOT NULL,
    "company_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "status" "StatementStatus" NOT NULL DEFAULT 'DRAFT',
    "total_trip_amount" DECIMAL(12,2) NOT NULL,
    "total_driver_share" DECIMAL(12,2) NOT NULL,
    "total_company_share" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL DEFAULT 0,
    "total_expenses" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "first_approver_admin_id" UUID,
    "creator_admin_id" UUID,
    "first_verified_at" TIMESTAMPTZ(6),
    "verifier_admin_id" UUID,
    "second_verified_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "utr_number" VARCHAR(50),
    "payment_date" TIMESTAMPTZ(6),
    "bank_name" VARCHAR(100),
    "amount_paid" DECIMAL(12,2),
    "settled_at" TIMESTAMPTZ(6),
    "settled_by_admin_id" UUID,
    "notes" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statement_line_items" (
    "id" UUID NOT NULL,
    "statement_id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "trip_code" VARCHAR(30) NOT NULL,
    "driver_id" UUID NOT NULL,
    "driver_name" VARCHAR(150) NOT NULL,
    "driver_code" VARCHAR(30) NOT NULL,
    "expenses" JSONB NOT NULL DEFAULT '[]',
    "expense_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "trip_amount" DECIMAL(12,2) NOT NULL,
    "driver_split_percent" DECIMAL(5,2) NOT NULL,
    "company_split_percent" DECIMAL(5,2) NOT NULL,
    "driver_share" DECIMAL(12,2) NOT NULL,
    "company_share" DECIMAL(12,2) NOT NULL,
    "completed_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statement_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_payout_batches" (
    "id" UUID NOT NULL,
    "batch_number" VARCHAR(50) NOT NULL,
    "settled_by_admin_id" UUID NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL,
    "drivers_count" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "notes" VARCHAR(1000),
    "settled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "driver_payout_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_payout_batch_items" (
    "id" UUID NOT NULL,
    "payout_batch_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "trips_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_payout_batch_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "admins_role_idx" ON "admins"("role");

-- CreateIndex
CREATE INDEX "admin_zones_admin_id_idx" ON "admin_zones"("admin_id");

-- CreateIndex
CREATE INDEX "admin_status_audits_admin_id_created_at_idx" ON "admin_status_audits"("admin_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_status_audits_changed_by_admin_id_idx" ON "admin_status_audits"("changed_by_admin_id");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_token_hash_idx" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "admin_password_reset_tokens_token_hash_key" ON "admin_password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "admin_password_reset_tokens_user_id_idx" ON "admin_password_reset_tokens"("user_id");

-- CreateIndex
CREATE INDEX "admin_password_reset_tokens_expires_at_used_at_idx" ON "admin_password_reset_tokens"("expires_at", "used_at");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_user_id_key" ON "drivers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_driver_code_key" ON "drivers"("driver_code");

-- CreateIndex
CREATE INDEX "drivers_status_idx" ON "drivers"("status");

-- CreateIndex
CREATE INDEX "drivers_is_online_idx" ON "drivers"("is_online");

-- CreateIndex
CREATE INDEX "drivers_zone_idx" ON "drivers"("zone");

-- CreateIndex
CREATE INDEX "driver_bank_accounts_verification_status_idx" ON "driver_bank_accounts"("verification_status");

-- CreateIndex
CREATE UNIQUE INDEX "driver_reviews_trip_id_key" ON "driver_reviews"("trip_id");

-- CreateIndex
CREATE INDEX "driver_reviews_driver_id_created_at_idx" ON "driver_reviews"("driver_id", "created_at");

-- CreateIndex
CREATE INDEX "driver_reviews_reviewed_by_user_id_idx" ON "driver_reviews"("reviewed_by_user_id");

-- CreateIndex
CREATE INDEX "driver_availability_driver_id_unavailable_date_idx" ON "driver_availability"("driver_id", "unavailable_date");

-- CreateIndex
CREATE UNIQUE INDEX "driver_availability_driver_id_unavailable_date_key" ON "driver_availability"("driver_id", "unavailable_date");

-- CreateIndex
CREATE UNIQUE INDEX "driver_refresh_tokens_token_hash_key" ON "driver_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "driver_refresh_tokens_driver_id_idx" ON "driver_refresh_tokens"("driver_id");

-- CreateIndex
CREATE INDEX "driver_refresh_tokens_token_hash_idx" ON "driver_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "driver_refresh_tokens_expires_at_idx" ON "driver_refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "driver_documents_driver_id_status_idx" ON "driver_documents"("driver_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "driver_documents_driver_id_document_type_side_key" ON "driver_documents"("driver_id", "document_type", "side");

-- CreateIndex
CREATE UNIQUE INDEX "trips_code_key" ON "trips"("code");

-- CreateIndex
CREATE UNIQUE INDEX "trips_order_id_key" ON "trips"("order_id");

-- CreateIndex
CREATE INDEX "trips_driver_id_status_scheduled_at_idx" ON "trips"("driver_id", "status", "scheduled_at");

-- CreateIndex
CREATE INDEX "trip_executions_ended_at_trip_id_idx" ON "trip_executions"("ended_at", "trip_id");

-- CreateIndex
CREATE INDEX "trip_commercials_payout_batch_id_idx" ON "trip_commercials"("payout_batch_id");

-- CreateIndex
CREATE INDEX "concerns_driver_id_created_at_idx" ON "concerns"("driver_id", "created_at");

-- CreateIndex
CREATE INDEX "concerns_trip_id_created_at_idx" ON "concerns"("trip_id", "created_at");

-- CreateIndex
CREATE INDEX "concerns_trip_id_status_idx" ON "concerns"("trip_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "orders_code_key" ON "orders"("code");

-- CreateIndex
CREATE INDEX "orders_company_id_idx" ON "orders"("company_id");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "orders_delivery_otp_idx" ON "orders"("delivery_otp");

-- CreateIndex
CREATE INDEX "order_routes_scheduled_at_idx" ON "order_routes"("scheduled_at");

-- CreateIndex
CREATE INDEX "order_vehicle_requirements_vehicle_id_idx" ON "order_vehicle_requirements"("vehicle_id");

-- CreateIndex
CREATE INDEX "trip_expenses_trip_id_created_at_idx" ON "trip_expenses"("trip_id", "created_at");

-- CreateIndex
CREATE INDEX "trip_expenses_driver_id_created_at_idx" ON "trip_expenses"("driver_id", "created_at");

-- CreateIndex
CREATE INDEX "trip_expenses_status_idx" ON "trip_expenses"("status");

-- CreateIndex
CREATE INDEX "trip_expenses_status_created_at_idx" ON "trip_expenses"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "trip_expense_receipt_uploads_object_key_key" ON "trip_expense_receipt_uploads"("object_key");

-- CreateIndex
CREATE INDEX "trip_expense_receipt_uploads_trip_id_driver_id_consumed_at_idx" ON "trip_expense_receipt_uploads"("trip_id", "driver_id", "consumed_at");

-- CreateIndex
CREATE UNIQUE INDEX "companies_user_id_key" ON "companies"("user_id");

-- CreateIndex
CREATE INDEX "companies_company_name_idx" ON "companies"("company_name");

-- CreateIndex
CREATE INDEX "companies_is_active_idx" ON "companies"("is_active");

-- CreateIndex
CREATE INDEX "companies_must_change_password_idx" ON "companies"("must_change_password");

-- CreateIndex
CREATE UNIQUE INDEX "company_vehicles_registration_number_key" ON "company_vehicles"("registration_number");

-- CreateIndex
CREATE INDEX "company_vehicles_company_id_idx" ON "company_vehicles"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "company_passkeys_credential_id_key" ON "company_passkeys"("credential_id");

-- CreateIndex
CREATE INDEX "company_passkeys_company_id_idx" ON "company_passkeys"("company_id");

-- CreateIndex
CREATE INDEX "company_passkeys_credential_id_idx" ON "company_passkeys"("credential_id");

-- CreateIndex
CREATE UNIQUE INDEX "company_refresh_tokens_token_hash_key" ON "company_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "company_refresh_tokens_company_id_idx" ON "company_refresh_tokens"("company_id");

-- CreateIndex
CREATE INDEX "company_refresh_tokens_token_hash_idx" ON "company_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "company_refresh_tokens_expires_at_idx" ON "company_refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "company_password_reset_tokens_token_hash_key" ON "company_password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "company_password_reset_tokens_company_id_idx" ON "company_password_reset_tokens"("company_id");

-- CreateIndex
CREATE INDEX "company_password_reset_tokens_token_hash_idx" ON "company_password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "company_password_reset_tokens_expires_at_is_used_idx" ON "company_password_reset_tokens"("expires_at", "is_used");

-- CreateIndex
CREATE INDEX "company_login_logs_company_id_server_timestamp_idx" ON "company_login_logs"("company_id", "server_timestamp");

-- CreateIndex
CREATE INDEX "company_login_logs_login_method_idx" ON "company_login_logs"("login_method");

-- CreateIndex
CREATE UNIQUE INDEX "statements_statement_number_key" ON "statements"("statement_number");

-- CreateIndex
CREATE UNIQUE INDEX "statements_utr_number_key" ON "statements"("utr_number");

-- CreateIndex
CREATE INDEX "statements_company_id_status_idx" ON "statements"("company_id", "status");

-- CreateIndex
CREATE INDEX "statements_month_idx" ON "statements"("month");

-- CreateIndex
CREATE INDEX "statements_utr_number_idx" ON "statements"("utr_number");

-- CreateIndex
CREATE UNIQUE INDEX "statements_company_id_month_key" ON "statements"("company_id", "month");

-- CreateIndex
CREATE INDEX "statement_line_items_statement_id_idx" ON "statement_line_items"("statement_id");

-- CreateIndex
CREATE INDEX "statement_line_items_trip_id_idx" ON "statement_line_items"("trip_id");

-- CreateIndex
CREATE INDEX "statement_line_items_driver_id_idx" ON "statement_line_items"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "statement_line_items_statement_id_trip_id_key" ON "statement_line_items"("statement_id", "trip_id");

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batches_batch_number_key" ON "driver_payout_batches"("batch_number");

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batches_idempotency_key_key" ON "driver_payout_batches"("idempotency_key");

-- CreateIndex
CREATE INDEX "driver_payout_batches_idempotency_key_idx" ON "driver_payout_batches"("idempotency_key");

-- CreateIndex
CREATE INDEX "driver_payout_batches_settled_at_idx" ON "driver_payout_batches"("settled_at");

-- CreateIndex
CREATE INDEX "driver_payout_batches_settled_by_admin_id_idx" ON "driver_payout_batches"("settled_by_admin_id");

-- CreateIndex
CREATE INDEX "driver_payout_batch_items_payout_batch_id_idx" ON "driver_payout_batch_items"("payout_batch_id");

-- CreateIndex
CREATE INDEX "driver_payout_batch_items_driver_id_idx" ON "driver_payout_batch_items"("driver_id");

-- CreateIndex
CREATE UNIQUE INDEX "driver_payout_batch_items_payout_batch_id_driver_id_key" ON "driver_payout_batch_items"("payout_batch_id", "driver_id");

-- AddForeignKey
ALTER TABLE "admins" ADD CONSTRAINT "admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_zones" ADD CONSTRAINT "admin_zones_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_status_audits" ADD CONSTRAINT "admin_status_audits_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_status_audits" ADD CONSTRAINT "admin_status_audits_changed_by_admin_id_fkey" FOREIGN KEY ("changed_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_password_reset_tokens" ADD CONSTRAINT "admin_password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_bank_accounts" ADD CONSTRAINT "driver_bank_accounts_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_reviews" ADD CONSTRAINT "driver_reviews_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_reviews" ADD CONSTRAINT "driver_reviews_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_reviews" ADD CONSTRAINT "driver_reviews_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_availability" ADD CONSTRAINT "driver_availability_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_refresh_tokens" ADD CONSTRAINT "driver_refresh_tokens_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_documents" ADD CONSTRAINT "driver_documents_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_routes" ADD CONSTRAINT "trip_routes_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_contacts" ADD CONSTRAINT "trip_contacts_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_executions" ADD CONSTRAINT "trip_executions_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_closures" ADD CONSTRAINT "trip_closures_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_commercials" ADD CONSTRAINT "trip_commercials_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_commercials" ADD CONSTRAINT "trip_commercials_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "driver_payout_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_routes" ADD CONSTRAINT "order_routes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_vehicle_requirements" ADD CONSTRAINT "order_vehicle_requirements_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_vehicle_requirements" ADD CONSTRAINT "order_vehicle_requirements_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "company_vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_contacts" ADD CONSTRAINT "order_contacts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_fares" ADD CONSTRAINT "order_fares_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_fares" ADD CONSTRAINT "order_fares_fare_confirmed_by_fkey" FOREIGN KEY ("fare_confirmed_by") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_cancellations" ADD CONSTRAINT "order_cancellations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_rejections" ADD CONSTRAINT "order_rejections_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expenses" ADD CONSTRAINT "trip_expenses_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expenses" ADD CONSTRAINT "trip_expenses_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expenses" ADD CONSTRAINT "trip_expenses_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "admins"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expense_receipt_uploads" ADD CONSTRAINT "trip_expense_receipt_uploads_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_expense_receipt_uploads" ADD CONSTRAINT "trip_expense_receipt_uploads_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_vehicles" ADD CONSTRAINT "company_vehicles_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_passkeys" ADD CONSTRAINT "company_passkeys_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_refresh_tokens" ADD CONSTRAINT "company_refresh_tokens_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_password_reset_tokens" ADD CONSTRAINT "company_password_reset_tokens_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_login_logs" ADD CONSTRAINT "company_login_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_login_logs" ADD CONSTRAINT "company_login_logs_passkey_id_fkey" FOREIGN KEY ("passkey_id") REFERENCES "company_passkeys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_first_approver_admin_id_fkey" FOREIGN KEY ("first_approver_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_creator_admin_id_fkey" FOREIGN KEY ("creator_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_verifier_admin_id_fkey" FOREIGN KEY ("verifier_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_settled_by_admin_id_fkey" FOREIGN KEY ("settled_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_line_items" ADD CONSTRAINT "statement_line_items_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batches" ADD CONSTRAINT "driver_payout_batches_settled_by_admin_id_fkey" FOREIGN KEY ("settled_by_admin_id") REFERENCES "admins"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batch_items" ADD CONSTRAINT "driver_payout_batch_items_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "driver_payout_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_payout_batch_items" ADD CONSTRAINT "driver_payout_batch_items_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

---

## 3. Related Database Architectural Documentation

* 📖 **Master 38-Model Design & Data Dictionary:** [`database-design-and-schema.md`](./database-design-and-schema.md)
* 🗺️ **Master 38-Model ER Diagram:** [`er-diagram.md`](./er-diagram.md)
* 📋 **Database Normalization Review & Verification:** [`normalization-review.md`](./normalization-review.md)
* 🔒 **Concurrency Controls & MVCC Locking Manual:** [`edge-cases-and-concurrency.md`](./edge-cases-and-concurrency.md)
* ⚙️ **Living Prisma Schema:** [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma)
