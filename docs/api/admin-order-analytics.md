# Admin Dashboard & Orders Analytics API

Exposes high-performance time-series order volume metrics and status distribution for Recharts-powered graphs and KPI cards on the Admin Dashboard and Operational Reports.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/dashboard/analytics` | Dedicated dashboard endpoint for order trends chart |
| `GET` | `/api/v1/admin/dashboard/order-trends` | Semantic alias for order trends visualization |
| `GET` | `/api/v1/admin/dashboard/order-analytics` | Semantic alias for dashboard analytics |
| `GET` | `/api/v1/admin/orders/analytics` | Core admin orders analytics endpoint |

---

## Authentication & RBAC

All endpoints require an Admin Bearer token in the `Authorization` header:
```http
Authorization: Bearer <admin-jwt-token>
```

- **Permitted Roles:** `SUPER_ADMIN`, `ADMIN` (Operations Admin), `OPERATIONS_ADMIN`, `DISPATCHER`.
- **401 Unauthorized:** Missing, expired, or cryptographically invalid token (`AUTH_TOKEN_MISSING` / `UNAUTHORIZED`).
- **403 Forbidden:** Valid token belonging to non-administrative role (e.g. `DRIVER`, `COMPANY`).

---

## Query Parameters

| Parameter | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `timeframe` | `string` | No | `WEEK` | Time horizon: `DAY`, `WEEK`, `MONTH`, `YEAR` (case-insensitive: accepts `day`, `week`, etc.). |
| `startDate` | `string` | No | Derived | Inclusive start timestamp (ISO-8601 or `YYYY-MM-DD`). |
| `endDate` | `string` | No | Derived | Inclusive end timestamp (ISO-8601 or `YYYY-MM-DD`). |
| `companyId` | `UUID` | No | None | Optional filter to isolate metrics to a specific client company. |

### Timeframe Granularities & Continuous Buckets

| Timeframe | Window Duration | Continuous Bucket Granularity | Bucket Labels |
| --- | --- | --- | --- |
| `DAY` | 24 Hours (current day / UTC date) | 1 Hour (24 continuous buckets) | `00:00`, `01:00`, ..., `23:00` |
| `WEEK` | Rolling 7 Days (or current week) | 1 Day (7 continuous buckets) | Weekday/Date (e.g. `Mon`, `Tue` or `Oct 25`) |
| `MONTH` | 30 Days / Current Month | 1 Day (28–31 continuous buckets) | Day of month (e.g. `1`, `2`, ..., `31`) |
| `YEAR` | 12 Calendar Months | 1 Month (12 continuous buckets) | `Jan`, `Feb`, `Mar`, ..., `Dec` |

*Note: All slots in the selected time window are guaranteed to be present with zero counts (`0`) when no orders exist in that slot.*

---

## Success Response Structure (`200 OK`)

```json
{
  "status": "success",
  "data": {
    "timeframe": "DAY",
    "summary": {
      "totalOrders": 120,
      "completedOrders": 96,
      "rejectedOrders": 14,
      "cancelledOrders": 10,
      "pendingOrders": 0,
      "confirmedOrders": 0,
      "fulfillmentRate": 80.0,
      "rejectionRate": 11.7,
      "cancellationRate": 8.3,
      "trendPercentage": 5.4,
      "peakPeriod": {
        "label": "14:00",
        "count": 22
      }
    },
    "points": [
      {
        "label": "00:00",
        "timestamp": "2026-10-29T00:00:00.000Z",
        "completed": 2,
        "rejected": 0,
        "cancelled": 0,
        "pending": 0,
        "confirmed": 0,
        "total": 2
      },
      {
        "label": "14:00",
        "timestamp": "2026-10-29T14:00:00.000Z",
        "completed": 16,
        "rejected": 4,
        "cancelled": 2,
        "pending": 0,
        "confirmed": 0,
        "total": 22
      }
    ]
  }
}
```

---

## Status Mapping & Calculation Rules

The backend maps database order statuses into analytics dimensions:
- **`completed`**: `status = 'COMPLETED'`
- **`rejected`**: `status = 'REJECTED'`
- **`cancelled`**: `status = 'CANCELLED'`
- **`pending`**: `status = 'RECEIVED'`
- **`confirmed`**: `status IN ('ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING')`
- **`total`**: `completed + rejected + cancelled + pending + confirmed`

### KPI Rates:
- **`fulfillmentRate`**: `(completed / totalOrders) * 100` (rounded to 1 decimal place; `0.0` if `totalOrders == 0`)
- **`rejectionRate`**: `(rejected / totalOrders) * 100` (rounded to 1 decimal place; `0.0` if `totalOrders == 0`)
- **`cancellationRate`**: `(cancelled / totalOrders) * 100` (rounded to 1 decimal place; `0.0` if `totalOrders == 0`)

---

## Frontend Recharts Integration Guide

In React with Recharts, pass `data.points` directly into your chart component:

```tsx
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

interface OrderAnalyticsPoint {
  label: string;
  completed: number;
  rejected: number;
  cancelled: number;
  total: number;
}

export const DashboardOrderTrendsChart = ({ points }: { points: OrderAnalyticsPoint[] }) => {
  return (
    <div style={{ width: '100%', height: 320 }}>
      <ResponsiveContainer>
        <AreaChart data={points} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
            </linearGradient>
            <linearGradient id="colorRejected" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0}/>
            </linearGradient>
            <linearGradient id="colorCancelled" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="label" stroke="#94a3b8" />
          <YAxis stroke="#94a3b8" />
          <Tooltip />
          <Legend />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#10b981"
            fillOpacity={1}
            fill="url(#colorCompleted)"
          />
          <Area
            type="monotone"
            dataKey="rejected"
            name="Rejected"
            stroke="#ef4444"
            fillOpacity={1}
            fill="url(#colorRejected)"
          />
          <Area
            type="monotone"
            dataKey="cancelled"
            name="Cancelled"
            stroke="#f59e0b"
            fillOpacity={1}
            fill="url(#colorCancelled)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
```
