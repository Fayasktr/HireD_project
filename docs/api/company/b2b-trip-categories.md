# B2B Corporate Portal — Section 4.8 Trip Categories API Specification

> [!NOTE]
> **Domain:** B2B Corporate Client Portal (`b2b-portal`)  
> **PRD Scope:** Section 4.8 (`FR-801`–`FR-804`, `FR-820`, `FR-824`, `FR-830`), `FR-1009`, `FR-1101`  
> **Authentication:** `Authorization: Bearer <companyAccessToken>` (`CompanyBearerAuth`)  
> **Base Path:** `/api/v1/company/trip-requests`

---

## 1. Overview & Compatibility Mode

This specification documents the request/response payloads, validation contracts, and status semantics used by the B2B Portal **Trip Categories** feature across:
- `DELIVERY` (`FR-801`)
- `RETURN` (`FR-802`)
- `VEHICLE_CHANGE` (`FR-803`)
- `OTHER_WORKS` (`FR-804`, `FR-824`)

### Backend Compatibility Flag (`USE_NATIVE_CATEGORY_FIELDS`)
In `b2b-portal/src/services/tripRequestService.ts`, `USE_NATIVE_CATEGORY_FIELDS` controls wire serialization:
- **Current Default (`false`):** Encodes structured category metadata as a compact JSON prefix inside `note` (for orders) or `notes` (for drafts) using `[TRIP_CATEGORY_V1:{...}]` so live bookings and drafts pass the current `develop` backend schema (`POST /api/v1/company/trip-requests` and `/drafts`) with zero `400 VALIDATION_ERROR` failures.
- **Target Native Mode (`true`):** Once the backend deploys native Section 4.8 columns (`category`, `secondaryVehicleId`, `workType`, `otpRequired`, `yardRuleRequired`, `customChecklistConfig`), flipping `USE_NATIVE_CATEGORY_FIELDS = true` switches the client directly to top-level fields.
- **Read Hydration (`parseTripCategoryFromApiData`):** Always prefers native backend fields (`category`, `secondaryVehicle`, `workType`, `otpRequired`, `yardRuleRequired`, `customChecklistConfig`) when present and falls back to `[TRIP_CATEGORY_V1:...]` seamlessly.

---

## 2. Endpoints Used

| Method | Endpoint | Purpose | Client Method (`tripRequestService.ts`) |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/company/trip-requests` | Create categorized B2B order | `createTripRequestApi` |
| `PUT` | `/api/v1/company/trip-requests/:id` | Edit pre-start order preserving category | `updateTripRequestApi` |
| `GET` | `/api/v1/company/trip-requests` | List orders (`HELD_FOR_CREDIT_APPROVAL` supported) | `getTripRequestsApi` |
| `GET` | `/api/v1/company/trip-requests/:id` | Retrieve order details & category metadata | `getTripRequestByIdApi` |
| `POST` | `/api/v1/company/trip-requests/drafts` | Save categorized draft order | `createDraftTripRequestApi` |
| `PUT` | `/api/v1/company/trip-requests/drafts/:id` | Update categorized draft order | `updateDraftTripRequestApi` |
| `POST` | `/api/v1/company/trip-requests/drafts/:id/submit` | Promote draft to live order | `submitDraftTripRequestApi` |

---

## 3. Category Schemas & Invariants

| Category | Route Semantics | Early Arrival Rule | Closure OTP | Special Requirements |
| :--- | :--- | :--- | :--- | :--- |
| `DELIVERY` | Partner Yard Pickup → Customer Delivery Destination | Partner Yard (`true`) | 6-digit Receiver OTP (`true`) | Primary `vehicleId` required |
| `RETURN` | Customer Collection Point → Partner Return Yard | Collection Point (`true`) | 6-digit Yard Receiver OTP (`true`) | `contactName` / `contactPhone` represent Yard Receiver |
| `VEHICLE_CHANGE` | Handover Pickup → Swap Destination | Partner Yard (`true`) | 6-digit Receiver OTP (`true`) | Distinct `secondaryVehicleId !== vehicleId`; requires `>= 2` fleet vehicles |
| `OTHER_WORKS` | Service Pickup → Work / Service Destination | Optional (`yardRuleRequired`, default `false`) | Optional (`otpRequired`, default `false`) | `workType` (`2–120` chars) required; optional up to `12` checklist items (`label` max `120` chars) |

> [!IMPORTANT]
> **Phone Number Format Rule:** When `contactPhone` is provided, spaces, hyphens, and parentheses are normalized before submission and validated against international E.164 format (`^\+[1-9]\d{6,14}$`, e.g., `+919845011223`) matching backend `phoneSchema`.

---

## 4. Request & Response Examples

### 4.1 Create Order (`POST /api/v1/company/trip-requests`) — `OTHER_WORKS` (Current Wire Format)

```json
{
  "tripType": "POINT_TO_POINT",
  "pickupAddress": "Kakkanad Yard Gate 1",
  "pickupLatitude": 10.0104,
  "pickupLongitude": 76.3639,
  "dropAddress": "Authorized Service Center, Edappally",
  "dropLatitude": 10.0284,
  "dropLongitude": 76.3079,
  "distance": 12.4,
  "eta": 32,
  "date": "2026-12-01",
  "time": "14:30",
  "vehicleId": "11111111-1111-4111-8111-111111111111",
  "draft": false,
  "contactName": "Service Advisor Nair",
  "contactPhone": "+919845011223",
  "note": "[TRIP_CATEGORY_V1:{\"category\":\"OTHER_WORKS\",\"workType\":\"Workshop Service\",\"otpRequired\":false,\"yardRuleRequired\":true,\"checklist\":[{\"label\":\"Collect job card photo\",\"required\":false}]}]\nCall advisor on arrival."
}
```

### 4.2 Create Order (`POST /api/v1/company/trip-requests`) — `VEHICLE_CHANGE`

```json
{
  "tripType": "POINT_TO_POINT",
  "pickupAddress": "Infopark Gate 2",
  "pickupLatitude": 10.0104,
  "pickupLongitude": 76.3639,
  "dropAddress": "Kakkanad Service Hub",
  "dropLatitude": 10.0075,
  "dropLongitude": 76.3712,
  "distance": 3.2,
  "eta": 14,
  "date": "2026-12-01",
  "time": "16:00",
  "vehicleId": "11111111-1111-4111-8111-111111111111",
  "draft": false,
  "note": "[TRIP_CATEGORY_V1:{\"category\":\"VEHICLE_CHANGE\",\"secondaryVehicleId\":\"22222222-2222-4222-8222-222222222222\",\"secondaryVehicleLabel\":\"Honda City (KL-01-BB-2222)\"}]"
}
```

### 4.3 Success Response (`201 Created`) — Standard vs Credit Hold (`FR-1009`)

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Trip request held for credit approval.",
  "data": {
    "tripRequest": {
      "id": "ord-hold-1",
      "code": "ORD-5009",
      "status": "HELD_FOR_CREDIT_APPROVAL",
      "source": "B2B_PORTAL",
      "companyId": "cmp-1",
      "tripType": "POINT_TO_POINT",
      "pickupAddress": "Infopark Gate 2",
      "dropAddress": "Kakkanad Service Hub",
      "vehicleId": "11111111-1111-4111-8111-111111111111",
      "vehicleType": "suv",
      "notes": "[TRIP_CATEGORY_V1:{\"category\":\"VEHICLE_CHANGE\",\"secondaryVehicleId\":\"22222222-2222-4222-8222-222222222222\",\"secondaryVehicleLabel\":\"Honda City (KL-01-BB-2222)\"}]",
      "createdAt": "2026-11-26T00:00:00.000Z",
      "updatedAt": "2026-11-26T00:00:00.000Z"
    }
  }
}
```

---

## 5. Error Codes

| HTTP Status | Code / Condition | UI Behavior |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` (e.g. `contactPhone`, `note` > 2000 chars, past schedule) | Maps `details[].field` inline onto form fields (`pickupLocation`, `destinationLocation`, `pickupDate`, `pickupTime`, `tripNotes`, `vehicleId`, `contactPhone`). |
| `401` | `UNAUTHORIZED` / session expired | Handled by token refresh / session expiration flow. |
| `403` | `ACCOUNT_SUSPENDED` | Triggers corporate account suspension modal/logout flow. |
| `409` | `VEHICLE_UNAVAILABLE` | Highlights primary vehicle field conflict inline. |


---

## 6. Work Type Templates (`GET /api/v1/company/work-type-templates`)

Returns active `OTHER_WORKS` templates configured by platform staff (with `name`, `description`, `checklistItems`, `otpRequired`, `yardRuleRequired`) so the B2B booking wizard can prefill checklists and rules.

- **Auth:** `CompanyBearerAuth`
