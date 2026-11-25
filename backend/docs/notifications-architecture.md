# Notifications Subsystem Architecture & Test Isolation

## Overview

The unified notifications module (`backend/src/modules/notifications/`) manages persistent in-app notifications (`notifications` table) and Firebase Cloud Messaging (FCM) multicast push alerts across three actors:

- **Drivers**: `/api/v1/driver/notifications`
- **Companies**: `/api/v1/company/notifications`
- **Staff / Admins**: `/api/v1/staff/notifications`

---

## Role-Based Access Control (RBAC) & Tenant Isolation

Each surface is mounted with its dedicated authentication and RBAC guard in `notification.routes.ts`:

| Surface | Base Path | Middleware Guard | Permitted Roles | Scope Enforcement |
|---|---|---|---|---|
| **Driver App** | `/api/v1/driver/notifications` | `createDriverAccessTokenMiddleware()` | `DRIVER` | Scoped to `res.locals.driverId` |
| **B2B Portal** | `/api/v1/company/notifications` | `createCompanyAuthMiddleware()` | `COMPANY` | Scoped to `res.locals.companyId` |
| **Staff Panel** | `/api/v1/staff/notifications` | `authenticateAdmin()` (`STAFF_ROLE_GROUPS.ALL`) | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD` | Scoped to `res.locals.user.sub` by default; global filters via `?all=true`, `?driverId=`, `?companyId=` |

- Unauthenticated calls return `401 Unauthorized`.
- Calls to `/api/v1/staff/notifications` with a role outside `ALL_STAFF_ROLES` return `403 Forbidden`.
- Cross-actor `PATCH /:id/read` requests fail closed with `404 Not Found`.

---

## Module Structure

```text
backend/src/modules/notifications/
├── types/notification.types.ts                # DTOs, INotificationRepository, INotificationService
├── validations/notification.validation.ts     # Zod query & param schemas (.strict())
├── repositories/driver-device.repository.ts   # IDriverDeviceRepository & PrismaDriverDeviceRepository
├── repositories/notification.repository.ts    # PrismaNotificationRepository
├── services/notification.service.ts           # NotificationService, notificationService, noopNotificationService
├── controllers/notification.controller.ts     # NotificationController
├── routes/notification.routes.ts              # Driver, Company, and Staff routers
└── index.ts                                   # createNotificationModule() composition root
```

---

## Dependency Inversion & In-Memory Test Isolation

### Why Test Isolation Is Required

Domain services such as `AdminDriversService` and `AdminOrdersService` trigger fire-and-forget driver notifications (`void this.notificationService.sendToDriver(...)`) on status transitions, KYC reviews, suspensions, and trip assignments/reassignments.

In unit and route-integration tests, those services are typically instantiated with in-memory repositories (`InMemoryAdminDriversRepository` or `InMemoryAdminOrdersRepository`) where driver UUIDs exist only in memory and not in PostgreSQL. If `AdminDriversService` or `AdminOrdersService` defaulted unconditionally to the database-backed `notificationService` singleton, `PrismaNotificationRepository.create()` would attempt to insert a `notifications` row with an in-memory `driver_id`, triggering a PostgreSQL foreign key constraint error:

```text
Foreign key constraint violated: notifications_driver_id_fkey (index)
```

### Wiring Rules

1. **`AdminDriversService` & `createAdminDriversModule`** (`backend/src/modules/admin-drivers/`):
   - Uses an explicitly injected `notificationService` when provided.
   - Defaults to `notificationService` (Prisma + FCM) when `repository instanceof PrismaAdminDriversRepository`.
   - Defaults to `noopNotificationService` when `repository` is an in-memory or non-Prisma implementation.

2. **`AdminOrdersService` & `createAdminOrdersModule`** (`backend/src/modules/admin-orders/`):
   - Uses an explicitly injected `notificationService` when provided.
   - Defaults to `notificationService` (Prisma + FCM) when `repo instanceof PrismaAdminOrdersRepository`.
   - Defaults to `noopNotificationService` when `repo` is an in-memory or non-Prisma implementation.

3. **`NotificationService` Constructor**:
   - When constructed with a `PrismaDriverDeviceRepository` (or default arguments), defaults its notification store to `PrismaNotificationRepository`.
   - When constructed with a mock/in-memory `IDriverDeviceRepository` and no `INotificationRepository` (such as the 2-argument `new NotificationService(mockDeviceRepo, mockMessaging)` overload), defaults its notification store to `noopNotificationRepository`.
