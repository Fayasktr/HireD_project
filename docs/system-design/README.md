# HireD — System Design

**Eraser.io Architecture Workspace:** [Open in Eraser.io](https://app.eraser.io/workspace/v9UjQCrCsPwAZK1yzvmD)

---

## 1. Architecture Summary

HireD is a B2B & B2C commercial driver dispatch, fleet, booking, and billing platform built around a **Pragmatic Modular Monolith** with strict tenant isolation and ACID financial guarantees:

1. **Clients:**
   - **B2B Portal** (`b2b-portal/`, React 19 + Vite) — Corporate bookings, fleet management, live tracking, statements.
   - **Admin Panel** (`admin-panel/`, React 19 + Vite) — Operations dispatch, driver KYC vetting, telemetry, approvals, billing.
   - **Driver App** (`driver_app/`, Flutter) — Onboarding KYC, shift availability, GPS updates, odometer/selfie & OTP trip closure, wallet.
2. **Edge Layer:**
   - **ALB / Nginx** — TLS 1.3 termination, rate limiting, and `/api/v1` routing.
3. **Application & Worker Layer (`backend/`):**
   - **Modular Monolith API (Node.js / Express / TypeScript):** 35 domain modules enforcing `Routes → Controller → Service → Repository`, Zod `.strict()` validation, JWT/WebAuthn auth, RBAC, and `companyId` tenant scoping.
   - **Dedicated Background Worker:** Separated from API replicas using PostgreSQL `SKIP LOCKED` / Outbox at MVP so scheduled jobs (`monthly-statements`, `pickup-delay`, `trip-otp-email`, escalations) never duplicate across API instances.
4. **Data & Storage Layer:**
   - **PostgreSQL 18 (Prisma ORM):** Single source of truth (63 models) for ACID trip closures, `DECIMAL(12,2)` financial ledgers, and Rule INV-4 two-person invoice verification.
   - **AWS S3:** Private encrypted object storage for KYC docs, selfies, odometer photos, and receipts via short-lived presigned URLs.
   - **Redis (Growth Tier):** Deferred until scale triggers require BullMQ, hot GPS caching, or WebSocket Pub/Sub.
5. **External Integrations:**
   - **Google Maps / OpenStreetMap:** Geocoding, route distance, and ETA estimation.
   - **Firebase FCM:** Mobile push notifications.
   - **Twilio:** Driver SMS OTPs.
   - **Brevo:** Transactional emails and monthly statement PDFs.
   - **Payment Gateway (Target Addition):** Online invoice/B2C payment collection and refunds with raw-body HMAC webhook verification and `Idempotency-Key` deduplication.
