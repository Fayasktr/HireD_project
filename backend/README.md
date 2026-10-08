# HireD Backend — Modular Monolith Architecture Foundation

## Overview
This backend service powers the **HireD** enterprise logistics and fleet management platform. It is engineered with a **Modular Monolith** pattern strictly adhering to **Clean Architecture**, **MVCS (Model-View/Route-Controller-Service)**, and the **Repository Pattern** with **SOLID Principles**, using **Express.js**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

---

## Architectural Principles & Layered Boundaries

```
src/
├── config/                # Centralized, Zod-Validated Environment Configuration
│   ├── env.config.ts
│   └── database.config.ts
│
├── shared/                # Cross-Cutting Infrastructure & Kernel (0% domain business logic)
│   ├── database/          # Prisma Client Scaffolding, Base Repository, Connection Lifecycle
│   ├── errors/            # Standardized AppError Hierarchy
│   ├── middleware/        # Error handling, Request logging, Authentication guards
│   ├── types/             # Common API interfaces & Express typings
│   └── utils/             # Structured Logger (Pino), Async Handlers, Envelopes
│
└── modules/               # Domain Business Modules (Modular Monolith)
    └── auth/              # Authentication & Identity Module (MVCS + Repo Pattern)
        ├── auth.types.ts      # Models, DTOs & Domain Entities (M)
        ├── auth.routes.ts     # Express Route Definitions (V/Routes)
        ├── auth.controller.ts # Presentation / HTTP Controller (C)
        ├── auth.service.ts    # Application Business Logic Service (S)
        ├── auth.repository.ts # Abstract Contract & Prisma Repository Implementation (Repo)
        ├── auth.validation.ts # Zod Schema Validations
        └── index.ts           # Public Module Facade & Dependency Wiring
```

### SOLID Compliance Matrix
1. **Single Responsibility Principle (SRP):** Controllers handle only HTTP requests/responses; Services handle business rules; Repositories handle data persistence.
2. **Open/Closed Principle (OCP):** Generic base repository contracts allow extending persistence without altering domain services.
3. **Liskov Substitution Principle (LSP):** In-memory or alternate repository implementations can substitute Prisma repositories seamlessly.
4. **Interface Segregation Principle (ISP):** Lean, fine-grained service and repository contracts.
5. **Dependency Inversion Principle (DIP):** Services depend strictly on repository interfaces (`IAuthRepository`), never directly on concrete Prisma clients.
