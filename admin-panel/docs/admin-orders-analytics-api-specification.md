# Admin Orders Analytics API Specification

> **Target Audience:** Backend Systems Engineers & API Architects  
> **Module:** Admin Operations & Fleet Logistics (`/api/v1/admin/orders`)  
> **Status:** Production Specification (Compliant with Frontend Consumer `admin-panel`)  
> **Standard:** RESTful JSON Envelopes • OWASP ASVS v4.0 • Zero-Trust Role Guards

---

## 1. Executive Summary

The Admin Orders Inbox requires an aggregated analytics endpoint to feed the interactive **Recharts Order Trends Area Chart** and **Embedded KPI Metrics Cards**. 

The chart visualizes order volume distributions classified into three core lifecycle streams across customizable timeframes:
1. **Pending Orders:** Orders received from corporate clients requiring operator triage, fare adjustment, or dispatch approval.
2. **Confirmed Orders:** Orders approved and/or assigned to active fleet drivers awaiting delivery completion.
3. **Completed Orders:** Orders successfully delivered to drop destinations with validated OTP tokens.

---

## 2. Endpoint Definition

### HTTP Route
```http
GET /api/v1/admin/orders/analytics
```

### Authentication & Authorization
- **Security Scheme:** Cryptographic Bearer Token (`Authorization: Bearer <JWT>`) or HttpOnly Session Cookie.
- **Required Roles:** `SUPER_ADMIN`, `OPERATIONS_ADMIN`, or `DISPATCHER`.
- **Fail-Closed Policy:** Reject unauthenticated requests with `401 Unauthorized`. Reject insufficient permissions with `403 Forbidden`.

---

## 3. Request Parameters

This endpoint is a `GET` query. **No request body payload is accepted.**

### Query Parameters

| Parameter | Type | Required | Default | Allowed Values | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `timeframe` | `string` | **No** | `WEEK` | `DAY`, `WEEK`, `MONTH`, `YEAR` | Time bucket resolution and aggregate window span. |
| `companyId` | `string` (UUID) | **No** | *All* | Valid Company UUID | Filter order metrics to a specific corporate account. |
| `startDate` | `string` (ISO-8601)| **No** | *Computed* | e.g. `2026-10-01T00:00:00.000Z` | Custom range lower bound override. |
| `endDate` | `string` (ISO-8601)| **No** | *Computed* | e.g. `2026-10-28T23:59:59.999Z` | Custom range upper bound override. |

### Timeframe Semantics & Bucket Granularity

| Timeframe | Lookback Window | Bucket Grouping (`DATE_TRUNC`) | Expected Data Points | Example Labels |
| :--- | :--- | :--- | :--- | :--- |
| `DAY` | Last 24 Hours | 3-Hour Interval / Hourly | 8 buckets (every 3h) or 24 buckets | `"00:00"`, `"03:00"`, `"06:00"`, `"09:00"`, ... |
| `WEEK` | Current Rolling 7 Days | 1-Day Interval (`day`) | 7 buckets (Mon – Sun) | `"Mon"`, `"Tue"`, `"Wed"`, `"Thu"`, `"Fri"`, `"Sat"`, `"Sun"` |
| `MONTH` | Current Rolling 30 Days | 5-Day / Weekly Interval | 4 – 6 buckets | `"Oct 01"`, `"Oct 07"`, `"Oct 14"`, `"Oct 21"`, `"Oct 28"` |
| `YEAR` | Current Rolling 12 Months | 1-Month Interval (`month`) | 12 buckets (Jan – Dec) | `"Jan"`, `"Feb"`, `"Mar"`, ... `"Dec"` |

---

## 4. Response Specifications

### Success Response (`200 OK`)

The response MUST strictly adhere to the standard JSON envelope format:

```json
{
  "status": "success",
  "data": {
    "timeframe": "WEEK",
    "summary": {
      "totalOrders": 142,
      "pendingOrders": 18,
      "confirmedOrders": 52,
      "completedOrders": 72,
      "fulfillmentRate": 87.3,
      "trendPercentage": 14.2,
      "peakPeriod": {
        "label": "Thu",
        "count": 31
      }
    },
    "points": [
      {
        "label": "Mon",
        "timestamp": "2026-10-21T00:00:00.000Z",
        "pending": 2,
        "confirmed": 6,
        "completed": 10,
        "total": 18
      },
      {
        "label": "Tue",
        "timestamp": "2026-10-22T00:00:00.000Z",
        "pending": 3,
        "confirmed": 8,
        "completed": 9,
        "total": 20
      },
      {
        "label": "Wed",
        "timestamp": "2026-10-23T00:00:00.000Z",
        "pending": 1,
        "confirmed": 7,
        "completed": 12,
        "total": 20
      },
      {
        "label": "Thu",
        "timestamp": "2026-10-24T00:00:00.000Z",
        "pending": 5,
        "confirmed": 11,
        "completed": 15,
        "total": 31
      },
      {
        "label": "Fri",
        "timestamp": "2026-10-25T00:00:00.000Z",
        "pending": 4,
        "confirmed": 9,
        "completed": 13,
        "total": 26
      },
      {
        "label": "Sat",
        "timestamp": "2026-10-26T00:00:00.000Z",
        "pending": 2,
        "confirmed": 6,
        "completed": 8,
        "total": 16
      },
      {
        "label": "Sun",
        "timestamp": "2026-10-27T00:00:00.000Z",
        "pending": 1,
        "confirmed": 5,
        "completed": 5,
        "total": 11
      }
    ]
  }
}
```

---

## 5. Schema Field Definitions & Business Logic

### `data.summary` Object

| Field | Type | Unit / Range | Calculation Logic |
| :--- | :--- | :--- | :--- |
| `totalOrders` | `number` (integer) | $\ge 0$ | Total orders created in the window: $\sum(\text{pending} + \text{confirmed} + \text{completed})$. |
| `pendingOrders` | `number` (integer) | $\ge 0$ | Count of orders where `status = 'RECEIVED'`. |
| `confirmedOrders` | `number` (integer) | $\ge 0$ | Count of orders where `status IN ('ACCEPTED', 'ASSIGNED')`. |
| `completedOrders` | `number` (integer) | $\ge 0$ | Count of orders where `status = 'DELIVERED'` (or order trip completed). |
| `fulfillmentRate` | `number` (float) | $0.0 - 100.0\%$ | Completed / (Confirmed + Completed) or Completed / Total: $\frac{\text{completed}}{\max(\text{confirmed} + \text{completed}, 1)} \times 100$. |
| `trendPercentage` | `number` (float) | Signed % | Period-over-period delta: $\frac{\text{total}_{\text{current}} - \text{total}_{\text{preceding}}}{\max(\text{total}_{\text{preceding}}, 1)} \times 100$. |
| `peakPeriod.label` | `string` | — | Label of bucket with highest order count (e.g. `"Thu"` or `"15:00"`). |
| `peakPeriod.count` | `number` (integer) | $\ge 0$ | Order count during that peak bucket. |

### `data.points[]` Array Item

| Field | Type | Description |
| :--- | :--- | :--- |
| `label` | `string` | Human-readable axis label (e.g., `"Mon"`, `"12:00"`, `"Oct 24"`). |
| `timestamp` | `string` (ISO-8601) | Exact bucket start timestamp (UTC). |
| `pending` | `number` (integer) | Count of orders in `RECEIVED` state within this bucket. |
| `confirmed` | `number` (integer) | Count of orders in `ACCEPTED` or `ASSIGNED` state within this bucket. |
| `completed` | `number` (integer) | Count of orders in `DELIVERED` state within this bucket. |
| `total` | `number` (integer) | Total orders in bucket: `pending + confirmed + completed`. |

---

## 6. Error Responses

### 400 Bad Request (Invalid Timeframe Parameter)
```json
{
  "status": "error",
  "message": "Invalid timeframe parameter. Supported values: 'DAY', 'WEEK', 'MONTH', 'YEAR'.",
  "code": "INVALID_QUERY_PARAMETER",
  "details": [
    {
      "field": "timeframe",
      "issue": "Expected 'DAY' | 'WEEK' | 'MONTH' | 'YEAR', received 'DECADE'"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "status": "error",
  "message": "Authentication token missing or invalid",
  "code": "UNAUTHORIZED",
  "details": null
}
```

### 403 Forbidden
```json
{
  "status": "error",
  "message": "Access denied: Administrator privileges required",
  "code": "FORBIDDEN",
  "details": null
}
```

---

## 7. Backend Implementation Reference (Prisma ORM & PostgreSQL)

### Status Mapping
Ensure state mapping accurately categorizes the database order enum:

```typescript
export const ORDER_ANALYTICS_STATUS_MAP = {
  PENDING: ['RECEIVED'],
  CONFIRMED: ['ACCEPTED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'],
  COMPLETED: ['DELIVERED'],
  CANCELLED: ['CANCELLED', 'REJECTED']
} as const
```

### Recommended PostgreSQL Aggregation Query
```sql
SELECT
  DATE_TRUNC(:bucketInterval, o."createdAt") AS bucket_time,
  COUNT(*) FILTER (WHERE o.status = 'RECEIVED') AS pending_count,
  COUNT(*) FILTER (WHERE o.status IN ('ACCEPTED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT')) AS confirmed_count,
  COUNT(*) FILTER (WHERE o.status = 'DELIVERED') AS completed_count,
  COUNT(*) AS total_count
FROM "Order" o
WHERE o."createdAt" >= :startDate AND o."createdAt" <= :endDate
  AND (:companyId::uuid IS NULL OR o."companyId" = :companyId::uuid)
GROUP BY bucket_time
ORDER BY bucket_time ASC;
```

---

## 8. TypeScript Contract (Shared with Frontend)

Frontend definition is located at:
[`admin-panel/src/Features/Orders/Types/analytics.types.ts`](file:///Users/vk/VK%20Office/Brototype/Buildathon-Hire%20D/CodeCrew/admin-panel/src/Features/Orders/Types/analytics.types.ts)

```typescript
export type OrderAnalyticsTimeframe = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'

export interface OrderAnalyticsPoint {
  label: string
  timestamp: string
  pending: number
  confirmed: number
  completed: number
  total: number
}

export interface OrderAnalyticsSummary {
  totalOrders: number
  pendingOrders: number
  confirmedOrders: number
  completedOrders: number
  fulfillmentRate: number
  trendPercentage: number
  peakPeriod: {
    label: string
    count: number
  }
}

export interface OrderAnalyticsResponse {
  timeframe: OrderAnalyticsTimeframe
  summary: OrderAnalyticsSummary
  points: OrderAnalyticsPoint[]
}
```
