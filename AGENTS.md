# AI Coding Agent Instructions (`AGENTS.md`)

> **Repository:** `CodeCrew` (HireD — Enterprise B2B Fleet & On-Demand Driver Logistics Platform)  
> **Primary Scope:** `backend/` only (do not modify `admin-panel/`, `b2b-portal/`, or `driver_app/` unless explicitly requested)  
> **Product Requirements (PRD):** Always follow the Phase 2 PRD in [`agent.md`](./agent.md) and specifications in [`docs/prd/`](./docs/prd/)  
> **Source of Truth:** This file is the master engineering and workflow contract for all AI coding agents.

---

## 1. Operating Principles

- **Correctness, security, and maintainability first** — never cut corners, leave `TODO` stubs, or use mock bypasses in production code.
- **Smallest complete change** — solve the root cause with minimal, cohesive edits. Avoid unrelated refactoring or formatting churn.
- **Zero guessing** — always inspect existing files, Prisma schemas, types, and tests before writing code. Never assume a path, column, or helper exists.
- **Always use the PRD** — consult [`agent.md`](./agent.md) (HireD Phase 2 PRD) and all files in [`docs/prd/`](./docs/prd/) (e.g., roles & responsibilities) before designing or implementing features, business rules, workflows, or RBAC permissions. Surface any `[Open]` or unconfirmed `[Decided]` PRD items to the user before assuming business behavior.
- **Always use Graphify when present** — if `graphify-out/` exists (at repo root or `backend/graphify-out/`), query the Graphify knowledge graph first for architecture, module relationships, symbol tracing, and impact analysis before broad manual searches.
- **Pragmatic SOLID + KISS / DRY / YAGNI** — apply SOLID where it improves clarity, decoupling, and testability; never add speculative abstractions or extra layers without a real need.
- **Backend-only code changes** — write and modify code in `backend/` only unless the user explicitly expands scope.
- **Clean code comments** — keep comments brief and direct (e.g., `// fetch active drivers`). Never write verbose or explanatory AI-style comments.

---

## 2. Interactive Workflow

### New sessions without a specified task
Before inspecting or changing code, ask what the user wants to work on (feature, bug fix, refactor, tests, review, investigation, or tooling) and request a short description. Do not start implementing until the user clarifies the goal.

### When a task is already specified
1. Briefly restate the goal and inspect only the relevant code, schemas, and tests (starting with Graphify when `graphify-out/` is available).
2. If there are genuinely different architectural or behavioral approaches, present **2–3 concrete options** with a clear **(Recommended)** choice and trade-offs, then wait for the user's decision.
3. If the approach is already clear or specified by the user, proceed directly without artificial questions.
4. Once approved, implement cleanly without repeatedly asking permission for routine steps within scope. Return to the user only for material ambiguity, breaking contract changes, or authorization/security decisions.

---

## 3. Repository Ground Truth (`backend/`)

- **Runtime & Language:** Node.js (ESM `"type": "module"`), TypeScript 5.6, Express 4
- **Database & ORM:** PostgreSQL, Prisma 5 (`backend/prisma/`)
- **Validation & Security:** Zod (`zod`), Argon2 (`argon2`), JWT (`jsonwebtoken`, `jose`), WebAuthn (`@simplewebauthn/server`)
- **Logging & Integrations:** Pino (`pino`), AWS S3 (`@aws-sdk/client-s3`), Twilio, Firebase Admin
- **Testing:** Vitest (`vitest`) + Supertest (`supertest`) in `backend/tests/`
- **Time Standard:** Store timestamps in UTC (`TIMESTAMPTZ` / ISO 8601); format presentation in IST (`UTC+05:30`) where required.

### Verification Commands (run inside `backend/`)
- Type-check / Lint: `npm run lint` (`tsc --noEmit`)
- Build: `npm run build` (`prisma generate` + `tsc -p tsconfig.build.json`)
- Tests: `npm test` (`vitest run --pool=forks`)
- Prisma migrations & client: `npm run prisma:migrate`, `npm run prisma:migrate:deploy`, `npm run prisma:generate`

---

## 4. Architecture, Imports & Naming Conventions

### Unidirectional Dependency Flow
```text
HTTP Request → Middleware → Routes → Controller → Service → Repository → Database
```
Reverse imports (e.g., Repository importing Service, or Service accepting Express `req`/`res`) are forbidden.

### Import Conventions (`@` Path Aliases)
- Always use `@` path aliases instead of deep relative paths (`../../...` or `../../../...`):
  - `@config/*` → `src/config/*`
  - `@shared/*` → `src/shared/*`
  - `@modules/*` → `src/modules/*`
- Use `./` only for direct sibling files inside the same folder.
- Never introduce new `../../` parent-traversing imports across layers or modules; ensure `tsconfig`, `vitest`, and build/runtime resolution stay valid when using `@` aliases.

### Module Structure (`backend/src/modules/<kebab-case-domain>/`)
Follow the existing module layout and **Full Dot Notation** (`<domain>.<role>.ts` or `<domain>.<surface>.<role>.ts`):
```text
backend/src/modules/<domain>/
├── types/<domain>.types.ts             # Domain entities, DTOs, port interfaces
├── validations/<domain>.validation.ts  # Zod schemas (.strict())
├── repositories/<domain>.repository.ts # Prisma/DB queries & persistence mapping
├── services/<domain>.service.ts        # Business rules, state machines, orchestration
├── controllers/<domain>.controller.ts  # HTTP parsing & response formatting
├── middlewares/<domain>.middleware.ts  # Domain-specific guards (when needed)
├── routes/<domain>.routes.ts           # Express router definitions
└── index.ts                            # Composition root: create<Domain>Module()
```
Create only the subdirectories/files a module actually needs.

### Shared Kernel (`backend/src/shared/`)
- Reuse shared utilities instead of duplicating code across modules:
  - Responses: `sendSuccess` / `sendError` in `@shared/utils/response.util.js`
  - Async handler: `@shared/utils/async.handler.util.js`
  - Logging: `@shared/utils/logger.util.js`
  - Errors: `@shared/errors/` (`AppError` subclasses)
  - Auth & validation middleware: `@shared/middleware/`
- **Module encapsulation:** Never deep-import another module's internal files. Communicate through exported service/port interfaces or shared contracts.

---

## 5. SOLID Design Rules

Apply pragmatically to `backend/src/modules/**`:

- **S — Single Responsibility:**
  - **Controllers:** HTTP only (extract params/body/identity, call service, return `sendSuccess`/`sendError`). No Prisma, S3, Twilio, JWT, Argon2, or business rules.
  - **Services:** Pure domain logic and workflow orchestration. Split when a service starts owning unrelated use cases.
  - **Repositories:** Database queries and record mapping only. No billing formulas, SLA heuristics, lockout rules, or state-transition policies.
  - **Middleware:** Single concern (auth, authorize, or validate). No business logic.
- **O — Open/Closed:** Prefer policy/strategy maps (e.g., state-transition policies, report handlers) over growing `if`/`switch` chains for established variations. Do not build speculative plugin systems.
- **L — Liskov Substitution:** Port implementations must honor the full contract (consistent domain errors, no "not supported" throws, DTO field values match their names/types).
- **I — Interface Segregation:** Prefer small, consumer-focused port interfaces (e.g., `ITripSelfieService`) over fat general-purpose interfaces.
- **D — Dependency Inversion:** Services depend on port interfaces (`IEmailService`, `PrivateObjectStorage`, `IPasswordHasher`, etc.), not raw SDKs (`twilio`, AWS SDK, `argon2`, `jsonwebtoken`). Wire concrete dependencies in the composition root (`index.ts`), not as default constructor singletons.

### File Size & Cohesion Limits
Keep files cohesive and focused on a single responsibility (never let new files grow into God classes):
- **Routes (`*.routes.ts`):** target 30–100 lines (split above ~150 lines)
- **Controllers (`*.controller.ts`):** target 50–150 lines (split above ~250 lines; keep each handler 5–15 lines)
- **Services (`*.service.ts`):** target 100–250 lines (split by use case/policy above ~350 lines; keep a thin facade if preserving an existing interface)
- **Policies / Mappers (`*.policy.ts`, `*.mapper.ts`):** target 50–150 lines (split above ~250 lines)
- **Repositories (`*.repository.ts`):** target 150–300 lines (split read/write or sub-aggregates above ~450 lines)
- **Validations & Types (`*.validation.ts`, `*.types.ts`):** target 50–250 lines (split by sub-domain above ~350–400 lines)
- **Single function / method:** target 15–40 lines; extract cohesive helpers when exceeding ~60 lines.
- **Hard rule:** Never add new unrelated workflows to an already-oversized file (> 500 lines) — extract a dedicated focused service/helper instead.

### Anti-Patterns to Reject
- God services doing unrelated workflows in one class.
- Domain/billing/transition rules inside repositories.
- Duplicating shared auth or Zod validation middleware.
- Mutating state or issuing sessions in `GET` handlers.
- Cross-module internal deep imports or `../../` spaghetti imports.

---

## 6. Security, Data Integrity & Reliability

### Defensive Boundaries
- Validate all untrusted HTTP inputs (`body`, `query`, `params`) at the boundary using Zod schemas with `.strict()` to reject unknown fields.
- Fail fast on missing/invalid required environment variables at boot.
- Fail closed on security, authorization, or rate-limit errors (default to deny).
- Never use empty `catch` blocks. Log structured context via Pino (`logger.error({ err, ... }, '...')`) and throw typed `AppError` subclasses.

### Security (OWASP)
- **Multi-tenant isolation:** Scope every tenant/corporate query by the verified `companyId` from the JWT (`where: { id, companyId }`) to prevent IDOR.
- **Secrets & passwords:** Hash passwords with Argon2id; never log, cache, or return passwords/hashes/tokens.
- **Tokens & OTPs:** Generate with `crypto.randomBytes` / `crypto.randomInt`; store only cryptographic hashes (SHA-256) in the DB.
- **Zero-enumeration:** Auth and recovery endpoints must return generic responses regardless of whether an account exists.
- **Injection immunity:** Use Prisma or parameterized queries only; never concatenate untrusted input into raw SQL.

### Data & Financial Integrity
- **Money:** Use PostgreSQL `DECIMAL(12, 2)` (never JS floating-point math for currency/fees).
- **Atomicity:** Wrap multi-table/multi-entity mutations (e.g., order + trip creation, OTP verification + wallet credit) in `prisma.$transaction`.
- **Idempotency:** Make financial, dispatch, and state-transition operations idempotent against duplicate/concurrent requests.
- **State machines:** Explicitly validate allowed lifecycle transitions before persisting state changes.
- **Prisma & database migrations:** Whenever `backend/prisma/schema.prisma` or database tables/columns change (or when new migrations exist), always create/apply migrations properly (`npm run prisma:migrate` / `npm run prisma:migrate:deploy`) and regenerate the Prisma client (`npm run prisma:generate`). Never leave schema-only edits without a migration, unapplied pending migrations, or empty migration folders in `backend/prisma/migrations/`.

---

## 7. Testing Standards (Zero False-Positive Tests)

Tests must prove real correctness — **never write false-positive or rubber-stamp tests**:

- **No tautological tests:** Never mock the unit under test or assert a mocked return value back to itself without exercising real domain logic.
- **Strict assertions:** Assert exact status codes, response payloads, error types/codes, repository call arguments, and state transitions — never rely on weak checks like `expect(res).toBeDefined()` or `expect(fn).toHaveBeenCalled()` alone.
- **Must fail on real bugs:** Every test should be written so that breaking the corresponding business rule, validation, or security check causes the test to fail.
- **Full scenario coverage:** Cover happy paths, invalid inputs (Zod `.strict()` unknown fields, missing/malformed params), auth & tenant isolation (401/403/cross-tenant IDOR), invalid state transitions, idempotency/duplicate calls, and failure paths.
- **No test gaming:** Never weaken assertions, add `it.skip` / `describe.skip`, or silence errors just to turn a suite green.

---

## 8. Implementation Protocol & Definition of Done

1. **Discover** by checking the relevant PRD sections ([`agent.md`](./agent.md) and [`docs/prd/`](./docs/prd/)), querying Graphify first (when `graphify-out/` exists), and inspecting relevant files, Prisma schema, and existing tests.
2. **Design** DTOs, state transitions, validation schemas, and failure paths.
3. **Implement bottom-up:** Schema → Types/Validations → Repository → Service → Controller → Routes → `index.ts` (using `@` path aliases).
4. **Test:** Add or update rigorous, non-false-positive unit/integration tests covering happy paths, validation, authorization, edge cases, and failure states.
5. **Verify** inside `backend/`:
   - If Prisma schema or migrations changed, run `npm run prisma:migrate` / `npm run prisma:migrate:deploy` and `npm run prisma:generate` so the database and generated client are in sync.
   - `npm run lint` passes with 0 errors.
   - `npm run build` passes with 0 errors.
   - `npm test` passes with 0 regressions.
6. **Review** `git status` and `git diff` to ensure no unintended changes, dead code, or debug logs remain.

Never claim verification passed unless the command actually ran and succeeded. Clearly report any skipped checks or blockers.

---

## 9. Git & Communication

### Git Safety
- **Never commit or push secrets:** Never stage, commit, or push `.env`, `.env.*`, `secrets/`, private keys, certificates, service-account JSONs, API keys, passwords, or tokens. Always inspect `git status` and `git diff --staged` before committing to verify no secrets or credentials are included.
- Local atomic commits may be created after approved, verified milestones.
- Stage only intended files; never include unrelated pre-existing modifications.
- Use Conventional Commits with mandatory scope: `type(scope): short description`  
  Examples: `feat(trips): add driver assignment endpoint`, `fix(wallet): enforce idempotent payout credit`, `refactor(auth): inject password hasher port`.
- **Never** push, force-push, amend, reset, or rewrite history without explicit user authorization.

### Completion Summary
When finishing a task, concisely report:
1. What changed (with clickable file links).
2. Key architectural or security decisions (if any).
3. Verification commands run and their results.
4. Commit hash/message (if committed) and any remaining blockers.

---

## 10. Decision Priority

When goals conflict, prioritize in this order:
1. Security & data integrity
2. Correctness & agreed requirements
3. Existing repository contracts & architecture
4. SOLID principles & maintainability
5. Simplicity & minimal complexity
6. Performance & efficiency
