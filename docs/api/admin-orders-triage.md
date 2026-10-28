# Admin order list

`GET /api/v1/admin/orders/triage?page=1&limit=10` lists orders across all statuses and sources, including orders with an assigned or active trip. The response uses `data.items` and `data.pagination`, and `pagination.total` counts all matching orders before pagination.

The optional `status` query parameter filters the list to one status. The existing `ALL_TRIAGE` value and an omitted `status` both return all statuses. Other supported filters are `companyId`, `vehicleNeeded`, `date`, and `search`; `sort` controls scheduled-time order.

An order without a scheduled date, such as an incomplete draft, returns `scheduledAt: null` and `slaBadge: null`.

Use `fromDate` and `toDate` (`YYYY-MM-DD`) to filter the scheduled date range. Both bounds are inclusive and interpreted in UTC; either bound can be supplied alone. `toDate` must be on or after `fromDate`. If `date` is also supplied, both filters apply. Rows and `pagination.total` use the same filters.

```http
GET /api/v1/admin/orders/triage?page=1&limit=20&fromDate=2026-10-01&toDate=2026-10-28
```
