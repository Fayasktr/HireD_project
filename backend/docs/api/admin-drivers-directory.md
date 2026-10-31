# Admin driver directory

`GET /api/v1/admin/drivers` returns a `drivers` array and pagination metadata. It does not return an `items` array.

The directory includes only drivers with `ACTIVE` status whose seven onboarding document slots (including passbook) are present and approved. Every stored driver document must also be approved. The eligibility filter is applied before pagination and counting. A status filter that requests a different status therefore returns no drivers. The separate onboarding queue is unaffected.
