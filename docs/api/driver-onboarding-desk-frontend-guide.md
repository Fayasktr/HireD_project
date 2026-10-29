# Driver Onboarding Desk Frontend Guide

See the [current onboarding API contract](./admin-driver-onboarding-desk.md) for complete request/response examples, allowed values, document IDs, bank review, signed image URLs, nullability, and errors.

1. Authenticate as `SUPER_ADMIN`, `ADMIN`, or `FINANCE_ADMIN`. Dispatcher access is denied.
2. Load `GET /api/v1/admin/driver-onboarding`; `data.items` and `data.drivers` are equivalent list aliases.
3. Open `GET /api/v1/admin/driver-onboarding/:id/documents` for complete details, bank account information, KYC documents, and the passbook. The path ID is the driver ID.
4. Identify documents by `data.documents[].id` or `data.bankDocument.id`, and render their signed `viewUrl`. Refetch detail if a URL expires. Null URLs mean no usable viewing URL is currently available.
5. Send KYC slot decisions to `POST /api/v1/admin/driver-onboarding/:id/submit`, using `documentType` and `side` for each decision.
6. Send passbook approval/rejection to `PATCH /api/v1/admin/driver-onboarding/:id/bank-document`.
7. Rejection requires a 3–1000 character reason. Refresh after review to obtain current status and URLs. On HTTP 409, refresh before retrying.

Onboarding driver responses omit legacy vehicle type, plate/number, and model fields. The general driver directory has its own contract. Bank passbook review does not directly activate or suspend a driver; the six-slot KYC activation workflow retains its existing behavior.
