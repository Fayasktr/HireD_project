# Pull Request: Driver Onboarding Desk 3-API Workflow & Document Verification

## PR Header
- **Branch**: `feat/admin-driver-onboarding-documents-api`
- **Target Branch**: `develop`
- **Type**: `feat`
- **Scope**: `admin-drivers` / `admin-panel`
- **Adheres To**: Clean Architecture (MVCS), Full Dot Notation, Relational ACID Invariants, OWASP ASVS v4.0

---

## 1. Description & Business Motivation
Consolidates and refactors the administrative driver onboarding workflow into **3 focused, RESTful endpoints**:
1. **Onboarding Queue & Fleet KPI Overview**: `GET /api/v1/admin/driver-onboarding`
2. **KYC Document Inspection with S3 Presigned URLs**: `GET /api/v1/admin/driver-onboarding/:id/documents`
3. **Checklist Decision Submission & Automatic Activation**: `POST /api/v1/admin/driver-onboarding/:id/submit` (with alias `POST /:id/review`)

Eliminates ad-hoc, multi-step round trips and potential race conditions by enabling operations admins to view all documents, inspect high-resolution images via secure S3 presigned URLs, and submit all slot decisions in a single atomic database transaction. When all 6 required KYC slots become approved, the driver is automatically promoted to `ACTIVE` in the fleet roster.

---

## 2. Test Verification & Visual Proof

<!-- [Test Verification Screenshot - To be attached by PR Author] -->

### Quality Gate Results:
- **Backend TypeScript Compilation (`npx tsc --noEmit`)**: **0 Errors** (PASS)
- **Backend Onboarding Integration Tests (`admin-drivers.onboarding.routes.test.ts`)**: **16 / 16 Passed** (PASS)
- **Backend Directory & Governance Integration Tests (`admin-drivers.*.test.ts`)**: **37 / 37 Passed** (PASS)
- **Admin Panel TypeScript Compilation (`npx tsc --noEmit`)**: **0 Errors** (PASS)
- **Admin Panel Vitest Suite (`DriverManagement.test.tsx`)**: **13 / 13 Passed** (PASS)

---

## 3. The 3 New API Endpoints

| HTTP Method | Route Path | Controller Handler | Purpose & Invariants |
|-------------|------------|--------------------|----------------------|
| `GET` | `/api/v1/admin/driver-onboarding` | `getDriversDirectory` | Paginated queue of applicants with multi-attribute filtering (status, district, vehicleType, search) and fleet-wide KPI summaries (`totalOnboarding`, `pendingReview`, `pendingOnboarding`, `correctionsNeeded`, `activatedCount`). |
| `GET` | `/api/v1/admin/driver-onboarding/:id/documents` | `getOnboardingDocuments` | Detailed KYC inspection for a driver. Dynamically resolves presigned S3 URLs (`viewUrl`) for each document item, computes verification slot states, and returns live compliance progress (`approvedCount/6`). |
| `POST` | `/api/v1/admin/driver-onboarding/:id/submit` | `batchReviewOnboardingDocuments` | Atomically applies approve/reject decisions for document slots. Auto-promotes driver to `ACTIVE` when compliant; records `rejectionReason` when rejected. Guards against duplicate slots, invalid topologies, non-uploaded documents, and never activates `SUSPENDED` drivers. |

---

## 4. Key Architectural & Defensive Invariants Implemented

1. **Clean Architecture & Full Dot Notation**:
   - `validations/admin-drivers.validation.ts`: Zod `.strict()` validation with custom duplicate slot checking and topology verification.
   - `repositories/admin-drivers.repository.ts`: Encapsulated database access using `prisma.$transaction` for atomic document reviews and driver promotions.
   - `services/admin-drivers.service.ts`: Presigned S3 URL generation, document upload existence checking, and domain state machine transitions.
   - `controllers/admin-drivers.controller.ts`: Pure HTTP presentation mapping standard `{ status: "success", data: ... }` envelopes.
   - `routes/admin-drivers.routes.ts`: Mounted on `createAdminDriverOnboardingRouter` with RBAC guard and bot honeypot tarpits.

2. **Defensive Domain Invariants**:
   - **Upload Verification**: An admin cannot approve a KYC slot that has never been uploaded (`objectKey` missing or `PENDING_UPLOAD`). Throws `400 BAD_REQUEST`.
   - **Suspension Protection**: A `SUSPENDED` driver is never promoted to `ACTIVE` via batch document review. Only drivers in `PENDING_ONBOARDING` or `PENDING_REVIEW` are eligible for auto-activation.
   - **Duplicate Slot Rejection**: Request payloads containing duplicate reviews for the same slot (e.g. two `PAN` reviews) are rejected at the schema boundary with `400 VALIDATION_ERROR`.
   - **Topology Enforcement**: `PCC` and `PAN` must be `SINGLE`; `AADHAAR` and `DRIVING_LICENCE` must be `FRONT` or `BACK`.
   - **Mandatory Rejection Reasons**: Any slot marked `REJECTED` must provide a `rejectionReason` with at least 3 characters.
   - **Graceful Storage Degradation**: If S3 credentials fail or an object key is unavailable, `safeGetDownloadUrl` logs a warning and falls back to `viewUrl: null` without failing the request.

---

## 5. Frontend Integration & Developer Guide

- **Complete Frontend Developer Integration Guide**: [docs/api/driver-onboarding-desk-frontend-guide.md](../api/driver-onboarding-desk-frontend-guide.md)
  - Full TypeScript types for requests, responses, and error envelopes
  - State machine diagram of onboarding lifecycle
  - React Query v5 implementation examples for queries and mutations
  - Presigned S3 image preview guidelines with modal viewer
  - Form validation with Zod on the frontend
- **Frontend Components Updated**:
  - `admin-panel/src/Features/Drivers/Api/DriverEndpoints.ts`: Added `DOCUMENTS` and `SUBMIT_REVIEW` endpoints.
  - `admin-panel/src/Features/Drivers/Api/DriverApi.ts`: Implemented `getOnboardingDocuments(driverId)` and `submitBatchReview(payload)`.
  - `admin-panel/src/Features/Drivers/Hooks/UseDriverQueries.ts`: Added React Query hooks `useOnboardingDocuments` and `useSubmitBatchReview` with automatic cache invalidation.
  - `admin-panel/src/Features/Drivers/Components/DriverOnboardingDrawer.tsx`: Updated to fetch fresh documents with presigned S3 URLs on open.

---

## 6. Documentation Standards & Clean-Up

- **Postman JSON Removal**: All `.postman_collection.json` and `.postman_environment.json` files have been purged from the repository in compliance with the project rule that documentation must reside strictly in Markdown (`.md`) format under `docs/api/`.
- **Postman Cloud Account**: The live Postman collection on the team's Postman account (`c6622624-c07b-4dc4-b94d-159d0dbbab45` in workspace `ac3624e2-ba4e-4f54-8026-0829fcc09a3a`) was synchronized with the clean 3 endpoints.

---

## 7. Commits Included

- `95dd4a1`: `feat(admin): clean 3-api driver onboarding desk flow with document inspection and batch auto-activation`
- `a49eef3`: `docs(api): add frontend integration guide, test screenshot, and remove postman json files`
- `f343067`: `docs(pr): remove screenshot from PR doc per user request`
