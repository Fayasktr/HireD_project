# HireD Architectural Specification — Firebase Cloud Messaging (FCM) Real-Time Push Engine

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-010` |
| **Title** | Firebase Cloud Messaging (FCM) Real-Time Push Engine: Driver Dispatch Alerts & B2B Live Notifications |
| **Version** | `2.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Backend Engineers, Mobile Engineers, Frontend Engineers |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`backend/package.json`](../../backend/package.json), [`docs/architecture/b2b-fcm-realtime-notifications.md`](../architecture/b2b-fcm-realtime-notifications.md) |
| **Cross-References** | [`poc-overview-and-strategy.md`](./poc-overview-and-strategy.md), [`README.md`](./README.md) |

---

## 1. Architectural Rationale: Push-First Operational Responsiveness

Polling REST endpoints every few seconds from mobile handsets and corporate browser tabs wastes battery, saturates API workers, and delays time-critical dispatch alerts. HireD uses **Firebase Cloud Messaging (`firebase-admin` `^14.5.0`)** to deliver low-latency push notifications alongside persisted in-app notification records.

```mermaid
sequenceDiagram
    autonumber
    participant API as Backend Domain Service
    participant DB as PostgreSQL 18 (Notification)
    participant FCM as Firebase Admin SDK (FCM)
    participant Client as Driver App / B2B Portal

    API->>DB: Persist Notification record (atomic/auditable)
    API->>FCM: Dispatch push payload to registered device tokens
    FCM-->>Client: Deliver push notification (foreground/background)
    Client->>API: Fetch updated state or acknowledge notification
```

---

## 2. Key Engineering Invariants

1. **Best-Effort Push + Durable DB Record:** Notification rows are persisted in PostgreSQL so missed background pushes never cause lost operational alerts.
2. **Non-Blocking Dispatch:** FCM delivery failures are logged via Pino and never roll back core trip or order state transitions.
3. **Tenant & Role Scoping:** Device tokens are bound to authenticated `User` / `Company` / `Driver` identities; cross-tenant push fan-out is impossible.

---

## 3. Comparison: Short Polling vs. Firebase Cloud Messaging

| Dimension | Short Polling (`setInterval`) | Firebase Cloud Messaging (`firebase-admin`) |
| :--- | :--- | :--- |
| **Delivery Latency** | Bounded by polling interval (5–30s) | Sub-second push delivery |
| **Mobile Battery Impact** | High (periodic radio wakeups) | Low (OS-managed persistent push channel) |
| **Background Wakeup** | Fails when mobile app is backgrounded | Wakes Driver App cleanly for new trip dispatches |
