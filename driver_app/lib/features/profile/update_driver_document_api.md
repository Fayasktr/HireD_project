# Update driver document API

Hand-off for backend: **re-upload / update** a driver KYC document from
Profile after the driver taps **Update**, captures a new photo, and submits.

UI reference:

- `lib/features/profile/presentation/pages/update_document_screen.dart`
- Reuses onboarding upload plumbing today
  (`DocumentOnboardingController.uploadSingleDocument` →
  upload-url → S3 PUT → complete)

This doc is the **signed-in profile** contract. Same wire shape as onboarding
document upload, but under `/driver/me/documents/...` with the driver access
token (not the onboarding token).

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## Product behaviour (important)

1. Driver opens Documents → taps **Update** on a slot (typically
   `MISSING` or `REJECTED`; see `DriverDocument.canUpdate`).
2. Driver takes or picks a clear photo of that document side.
3. Driver taps **Submit / Update**.
4. App uploads the image to S3 via a **presigned URL**, then tells the
   backend the `objectKey`.
5. Backend stores the upload as a **pending replacement** and queues it for
   **admin review**.
6. App shows success: document was **sent**; driver must **wait for admin
   verification**.
7. The driver’s **live / approved** document is **not** replaced until an
   admin verifies and confirms the new file. Until then, keep showing the
   previous approved image (if any) and mark the slot as in review
   (`PENDING_REVIEW`).

Do **not** swap the approved document on upload alone.

---

## Client flow (3 steps)

```text
1) POST  .../documents/{type}/upload-url   →  { objectKey, uploadUrl, expiresAt }
2) PUT   <uploadUrl>                      →  binary image to S3 (not your API host)
3) POST  .../documents/{type}/complete    →  confirm objectKey; status → pending review
```

Repeat steps 1–3 once per side when both front and back are required
(Driving Licence, Aadhaar). PAN / PCC are typically a single side.

---

## Document types (`{type}` path segment)

Same enum as onboarding / `GET /driver/me/documents`:

| Path value | UI |
| --- | --- |
| `DRIVING_LICENCE` | Driving Licence |
| `AADHAAR` | Aadhaar |
| `PAN` | PAN |
| `PCC` | Police Clearance |

---

## Document sides

| API value | When |
| --- | --- |
| `FRONT` | Front of a two-sided document |
| `BACK` | Back of a two-sided document |
| omit / `SINGLE` | Single-sided docs (PAN, PCC); onboarding often omits `side` for these |

Profile checklist uses `SINGLE` | `FRONT` | `BACK`
(`DriverDocumentSide`).

---

## 1. Request a private upload URL

```http
POST /api/v1/driver/me/documents/{type}/upload-url
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

### Request body

```json
{
  "contentType": "image/jpeg",
  "side": "FRONT"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `contentType` | Yes | string | `image/jpeg` or `image/png` |
| `side` | Conditional | string | `FRONT` / `BACK` when the slot is two-sided. Omit for single-sided types if that matches onboarding. |

### Success response (needed by the app)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "objectKey": "drivers/{driverId}/documents/DRIVING_LICENCE/FRONT/uuid.jpg",
    "uploadUrl": "https://s3.amazonaws.com/...",
    "expiresAt": "2026-10-23T10:15:00.000Z"
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `objectKey` | string | Key the app must send back on **complete** |
| `uploadUrl` | string | Presigned S3 URL; app `PUT`s the file here |
| `expiresAt` | string \| null | ISO expiry of the presigned URL |

Matches `UploadUrlResult` / onboarding upload-url parsing.

---

## 2. Upload the file to S3 (not your app server)

```http
PUT <uploadUrl from step 1>
Content-Type: image/jpeg
```

Body: raw image bytes (same `contentType` as requested).

- App streams the file; do not require multipart to your API.
- On non-2xx from S3, app shows upload failure and does **not** call complete.

---

## 3. Confirm upload (submit for admin verification)

```http
POST /api/v1/driver/me/documents/{type}/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

### Request body

```json
{
  "objectKey": "drivers/{driverId}/documents/DRIVING_LICENCE/FRONT/uuid.jpg",
  "originalFileName": "IMG_1234.jpg",
  "contentType": "image/jpeg",
  "sizeBytes": 245760,
  "side": "FRONT"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `objectKey` | Yes | string | Exact key from upload-url |
| `originalFileName` | Yes | string | Device file name |
| `contentType` | Yes | string | `image/jpeg` or `image/png` |
| `sizeBytes` | Yes | number | Positive; app typically caps around 10 MiB after compress |
| `side` | Conditional | string | Same side used in upload-url when applicable |

### What the backend should do on complete

1. Validate the `objectKey` belongs to this driver and type/side.
2. Store the new file as a **pending** document update (do not promote to
   approved yet).
3. Set checklist status for that slot:
   - first upload of the slot → `UPLOADED` (onboarding) or `PENDING_REVIEW`
     (authenticated `/driver/me` path);
   - re-upload of an existing slot → **`RE_UPLOADED`** (clears prior review
     outcome). Admin pending counts treat `RE_UPLOADED` like awaiting review.
4. Notify / queue admin verification.
5. Return success so the app can show: submitted; wait for admin.

### Success response (app messaging)

```json
{
  "success": true,
  "message": "Document submitted successfully. Please wait for admin verification.",
  "data": {
    "documentType": "DRIVING_LICENCE",
    "side": "FRONT",
    "status": "PENDING_REVIEW"
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

`data` is optional for the Flutter client if `success` + `message` are clear.
Including `status: "PENDING_REVIEW"` helps the UI refresh without guessing.

Suggested snackbar / copy direction (product):

> Document sent successfully. Waiting for admin verification.

---

## After admin verifies

| Admin action | Backend effect |
| --- | --- |
| Approve | Promote pending file to the live document; status → `APPROVED`; clear rejection reason |
| Reject | Keep previous approved file (if any); status → `REJECTED`; set `rejectionReason` for the app |

`GET /driver/me/documents` (and by-type) must reflect these statuses so Profile
Documents and Update screens stay correct.

---

## Relation to onboarding APIs

Onboarding already has:

```text
POST /driver-onboarding/documents/{type}/upload-url
POST /driver-onboarding/documents/{type}/complete
```

Profile update should reuse the **same request/response field names**. Prefer
dedicated `/driver/me/documents/{type}/...` routes with access-token auth so
post-onboarding updates go through the pending-review path described above
(instead of silently treating them as first-time onboarding uploads).

---

## Client source

| Step | App |
| --- | --- |
| Update entry | Profile documents / checklist → `UpdateDocumentScreen` |
| Capture | `ImageSourceSheet` + document slot |
| Upload orchestration | Same sequence as `document_onboarding_repository_impl` (upload-url → S3 → complete) |
| Types / sides | `DriverDocumentType`, `DriverDocumentSide` / `DocumentSide` |

Related read APIs (already exist): `GET /driver/me/documents`,
`GET /driver/me/documents/{type}`.
