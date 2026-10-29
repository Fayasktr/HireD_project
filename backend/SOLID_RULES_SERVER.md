---
description: SOLID rules for CodeCrew Express/Node backend modules
globs: backend/**/*.{ts,js}
alwaysApply: false
---

# Backend SOLID (Express + TypeScript)

Apply when changing `backend/src/modules/**`. Prefer the existing layout: `routes → middleware → controller → service → repository`, with wiring in `index.ts`.

## S — Single Responsibility

- **Controller:** HTTP only — parse identity/params, call one service method, map to response. No Prisma, Twilio, S3, JWT, argon2/bcrypt, or business rules.
- **Service:** one use case (or a small, coherent set). Do not mix OTP + login + password-reset + email HTML + report analytics in one class.
- **Repository:** persistence mapping only. No billing formulas, SLA/delay heuristics, lockout policy, or status-transition rules.
- **Middleware:** one job (auth, validate, or authorize) — no business logic.
- Split when a service grows past ~one feature area (e.g. trip lifecycle vs selfie vs expenses).

## O — Open/Closed

- Prefer policy/strategy maps for status transitions (`TripStatePolicy`, report handlers) over editing long `if`/`switch` chains for every new status or report type.
- Shared cross-cutting code (admin JWT auth, Zod `validateBody/Query/Params`) lives in `shared/middleware` — do not copy middleware between modules.
- New report/use case = new handler class (or registry entry), not a new method bolted onto a god service.

## L — Liskov Substitution

- Implementations of a port must honor the full contract (no optional methods that force `if (repo.findById)` feature detection).
- Do not throw “not supported” from a subtype for methods callers reasonably expect.
- Keep error types consistent (domain errors), not bare `Error` in some paths and `AppError` in others.
- Response/DTO fields must mean what the type says (e.g. do not put `driverCode` in a field named `driverId`).

## I — Interface Segregation

- Prefer narrow ports: `ITripSelfieService`, `ICompanyPasskeyRepository`, not one mega `I*Service` / `I*Repository` with every method in the module.
- Controllers and services should depend only on methods they call.
- Avoid extending a fat `IBaseRepository` when the consumer only needs 2–3 methods.

## D — Dependency Inversion

- Application code depends on **ports** (`IEmailService`, `PrivateObjectStorage`, `IPhoneOtpVerifier`, `IPasswordHasher`, `IAccessTokenIssuer`).
- Infrastructure (Prisma, Twilio, S3, Brevo, JWT libs) is imported only in adapters and the composition root (`modules/*/index.ts` / app bootstrap).
- **Do not** import `twilioClient`, AWS SDK, `jsonwebtoken`, or `bcrypt`/`argon2` inside services — inject an interface.
- No process-wide singletons as default ctor args (`companyTokenService = …`). Construct in `create*Module` and pass in.
- Controllers take `I*Service`, not the concrete class, when an interface exists.

## Layer checklist (agents must pass before finishing)

1. Business rule in the right layer (service/policy), not controller or repository.
2. New infra behind a port; wired only in composition root.
3. No duplicated admin/auth/validation middleware — reuse shared.
4. No new god class: if the file already owns multiple unrelated use cases, extract instead of growing it.
5. Tests can swap Prisma/S3/Twilio via injected ports without patching modules.

## Anti-patterns (reject / refactor)

- God service (reports, trips, auth “do everything”)
- Domain rules in repository (billing amount fallbacks, delay detection)
- Cross-module imports of another feature’s internals (e.g. details → onboarding storage types) — extract shared port instead
- Zod validation inside services when middleware already exists
- GET handlers that mutate state and issue sessions